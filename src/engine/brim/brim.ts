import type { BrimDef, BrimStep, BrimUnmasking, BrimView, GuestId, MatchResult, Ranking, RefillChoice, Unmasking } from "../../shared/types";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";
import { duelGuests, duelRanking } from "../ranking";
import { nextInTurn } from "../turn-order";
import { openSealed, sealedDeadline, sealedDrop, sealedPresence, sealedReady, sealedResult, submitSealed, tickSealed, type SealedStep } from "../sealed-step";
import {
  actBetting, bettingDeadline, bettingPresence, firstToAct, foldAtOnce, openBetting, openRound, putIn, tickBetting, type BettingAction, type BettingState,
} from "../betting";
import { dealBrim } from "./deal";

/** What a guest may do: turn one of their dealt cards face up (by its place in the deal, from 0) in the Pick, pour or settle in a Refill, or bet. */
export type BrimAct = BettingAction | { type: "pick"; card: number } | { type: "refill"; choice: RefillChoice };

/** A finished Deal, kept whole for the unmasking; the view shows only what a guest may know. */
interface DealRecord {
  deal: number;
  brim: number;
  dealt: Record<GuestId, number[]>;
  up: Record<GuestId, number[]>;
  /** Cards each guest poured face up, in the order they came. */
  poured: Record<GuestId, number[]>;
  /** Each goblet's total: all its cards, face-down ones included. */
  totals: Record<GuestId, number>;
  spilled: GuestId[];
  folded: GuestId[];
  /** Whether the goblets were shown at a showdown (false when a guest folded). */
  showdown: boolean;
  winners: GuestId[];
  /** What each guest was paid from the pot. */
  payouts: Record<GuestId, number>;
  pot: number;
}

/** What a Brim match holds. Times are server milliseconds. */
export interface BrimState {
  def: BrimDef;
  /** Every guest, in seat order. */
  guests: GuestId[];
  /** Guests still dealt in, in seat order: all of them in a Duel; a Brimming Table drops guests who go out or leave. */
  atTable: GuestId[];
  seed: number;
  /** Each guest's chips at the start of the Deal now up, before its ante. */
  chips: Record<GuestId, number>;
  /** The Deal now up, from 0. */
  dealIndex: number;
  /** Who acted first in Deal 1: drawn from the seed in a Duel, the first seat at a table. */
  start: GuestId;
  /** Who acts first in this Deal. */
  first: GuestId;
  here: Record<GuestId, boolean>;
  step: BrimStep;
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
  /** The Refill now open, among the guests still in who haven't settled. */
  refill: SealedStep<RefillChoice> | null;
  /** Guests who have settled this Deal. */
  settled: GuestId[];
  /** When the showdown has been shown long enough. */
  showdownEndsAt: number | null;
  past: DealRecord[];
  /** A Brimming Table: guests who couldn't pay the ante, in the order they went out, with the Deal they went out after and their chips at its start. */
  out: { guest: GuestId; deal: number; chips: number }[];
  /** A Brimming Table: guests who left, in the order they went; they fold at once and are dealt out at the next Deal. */
  left: GuestId[];
  /** The guests the out announcement now up shows; null otherwise. */
  announced: GuestId[] | null;
  /** A Brimming Table's Ranking once it has ended. */
  ranking: Ranking | null;
  /** How a Duel ended; null while it runs, and for a Brimming Table. */
  outcome: MatchResult | null;
  /** What decided it: a guest who couldn't pay the ante, more chips after the last Deal, or equal chips. */
  why: "ante" | "chips" | "level" | null;
}

type BrimType = MatchType<BrimDef, BrimState, BrimAct>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;
const ms = (seconds: number) => Math.round(seconds * 1000);

