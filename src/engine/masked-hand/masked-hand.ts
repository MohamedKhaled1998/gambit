import type {
  GuestId, MaskedHandAccusation, MaskedHandDef, MaskedHandPastDeal, MaskedHandUnmasking, MaskedHandView, Ranking, Rejection, MatchResult,
} from "../../shared/types";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";
import { duelGuests, duelRanking } from "../ranking";
import { nextInTurn } from "../turn-order";
import {
  accusationDeadline, accusationPresence, accusationReady, accuse, openAccusations, tickAccusations, type Accusation, type AccusationPhase,
} from "./accusation";
import {
  actBetting, bettingDeadline, bettingPresence, firstToAct, openBetting, openRound, putIn, tickBetting, type BettingAction, type BettingState,
} from "./betting";
import { dealCards } from "./deal";
import { bestHand } from "./hands";

export type MaskedHandAct = BettingAction | { type: "accuse"; accusation: Accusation | null };

/** A finished Deal, kept whole for the unmasking; the view shows only what a guest may know. */
interface DealRecord {
  deal: number;
  hidden: Record<GuestId, number[]>;
  table: number[];
  folded: GuestId[];
  accusations: Record<GuestId, Accusation | null>;
  hits: Record<GuestId, boolean>;
  winners: GuestId[];
  pot: number;
  /** Whether a showdown turned the hidden cards up. */
  showdown: boolean;
}

/** What a Masked Hand match holds. Times are server milliseconds. */
export interface MaskedHandState {
  def: MaskedHandDef;
  guests: [GuestId, GuestId];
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
  step: "dealt" | "betting" | "turned" | "accusing" | "ended";
  hidden: Record<GuestId, number[]>;
  table: number[];
  /** When a timed step (the cards just dealt or turned) ends. */
  stepEndsAt: number | null;
  betting: BettingState | null;
  accusation: AccusationPhase | null;
  past: DealRecord[];
  outcome: MatchResult | null;
  why: MaskedHandUnmasking["why"] | null;
}

type MaskedHandType = MatchType<MaskedHandDef, MaskedHandState, MaskedHandAct>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;
const ms = (seconds: number) => Math.round(seconds * 1000);

