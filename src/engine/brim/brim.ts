import type { BrimDef, BrimView, GuestId, Ranking, Rejection, Unmasking } from "../../shared/types";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";
import { duelGuests } from "../ranking";
import { openSealed, sealedDeadline, sealedReady, sealedResult, submitSealed, tickSealed, type SealedStep } from "../sealed-step";
import {
  actBetting, bettingDeadline, firstToAct, openBetting, putIn, tickBetting, type BettingAction, type BettingState,
} from "../betting";
import { dealBrim } from "./deal";

/** What a guest may do: turn one of their dealt cards face up (by its place in the deal, from 0) in the Pick, or bet. */
export type BrimAct = BettingAction | { type: "pick"; card: number };

/** A finished Deal, kept whole for the unmasking; the view shows only what a guest may know. */
interface DealRecord {
  deal: number;
  brim: number;
  dealt: Record<GuestId, number[]>;
  up: Record<GuestId, number[]>;
  folded: GuestId[];
  winners: GuestId[];
  pot: number;
}

/** What a Brim match holds. Times are server milliseconds. */
export interface BrimState {
  def: BrimDef;
  /** Both guests, in seat order. */
  guests: GuestId[];
  seed: number;
  /** Each guest's chips at the start of the Deal now up, before its ante. */
  chips: Record<GuestId, number>;
  /** The Deal now up, from 0. */
  dealIndex: number;
  /** Who acted first in Deal 1, drawn from the seed. */
  start: GuestId;
  /** Who acts first in this Deal. */
  first: GuestId;
  here: Record<GuestId, boolean>;
  /** "refilling" is where the Refills begin: the first betting round is over. */
  step: "dealt" | "picking" | "betting" | "refilling" | "ended";
  /** The Deal's brim. */
  brim: number;
  /** Each guest's cards as dealt, in the order they were dealt. */
  dealt: Record<GuestId, number[]>;
  /** Each guest's cards still face down (all of them until the Pick is revealed). */
  down: Record<GuestId, number[]>;
  /** Each guest's cards face up: none until the Pick is revealed. */
  up: Record<GuestId, number[]>;
  /** What is left of the deck. */
  deck: number[];
  /** When the Deal and brim have been shown long enough. */
  stepEndsAt: number | null;
  /** The Pick: each guest's act is the place of the card they turn up. */
  pick: SealedStep<number> | null;
  betting: BettingState | null;
  past: DealRecord[];
}

type BrimType = MatchType<BrimDef, BrimState, BrimAct>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;
const ms = (seconds: number) => Math.round(seconds * 1000);

export const brim: BrimType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    let drawn: number;
    [drawn, seed] = drawInt(seed, 0, guests.length - 1);
    const state: BrimState = {
      def: structuredClone(def),
      guests: [...guests],
      seed,
      chips: Object.fromEntries(guests.map((g) => [g, def.startingChips])),
      dealIndex: -1,
      start: guests[drawn]!,
      first: guests[drawn]!,
      here: Object.fromEntries(guests.map((g) => [g, true])),
      step: "dealt",
      brim: 0,
      dealt: {},
      down: {},
      up: {},
      deck: [],
      stepEndsAt: null,
      pick: null,
      betting: null,
      past: [],
    };
    openDeal(state, at);
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return NO_SUCH_STEP;
    const next = advance(state, now);
    if (action.type === "pick") {
      if (next.step !== "picking" || !next.pick) return NO_SUCH_STEP;
      if (!Number.isInteger(action.card) || action.card < 0 || action.card >= next.def.cardsDealt) return { ok: false, reason: "no such card" };
      const r = submitSealed(next.pick, guest, action.card);
      if (!r.ok) return r.reason === "already acted" ? { ok: false, reason: "you have already submitted" } : NO_SUCH_STEP;
      next.pick = r.state;
      afterPick(next, now);
      return { ok: true, state: next };
    }
    if (next.step !== "betting" || !next.betting) return NO_SUCH_STEP;
    const r = actBetting(next.betting, guest, action, now);
    if (!r.ok) return { ok: false, reason: (r.reason === "not your turn" ? "it isn't your turn" : r.reason === "the betting round is over" ? "no such step is running" : r.reason) as Rejection };
    next.betting = r.state;
    afterBetting(next, now);
    return { ok: true, state: next };
  },

  tick: (state, now) => {
    const due = deadlineOf(state);
    return due !== null && now >= due ? advance(state, now) : state;
  },

  nextDeadline: (state) => deadlineOf(state),

  viewFor(state, guest): BrimView {
    const { betting: b, pick } = state;
    const open = state.step !== "ended";
    return {
      type: "brim",
      deal: state.step === "ended" ? state.past.length : state.dealIndex + 1,
      deals: state.def.deals,
      step: state.step,
      brim: state.brim,
      mine: open ? { down: [...(state.down[guest] ?? [])], up: [...(state.up[guest] ?? [])] } : { down: [], up: [] },
      up: Object.fromEntries(state.guests.map((g) => [g, [...(state.up[g] ?? [])]])),
      stacks: Object.fromEntries(state.guests.map((g) => [g, open ? state.chips[g]! - state.def.ante - (b ? putIn(b, g) : 0) : state.chips[g]!])),
      pot: open ? pot(state) : 0,
      cap: open && b ? b.cap : 0,
      room: open && b ? b.cap - Math.min(...b.inDeal.map((g) => b.committed[g]!)) : 0,
      bets: Object.fromEntries(state.guests.map((g) => [g, b?.bets[g] ?? 0])),
      folded: b ? state.guests.filter((g) => !b.inDeal.includes(g)) : [],
      raisesLeft: b ? Math.max(0, b.maxRaises - b.raises) : state.def.raises,
      turn: b?.turn && state.step === "betting" ? { guest: b.turn.guest, deadline: bettingDeadline(b)! } : null,
      first: state.first,
      ready: state.step === "picking" && pick ? sealedReady(pick) : null,
      sealed: state.step === "picking" && !!pick && guest in pick.acts,
      deadline: deadlineOf(state),
    };
  },

  // Built with the match's end (a later ticket).
  unmasking: (): Unmasking | null => null,

  // A Duel has no Grace: an absent guest keeps their seat and takes each step's worst result at its deadline.
  presence: (state) => state,
  leave: (state) => state,

  resume(state, _now, pausedForMs) {
    if (state.step === "ended" || pausedForMs <= 0) return state;
    const next = structuredClone(state);
    if (next.stepEndsAt !== null) next.stepEndsAt += pausedForMs;
    if (next.pick) next.pick.endsAt += pausedForMs;
    if (next.betting?.turn) {
      next.betting.turn = {
        ...next.betting.turn,
        endsAt: next.betting.turn.endsAt + pausedForMs,
        absentSince: next.betting.turn.absentSince === null ? null : next.betting.turn.absentSince + pausedForMs,
      };
    }
    return next;
  },

  // Built with the match's end (a later ticket).
  result: (): Ranking | null => null,
};