export const brim: BrimType = {
  start(def, seats, seed, at, presence = { absent: [], left: [] }) {
    const salon = def.kind === "salon";
    if (salon && !def.guestCounts.includes(seats.length)) throw new Error(`${def.name} is not played by ${seats.length} guests`);
    const guests = salon ? [...seats] : duelGuests(seats);
    let drawn = 0;
    if (!salon) [drawn, seed] = drawInt(seed, 0, guests.length - 1);
    const state: BrimState = {
      def: structuredClone(def),
      guests: [...guests],
      atTable: [...guests],
      seed,
      chips: Object.fromEntries(guests.map((g) => [g, def.startingChips])),
      dealIndex: -1,
      start: guests[drawn]!,
      first: guests[drawn]!,
      here: Object.fromEntries(guests.map((g) => [g, !salon || !presence.absent.includes(g)])),
      step: "dealt",
      brim: 0,
      dealt: {},
      down: {},
      up: {},
      deck: [],
      stepEndsAt: null,
      pick: null,
      betting: null,
      refill: null,
      settled: [],
      showdownEndsAt: null,
      past: [],
      out: [],
      left: [],
      announced: null,
      ranking: null,
      outcome: null,
      why: null,
    };
    openDeal(state, at);
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.atTable.includes(guest)) return NO_SUCH_STEP;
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
    if (action.type === "refill") {
      if (next.step !== "refilling" || !next.refill) return NO_SUCH_STEP;
      if (action.choice !== "pour" && action.choice !== "settle") return { ok: false, reason: "no such choice" };
      const r = submitSealed(next.refill, guest, action.choice);
      if (!r.ok) return r.reason === "already acted" ? { ok: false, reason: "you have already submitted" } : NO_SUCH_STEP;
      next.refill = r.state;
      afterRefill(next, now);
      return { ok: true, state: next };
    }
    if (next.step !== "betting" || !next.betting) return NO_SUCH_STEP;
    const r = actBetting(next.betting, guest, action, now);
    if (!r.ok) return { ok: false, reason: (r.reason === "not your turn" ? "it isn't your turn" : r.reason === "the betting round is over" ? "no such step is running" : r.reason) };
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
    const { betting: b } = state;
    const open = state.step !== "ended" && state.step !== "announced";
    const ready = state.step === "picking" && state.pick ? sealedReady(state.pick) : state.step === "refilling" && state.refill ? sealedReady(state.refill) : null;
    const sealed = state.step === "picking" ? !!state.pick && guest in state.pick.acts : state.step === "refilling" && !!state.refill && guest in state.refill.acts;
    return {
      type: "brim",
      deal: state.step === "ended" ? state.past.length : state.dealIndex + 1,
      deals: state.def.deals,
      step: state.step,
      brim: state.brim,
      mine: open && state.down[guest] ? { down: [...state.down[guest]!], up: [...state.up[guest]!], total: total(state, guest), spilled: total(state, guest) > state.brim } : { down: [], up: [], total: 0, spilled: false },
      up: Object.fromEntries(state.guests.map((g) => [g, [...(state.up[g] ?? [])]])),
      downs: Object.fromEntries(state.guests.map((g) => [g, open ? (state.down[g] ?? []).length : 0])),
      deck: open ? state.deck.length : 0,
      betRound: b && b.round > 0 ? 2 : 1,
      stacks: Object.fromEntries(state.guests.map((g) => [g, open && state.atTable.includes(g) ? state.chips[g]! - state.def.ante - (b ? putIn(b, g) : 0) : state.chips[g]!])),
      pot: open ? pot(state) : 0,
      cap: open && b ? b.cap : 0,
      room: open && b ? b.cap - Math.min(...b.inDeal.map((g) => b.committed[g]!)) : 0,
      bets: Object.fromEntries(state.guests.map((g) => [g, b?.bets[g] ?? 0])),
      folded: open && b ? state.atTable.filter((g) => !b.inDeal.includes(g)) : [],
      raises: state.def.raises,
      raisesLeft: b ? Math.max(0, b.maxRaises - b.raises) : state.def.raises,
      turn: b?.turn && state.step === "betting" ? { guest: b.turn.guest, deadline: bettingDeadline(b)! } : null,
      first: state.first,
      ready,
      sealed,
      settled: open ? [...state.settled] : [],
      showdown: state.step === "showdown" ? showdownOf(state) : null,
      winners: state.step === "showdown" ? showdownWinners(state, state.betting!.inDeal) : [],
      out: state.out.map((e) => e.guest),
      announced: state.announced ? [...state.announced] : null,
      absent: state.step === "ended" ? [] : state.atTable.filter((g) => !state.here[g]),
      deadline: deadlineOf(state),
    };
  },

  unmasking: (state): Unmasking | null => ((state.outcome || state.ranking) && state.why ? unmaskingOf(state) : null),

  // A Duel has no Grace: an absent guest keeps their seat and takes each step's worst result at its deadline. A Brimming Table gives the Grace on a betting turn,
  // and its Pick and Refills stop waiting for a guest who is away.
  presence(state, guest, here, now) {
    if (state.def.kind !== "salon" || state.step === "ended" || !state.guests.includes(guest)) return state;
    const next = advance(state, now);
    if (next.step === "ended") return next;
    next.here = { ...next.here, [guest]: here };
    if (next.betting) next.betting = bettingPresence(next.betting, guest, here, now);
    if (next.pick) {
      next.pick = sealedPresence(next.pick, guest, here);
      afterPick(next, now);
    }
    if (next.refill) {
      next.refill = sealedPresence(next.refill, guest, here);
      afterRefill(next, now);
    }
    return next;
  },

  // A Duel's series forfeits instead. A guest leaving a Brimming Table folds at once, in any step of a Deal, bets staying in the pot, and is dealt out at the next Deal with their stack: no Gift.
  leave(state, guest, now) {
    if (state.def.kind !== "salon" || state.step === "ended" || !state.atTable.includes(guest) || state.left.includes(guest)) return state;
    const next = advance(state, now);
    if (next.step === "ended" || !next.atTable.includes(guest)) return next;
    next.left = [...next.left, guest];
    if (next.betting) {
      // In the showdown the leaver is only taken out of its contenders, and the Deal ends at once if one guest is left.
      next.betting = foldAtOnce(next.betting, guest, now);
      if (next.step === "betting" || next.betting.status === "won") afterBetting(next, now);
    }
    if (next.refill && next.step === "refilling") {
      next.refill = sealedDrop(next.refill, guest);
      afterRefill(next, now);
    }
    if (next.pick && next.step === "picking") {
      next.pick = sealedDrop(next.pick, guest);
      afterPick(next, now);
    }
    return next;
  },

  resume(state, _now, pausedForMs) {
    if (state.step === "ended" || pausedForMs <= 0) return state;
    const next = structuredClone(state);
    if (next.stepEndsAt !== null) next.stepEndsAt += pausedForMs;
    if (next.showdownEndsAt !== null) next.showdownEndsAt += pausedForMs;
    if (next.pick) next.pick.endsAt += pausedForMs;
    if (next.refill) next.refill.endsAt += pausedForMs;
    if (next.betting?.turn) {
      next.betting.turn = {
        ...next.betting.turn,
        endsAt: next.betting.turn.endsAt + pausedForMs,
        absentSince: next.betting.turn.absentSince === null ? null : next.betting.turn.absentSince + pausedForMs,
      };
    }
    return next;
  },

  result: (state): Ranking | null => state.ranking ?? duelRanking(state.guests, state.outcome),
};