export const maskedHand: MaskedHandType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    let drawn: number;
    [drawn, seed] = drawInt(seed, 0, guests.length - 1);
    const state: MaskedHandState = {
      def: structuredClone(def),
      guests: [...guests],
      seed,
      chips: Object.fromEntries(guests.map((g) => [g, def.startingChips])),
      dealIndex: -1,
      start: guests[drawn]!,
      first: guests[drawn]!,
      here: Object.fromEntries(guests.map((g) => [g, true])),
      step: "dealt",
      hidden: {},
      table: [],
      stepEndsAt: null,
      betting: null,
      accusation: null,
      past: [],
      outcome: null,
      why: null,
    };
    openDeal(state, at);
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return NO_SUCH_STEP;
    const next = advance(state, now);
    if (action.type === "accuse") {
      if (next.step !== "accusing" || !next.accusation) return NO_SUCH_STEP;
      const r = accuse(next.accusation, guest, action.accusation, now);
      if (!r.ok) return { ok: false, reason: r.reason === "no such hand" ? "no such hand" : r.reason === "already acted" ? "you have already submitted" : "no such step is running" };
      next.accusation = r.state;
      settleAccusations(next, now);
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

  viewFor(state, guest): MaskedHandView {
    const { betting: b, accusation: a } = state;
    const showdown = a?.status === "showdown" ? a.showdown : null;
    const stacks = Object.fromEntries(state.guests.map((g) => [g, state.chips[g]! - (state.step === "ended" ? 0 : state.def.ante + (b ? putIn(b, g) : 0))]));
    // Once a Deal's chips are settled the stacks are the chips themselves.
    const open = state.step !== "ended";
    return {
      type: "maskedHand",
      /** The Deal now up, or for an ended match the Deals played. */
      deal: state.step === "ended" ? state.past.length : state.dealIndex + 1,
      deals: state.def.deals,
      step: state.step === "accusing" ? (a?.status === "showdown" ? "showdown" : "accusing") : state.step,
      mine: state.step === "ended" ? [] : [...(state.hidden[guest] ?? [])],
      table: state.table.slice(0, tableUp(state)),
      stacks: open ? stacks : { ...state.chips },
      pot: open ? pot(state) : 0,
      cap: open && b ? b.cap : 0,
      room: open && b ? b.cap - Math.min(...b.inDeal.map((g) => b.committed[g]!)) : 0,
      bets: Object.fromEntries(state.guests.map((g) => [g, b?.bets[g] ?? 0])),
      folded: b ? state.guests.filter((g) => !b.inDeal.includes(g)) : [],
      raisesLeft: b ? Math.max(0, b.maxRaises - b.raises) : state.def.raises,
      turn: b?.turn && state.step === "betting" ? { guest: b.turn.guest, deadline: bettingDeadline(b)! } : null,
      first: state.first,
      ready: a?.status === "accusing" ? accusationReady(a) : null,
      sealed: a?.status === "accusing" && guest in a.step.acts,
      accusations: showdown ? { ...showdown.accusations } : null,
      accused: showdown ? { ...showdown.accused } : null,
      shown: showdown ? Object.fromEntries(a!.step.guests.map((g) => [g, [...a!.hidden[g]!]])) : null,
      past: state.past.map(publicDeal),
      deadline: deadlineOf(state),
    };
  },

  unmasking(state): MaskedHandUnmasking | null {
    if (!state.outcome || !state.why) return null;
    return {
      type: "maskedHand",
      deals: state.past.map((d) => ({
        deal: d.deal,
        hidden: structuredClone(d.hidden),
        table: [...d.table],
        folded: [...d.folded],
        accusations: Object.fromEntries(state.guests.map((g) => [g, d.accusations[g] ? { ...d.accusations[g]!, hit: d.hits[g]! } : null])),
        winners: [...d.winners],
        pot: d.pot,
      })),
      chips: { ...state.chips },
      winner: "winner" in state.outcome ? state.outcome.winner : null,
      why: state.why,
    };
  },

  presence(state, guest, here, now) {
    if (!state.guests.includes(guest)) return state;
    const next = advance(state, now);
    next.here = { ...next.here, [guest]: here };
    if (next.betting) next.betting = bettingPresence(next.betting, guest, here, now);
    if (next.accusation) {
      next.accusation = accusationPresence(next.accusation, guest, here, now);
      settleAccusations(next, now);
    }
    return next;
  },

  leave: (state) => state,
  result: (state): Ranking | null => duelRanking(state.guests, state.outcome),
};

const pot = (s: MaskedHandState) => s.def.ante * s.guests.length + (s.betting ? s.guests.reduce((sum, g) => sum + putIn(s.betting!, g), 0) : 0);

/** How many table cards are turned up: the first two until the first betting round is over, then all. */
function tableUp(s: MaskedHandState): number {
  const [first = 0] = s.def.tableCards;
  if (s.step === "dealt" || (s.step === "betting" && s.betting?.round === 0)) return first;
  return s.table.length;
}

function deadlineOf(s: MaskedHandState): number | null {
  if (s.step === "dealt" || s.step === "turned") return s.stepEndsAt;
  if (s.step === "betting") return s.betting ? bettingDeadline(s.betting) : null;
  if (s.step === "accusing") return s.accusation ? accusationDeadline(s.accusation) : null;
  return null;
}

/** Runs every event whose time has come, each at its own deadline. */
function advance(state: MaskedHandState, now: number): MaskedHandState {
  const next = structuredClone(state);
  for (let due = deadlineOf(next); due !== null && now >= due; due = deadlineOf(next)) step(next, due);
  return next;
}

function step(s: MaskedHandState, at: number): void {
  if (s.step === "dealt") {
    s.betting = openBetting(s.def, s.guests, stacksAfterAnte(s), s.first, (g) => s.here[g]!, at);
    afterBetting(s, at);
  } else if (s.step === "turned") {
    s.betting = openRound(s.betting!, at);
    afterBetting(s, at);
  } else if (s.step === "betting") {
    s.betting = tickBetting(s.betting!, at);
    afterBetting(s, at);
  } else if (s.step === "accusing") {
    s.accusation = tickAccusations(s.accusation!, at);
    settleAccusations(s, at);
  }
}

const stacksAfterAnte = (s: MaskedHandState): Record<GuestId, number> => Object.fromEntries(s.guests.map((g) => [g, s.chips[g]! - s.def.ante]));