const pot = (s: BrimState) => s.def.ante * s.guests.length + (s.betting ? s.guests.reduce((sum, g) => sum + putIn(s.betting!, g), 0) : 0);

function deadlineOf(s: BrimState): number | null {
  if (s.step === "dealt") return s.stepEndsAt;
  if (s.step === "picking") return s.pick ? sealedDeadline(s.pick) : null;
  if (s.step === "betting") return s.betting ? bettingDeadline(s.betting) : null;
  return null;
}

/** Runs every event whose time has come, each at its own deadline. */
function advance(state: BrimState, now: number): BrimState {
  const next = structuredClone(state);
  for (let due = deadlineOf(next); due !== null && now >= due; due = deadlineOf(next)) step(next, due);
  return next;
}

function step(s: BrimState, at: number): void {
  if (s.step === "dealt") {
    s.pick = openSealed(s.guests, (g) => s.here[g]!, 0, at, ms(s.def.pickSeconds));
    s.step = "picking";
    afterPick(s, at);
  } else if (s.step === "picking") {
    s.pick = tickSealed(s.pick!, at);
    afterPick(s, at);
  } else if (s.step === "betting") {
    s.betting = tickBetting(s.betting!, at);
    afterBetting(s, at);
  }
}

/** Once every pick is in, or the Pick's time is up, they are revealed together and the first betting round opens. */
function afterPick(s: BrimState, at: number): void {
  const pick = s.pick!;
  if (pick.status !== "revealed") return;
  const picks = sealedResult(pick);
  for (const g of s.guests) {
    const [card] = s.dealt[g]!.slice(picks[g], picks[g]! + 1);
    s.up[g] = [card!];
    s.down[g] = s.dealt[g]!.filter((_, i) => i !== picks[g]);
  }
  s.pick = null;
  s.betting = openBetting({ minimumBet: s.def.minimumBet, raises: s.def.raises, turnMs: ms(s.def.turnSeconds) }, s.guests, stacksAfterAnte(s), s.first, (g) => s.here[g]!, at);
  afterBetting(s, at);
}

const stacksAfterAnte = (s: BrimState): Record<GuestId, number> => Object.fromEntries(s.guests.map((g) => [g, s.chips[g]! - s.def.ante]));

/** Where betting stands: a fold ends the Deal at once; a finished first round is where the Refills begin. */
function afterBetting(s: BrimState, at: number): void {
  const b = s.betting!;
  if (b.status === "won") return closeDeal(s, at, [b.winner!], { [b.winner!]: pot(s) });
  s.step = b.status === "betting" ? "betting" : "refilling";
}

function closeDeal(s: BrimState, at: number, winners: GuestId[], payouts: Record<GuestId, number>): void {
  const b = s.betting!;
  s.past.push({
    deal: s.dealIndex + 1,
    brim: s.brim,
    dealt: structuredClone(s.dealt),
    up: structuredClone(s.up),
    folded: s.guests.filter((g) => !b.inDeal.includes(g)),
    winners: [...winners],
    pot: pot(s),
  });
  for (const g of s.guests) s.chips[g] = s.chips[g]! - s.def.ante - putIn(b, g) + (payouts[g] ?? 0);
  s.betting = null;
  openDeal(s, at);
}

/** Opens the next Deal at `at`: the brim and a fresh deck dealt from the seed, the first guest alternating. The match's end is a later ticket's. */
function openDeal(s: BrimState, at: number): void {
  s.dealIndex += 1;
  if (s.dealIndex >= s.def.deals || s.guests.some((g) => s.chips[g]! < s.def.ante)) {
    s.step = "ended";
    s.stepEndsAt = null;
    s.pick = null;
    s.betting = null;
    return;
  }
  const dealt = dealBrim(s.def, s.guests.length, s.seed);
  s.seed = dealt.seed;
  s.brim = dealt.brim;
  s.dealt = Object.fromEntries(s.guests.map((g, i) => [g, dealt.hands[i]!]));
  s.down = structuredClone(s.dealt);
  s.up = Object.fromEntries(s.guests.map((g) => [g, []]));
  s.deck = dealt.deck;
  s.first = firstToAct(s.guests, s.start, s.dealIndex, () => true)!;
  s.step = "dealt";
  s.stepEndsAt = at + ms(s.def.dealShownSeconds);
}