const pot = (s: BrimState) => s.def.ante * s.atTable.length + (s.betting ? s.atTable.reduce((sum, g) => sum + putIn(s.betting!, g), 0) : 0);

function deadlineOf(s: BrimState): number | null {
  if (s.step === "dealt") return s.stepEndsAt;
  if (s.step === "picking") return s.pick ? sealedDeadline(s.pick) : null;
  if (s.step === "betting") return s.betting ? bettingDeadline(s.betting) : null;
  if (s.step === "refilling") return s.refill ? sealedDeadline(s.refill) : null;
  if (s.step === "showdown") return s.showdownEndsAt;
  if (s.step === "announced") return s.stepEndsAt;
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
    s.pick = openSealed(s.atTable, (g) => s.here[g]! && !s.left.includes(g), 0, at, ms(s.def.pickSeconds));
    s.step = "picking";
    afterPick(s, at);
  } else if (s.step === "picking") {
    s.pick = tickSealed(s.pick!, at);
    afterPick(s, at);
  } else if (s.step === "betting") {
    s.betting = tickBetting(s.betting!, at);
    afterBetting(s, at);
  } else if (s.step === "refilling") {
    s.refill = tickSealed(s.refill!, at);
    afterRefill(s, at);
  } else if (s.step === "showdown") {
    payShowdown(s, at);
  } else if (s.step === "announced") {
    s.announced = null;
    openDeal(s, at);
  }
}