/** Where betting stands: a fold ends the Deal, a finished round turns the next cards or goes to the Accusations. */
function afterBetting(s: MaskedHandState, at: number): void {
  const b = s.betting!;
  if (b.status === "won") {
    const winner = b.winner!;
    return closeDeal(s, at, [winner], { [winner]: pot(s) }, false, null);
  }
  if (b.status === "betting") {
    s.step = "betting";
    return;
  }
  if (b.round + 1 < s.def.tableCards.length) {
    s.step = "turned";
    s.stepEndsAt = at + ms(s.def.dealShownSeconds);
    return;
  }
  const order = oddChipOrder(s);
  s.accusation = openAccusations(s.def, s.guests, s.hidden, s.table, pot(s), order, (g) => s.here[g]!, at);
  s.step = "accusing";
  settleAccusations(s, at);
}

/** Who takes an odd chip first: the guest who acted second in the Deal, then on in turn. */
function oddChipOrder(s: MaskedHandState): GuestId[] {
  const second = nextInTurn(s.guests, s.first, () => true)!;
  const at = s.guests.indexOf(second);
  return s.guests.map((_, i) => s.guests[(at + i) % s.guests.length]!);
}

/** Once the showdown's time is up, the pot is paid and the next Deal opens. */
function settleAccusations(s: MaskedHandState, at: number): void {
  const a = s.accusation;
  if (s.step !== "accusing" || !a || a.status !== "done") return;
  const result = a.showdown!;
  closeDeal(s, at, result.winners, result.payouts, true, result);
}

function closeDeal(
  s: MaskedHandState,
  at: number,
  winners: GuestId[],
  payouts: Record<GuestId, number>,
  showdown: boolean,
  result: AccusationPhase["showdown"],
): void {
  const b = s.betting!;
  const total = pot(s);
  const hands = showdown ? Object.fromEntries(s.guests.map((g) => [g, bestHand(s.hidden[g]!, s.table)])) : null;
  s.past.push({
    deal: s.dealIndex + 1,
    hidden: structuredClone(s.hidden),
    table: [...s.table],
    folded: s.guests.filter((g) => !b.inDeal.includes(g)),
    accusations: result ? { ...result.accusations } : Object.fromEntries(s.guests.map((g) => [g, null])),
    hits: Object.fromEntries(
      s.guests.map((g) => {
        const mine = result?.accusations[g];
        return [g, !!mine && !!hands && s.guests.some((h) => hands[h]!.rank === mine.rank && hands[h]!.numbers[0] === mine.number)];
      }),
    ),
    winners: [...winners],
    pot: total,
    showdown,
  });
  for (const g of s.guests) s.chips[g] = s.chips[g]! - s.def.ante - putIn(b, g) + (payouts[g] ?? 0);
  s.betting = null;
  s.accusation = null;
  openDeal(s, at);
}

/** Opens the next Deal at `at`, or ends the match: a guest who can't pay the ante loses, and after the last Deal more chips win. */
function openDeal(s: MaskedHandState, at: number): void {
  s.dealIndex += 1;
  const broke = s.guests.filter((g) => s.chips[g]! < s.def.ante);
  if (broke.length > 0 || s.dealIndex >= s.def.deals) {
    s.step = "ended";
    s.stepEndsAt = null;
    s.betting = null;
    s.accusation = null;
    s.hidden = {};
    s.table = [];
    const [a, b] = s.guests;
    const winner = broke.length > 0 ? s.guests.find((g) => !broke.includes(g)) ?? null : s.chips[a]! > s.chips[b]! ? a : s.chips[b]! > s.chips[a]! ? b : null;
    s.outcome = winner ? { winner } : { tie: true };
    s.why = broke.length > 0 ? "ante" : winner ? "chips" : "level";
    return;
  }
  const dealt = dealCards(s.def, s.guests.length, s.seed);
  s.seed = dealt.seed;
  s.hidden = Object.fromEntries(s.guests.map((g, i) => [g, dealt.hidden[i]!]));
  s.table = dealt.table;
  s.first = firstToAct(s.guests, s.start, s.dealIndex, () => true)!;
  s.step = "dealt";
  s.stepEndsAt = at + ms(s.def.dealShownSeconds);
}

function publicDeal(d: DealRecord): MaskedHandPastDeal {
  return {
    deal: d.deal,
    winners: [...d.winners],
    pot: d.pot,
    shown: d.showdown ? structuredClone(d.hidden) : null,
    accusations: d.showdown ? ({ ...d.accusations } as Record<GuestId, MaskedHandAccusation | null>) : {},
  };
}