/** Once every pick is in, or the Pick's time is up, they are revealed together and the first betting round opens. */
function afterPick(s: BrimState, at: number): void {
  const pick = s.pick!;
  if (pick.status !== "revealed") return;
  const picks = sealedResult(pick);
  for (const g of s.atTable) {
    const [card] = s.dealt[g]!.slice(picks[g], picks[g]! + 1);
    s.up[g] = [card!];
    s.down[g] = s.dealt[g]!.filter((_, i) => i !== picks[g]);
  }
  s.pick = null;
  s.betting = openBetting({ minimumBet: s.def.minimumBet, raises: s.def.raises, turnMs: ms(s.def.turnSeconds) }, s.atTable, stacksAfterAnte(s), s.first, (g) => s.here[g]!, at);
  // Guests who left before betting opened fold as it does.
  for (const g of s.left) s.betting = foldAtOnce(s.betting, g, at);
  afterBetting(s, at);
}

const stacksAfterAnte = (s: BrimState): Record<GuestId, number> => Object.fromEntries(s.atTable.map((g) => [g, s.chips[g]! - s.def.ante]));

/** Where betting stands: a fold ends the Deal at once; the first round over is where the Refills begin, the second is the showdown. */
function afterBetting(s: BrimState, at: number): void {
  const b = s.betting!;
  if (b.status === "won") return closeDeal(s, at, [b.winner!], { [b.winner!]: pot(s) }, false);
  if (b.status === "betting") {
    s.step = "betting";
  } else if (b.round === 0) {
    openRefill(s, at);
  } else {
    s.step = "showdown";
    s.showdownEndsAt = at + ms(s.def.showdownSeconds);
  }
}

/** Opens the next Refill among the guests still in who haven't settled; when none are left (or the deck is empty, which settles everyone) the second betting round opens. */
function openRefill(s: BrimState, at: number): void {
  const b = s.betting!;
  if (s.deck.length === 0) s.settled = [...b.inDeal];
  const live = b.inDeal.filter((g) => !s.settled.includes(g));
  if (live.length === 0) {
    s.refill = null;
    s.betting = openRound(b, at);
    return afterBetting(s, at);
  }
  s.refill = openSealed<RefillChoice>(live, (g) => s.here[g]!, "settle", at, ms(s.def.refillSeconds));
  s.step = "refilling";
}

/** Once every choice is in, or the Refill's time is up, the choices are revealed together and each pourer gets a card, in seat order from the guest who acts first; one left without a card settles. */
function afterRefill(s: BrimState, at: number): void {
  const r = s.refill!;
  if (r.status !== "revealed") return;
  const choices = sealedResult(r);
  const order = fromFirst(s).filter((g) => r.guests.includes(g) && s.betting!.inDeal.includes(g));
  for (const g of order) {
    if (choices[g] === "pour" && s.deck.length > 0) s.up[g]!.push(s.deck.shift()!);
    else s.settled.push(g);
  }
  s.refill = null;
  openRefill(s, at);
}

/** The guests at the table in seat order, starting with the one who acts first this Deal. */
function fromFirst(s: BrimState): GuestId[] {
  const from = s.atTable.indexOf(s.first);
  return s.atTable.map((_, i) => s.atTable[(from + i) % s.atTable.length]!);
}

const total = (s: BrimState, g: GuestId) => [...s.down[g]!, ...s.up[g]!].reduce((sum, c) => sum + c, 0);
const count = (s: BrimState, g: GuestId) => s.down[g]!.length + s.up[g]!.length;

/** Every goblet still in, shown whole. */
function showdownOf(s: BrimState): NonNullable<BrimView["showdown"]> {
  return Object.fromEntries(s.betting!.inDeal.map((g) => [g, { down: [...s.down[g]!], up: [...s.up[g]!], total: total(s, g), spilled: total(s, g) > s.brim }]));
}

/** Who takes the pot: the goblets that didn't spill, the total closest to the brim, then more cards, else they split; all spilled, all split. */
function showdownWinners(s: BrimState, contenders: GuestId[]): GuestId[] {
  const held = contenders.filter((g) => total(s, g) <= s.brim);
  if (held.length === 0) return contenders;
  const best = Math.max(...held.map((g) => total(s, g)));
  const level = held.filter((g) => total(s, g) === best);
  const most = Math.max(...level.map((g) => count(s, g)));
  return level.filter((g) => count(s, g) === most);
}

/** The showdown has been shown: the pot is paid, split between level goblets. The odd chip goes to the guest who acted second in a Duel; at a table, one each in seat order from the guest who acts first. */
function payShowdown(s: BrimState, at: number): void {
  const winners = showdownWinners(s, s.betting!.inDeal);
  const whole = pot(s);
  const share = Math.floor(whole / winners.length);
  const payouts = Object.fromEntries(winners.map((g) => [g, share]));
  const odd = whole - share * winners.length;
  if (s.def.kind === "salon") {
    for (const g of fromFirst(s).filter((g) => winners.includes(g)).slice(0, odd)) payouts[g]! += 1;
  } else if (odd > 0) payouts[winners.find((g) => g !== s.first) ?? winners[0]!]! += odd;
  closeDeal(s, at, winners, payouts, true);
}

function closeDeal(s: BrimState, at: number, winners: GuestId[], payouts: Record<GuestId, number>, showdown: boolean): void {
  const b = s.betting!;
  s.past.push({
    deal: s.dealIndex + 1,
    brim: s.brim,
    dealt: structuredClone(s.dealt),
    up: structuredClone(s.up),
    poured: Object.fromEntries(s.atTable.map((g) => [g, s.up[g]!.slice(1)])),
    totals: Object.fromEntries(s.atTable.map((g) => [g, total(s, g)])),
    spilled: s.atTable.filter((g) => total(s, g) > s.brim),
    folded: s.atTable.filter((g) => !b.inDeal.includes(g)),
    showdown,
    winners: [...winners],
    payouts: { ...payouts },
    pot: pot(s),
  });
  const dealStart = { ...s.chips };
  for (const g of s.atTable) s.chips[g] = s.chips[g]! - s.def.ante - putIn(b, g) + (payouts[g] ?? 0);
  s.betting = null;
  s.refill = null;
  s.showdownEndsAt = null;
  if (s.def.kind === "salon") {
    // A guest who can't pay the next ante is out, with no comeback, and ranks by when and by their chips at the start of this Deal.
    const gone = s.atTable.filter((g) => !s.left.includes(g) && s.chips[g]! < s.def.ante);
    for (const g of gone) s.out.push({ guest: g, deal: s.dealIndex + 1, chips: dealStart[g]! });
    s.atTable = s.atTable.filter((g) => !gone.includes(g));
    const seconds = s.def.outShownSeconds ?? 0;
    if (gone.length > 0 && seconds > 0) {
      s.announced = gone;
      s.step = "announced";
      s.stepEndsAt = at + ms(seconds);
      return;
    }
  }
  openDeal(s, at);
}

/** Every goblet of every Deal, folded ones included, once the match is over. */
function unmaskingOf(s: BrimState): BrimUnmasking {
  return {
    type: "brim",
    deals: s.past.map((d) => ({
      deal: d.deal,
      brim: d.brim,
      goblets: Object.fromEntries(Object.keys(d.dealt).map((g) => {
        const up = d.up[g]!;
        const down = [...d.dealt[g]!];
        down.splice(down.indexOf(up[0]!), 1);
        return [g, { down, up: [...up], total: d.totals[g]!, spilled: d.spilled.includes(g) }];
      })),
      folded: [...d.folded],
      showdown: d.showdown,
      winners: [...d.winners],
      payouts: { ...d.payouts },
      pot: d.pot,
    })),
    chips: { ...s.chips },
    winner: s.outcome && "winner" in s.outcome ? s.outcome.winner : null,
    why: s.why!,
    out: s.out.map(({ guest, deal }) => ({ guest, deal })),
    left: [...s.left],
  };
}

/** Ends a Duel: the Deals are over, or a guest can't pay the ante and the other wins; otherwise more chips wins, and level chips tie. */
function endMatch(s: BrimState): void {
  const cantAnte = s.guests.filter((g) => s.chips[g]! < s.def.ante);
  const [a, b] = s.guests as [GuestId, GuestId];
  if (cantAnte.length === 1) {
    s.outcome = { winner: s.guests.find((g) => g !== cantAnte[0])! };
    s.why = "ante";
  } else if (s.chips[a] === s.chips[b]) {
    s.outcome = { tie: true };
    s.why = "level";
  } else {
    s.outcome = { winner: s.chips[a]! > s.chips[b]! ? a : b };
    s.why = "chips";
  }
}

/** A Brimming Table's Ranking: the guests at the table by chips, then out guests (last out highest, then more chips at the start of that Deal), then leavers (a later leaver above an earlier one). Level guests share a place. */
function tableRanking(s: BrimState): Ranking {
  const places: Ranking = [];
  const group = <T extends { guest: GuestId }>(entries: T[], key: (e: T) => number[]) => {
    const sorted = [...entries].sort((a, b) => {
      const ka = key(a), kb = key(b);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i]! - ka[i]!;
      return 0;
    });
    sorted.forEach((e, i) => {
      const prev = sorted[i - 1];
      if (prev && key(prev).every((v, j) => v === key(e)[j])) places[places.length - 1]!.push(e.guest);
      else places.push([e.guest]);
    });
  };
  group(s.atTable.map((guest) => ({ guest, chips: s.chips[guest]! })), (e) => [e.chips]);
  group(s.out, (e) => [e.deal, e.chips]);
  for (const g of [...s.left].reverse()) places.push([g]);
  return places.map((p) => s.guests.filter((g) => p.includes(g)));
}

/**
 * Opens the next Deal at `at`: the brim and a fresh deck dealt from the seed, the first guest alternating (a Duel) or the next at the table (a Brimming Table); or ends the match.
 * A Brimming Table first deals out guests who left, and ends once one guest or none is left at the table.
 */
function openDeal(s: BrimState, at: number): void {
  const salon = s.def.kind === "salon";
  if (salon) {
    for (const g of s.atTable.filter((g) => s.left.includes(g))) s.chips[g] = 0;
    s.atTable = s.atTable.filter((g) => !s.left.includes(g));
  }
  s.dealIndex += 1;
  s.announced = null;
  if (salon ? s.atTable.length <= 1 || s.dealIndex >= s.def.deals : s.dealIndex >= s.def.deals || s.guests.some((g) => s.chips[g]! < s.def.ante)) {
    if (salon) {
      s.ranking = tableRanking(s);
      s.why = s.out.length > 0 && s.atTable.length <= 1 ? "ante" : "chips";
    } else endMatch(s);
    s.step = "ended";
    s.stepEndsAt = null;
    s.pick = null;
    s.betting = null;
    s.refill = null;
    s.showdownEndsAt = null;
    return;
  }
  const dealt = dealBrim(s.def, s.atTable.length, s.seed);
  s.seed = dealt.seed;
  s.brim = dealt.brim;
  s.dealt = Object.fromEntries(s.atTable.map((g, i) => [g, dealt.goblets[i]!]));
  s.down = structuredClone(s.dealt);
  s.up = Object.fromEntries(s.atTable.map((g) => [g, []]));
  s.deck = dealt.deck;
  s.settled = [];
  s.first = salon
    ? s.dealIndex === 0 ? s.atTable[0]! : nextInTurn(s.guests, s.first, (g) => s.atTable.includes(g))!
    : firstToAct(s.guests, s.start, s.dealIndex, () => true)!;
  s.step = "dealt";
  s.stepEndsAt = at + ms(s.def.dealShownSeconds);
}
