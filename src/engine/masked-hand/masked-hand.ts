import type {
  GuestId, MaskedHandAccusation, MaskedHandDef, MaskedHandPastDeal, MaskedHandUnmasking, MaskedHandView, Ranking, Rejection, MatchResult,
} from "../../shared/types";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";
import { duelGuests, duelRanking, rankingOf } from "../ranking";
import { nextInTurn } from "../turn-order";
import {
  accusationDeadline, accusationPresence, accusationReady, accuse, openAccusations, tickAccusations, type Accusation, type AccusationPhase,
} from "./accusation";
import {
  actBetting, bettingDeadline, bettingPresence, firstToAct, openBetting, openRound, putIn, tickBetting, type BettingAction, type BettingState,
} from "../betting";
import { dealCards, targetFor } from "./deal";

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
  safe: GuestId[];
  out: GuestId[];
  gifts: { from: GuestId; chips: number }[];
}

/** What a Masked Hand match holds. Times are server milliseconds. */
export interface MaskedHandState {
  def: MaskedHandDef;
  /** Every seat, in seat order: two for a Duel, three to six for a Masked Table. */
  guests: GuestId[];
  /** The guests at the table (neither safe nor out) in seat order: the ones dealt in. A Duel keeps both. */
  atTable: GuestId[];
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
  step: "dealt" | "betting" | "turned" | "accusing" | "announced" | "ended";
  /** Guests made safe, in order: the Deal and their chips after the pot, before the Gift. */
  safe: { guest: GuestId; deal: number; chips: number }[];
  /** Guests who went out, in order: the Deal and their chips at its start. */
  out: { guest: GuestId; deal: number; chips: number }[];
  /** Guests who left, in order. Their chips become a Gift once the pot in play is paid. */
  left: GuestId[];
  /** The safe or out announcement showing now. */
  announced: { safe: GuestId[]; out: GuestId[] } | null;
  hidden: Record<GuestId, number[]>;
  table: number[];
  /** When a timed step (the cards just dealt or turned) ends. */
  stepEndsAt: number | null;
  betting: BettingState | null;
  accusation: AccusationPhase | null;
  past: DealRecord[];
  outcome: MatchResult | null;
  /** A Masked Table's Ranking once it has ended; a Duel's comes from its outcome. */
  ranking: Ranking | null;
  why: MaskedHandUnmasking["why"] | null;
}

type MaskedHandType = MatchType<MaskedHandDef, MaskedHandState, MaskedHandAct>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;
const ms = (seconds: number) => Math.round(seconds * 1000);

export const maskedHand: MaskedHandType = {
  start(def, seats, seed, at) {
    const salon = def.kind === "salon";
    if (salon && !def.guestCounts.includes(seats.length)) throw new Error(`${def.name} doesn't play ${seats.length} guests`);
    const guests = salon ? [...seats] : duelGuests(seats);
    let drawn = 0;
    if (!salon) [drawn, seed] = drawInt(seed, 0, guests.length - 1);
    const state: MaskedHandState = {
      def: structuredClone(def),
      guests: [...guests],
      atTable: [...guests],
      seed,
      chips: Object.fromEntries(guests.map((g) => [g, def.startingChips])),
      dealIndex: -1,
      start: guests[drawn]!,
      first: guests[drawn]!,
      here: Object.fromEntries(guests.map((g) => [g, true])),
      step: "dealt",
      safe: [],
      out: [],
      left: [],
      announced: null,
      hidden: {},
      table: [],
      stepEndsAt: null,
      betting: null,
      accusation: null,
      past: [],
      outcome: null,
      ranking: null,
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
    const stacks = Object.fromEntries(
      state.guests.map((g) => [g, state.chips[g]! - (state.step === "ended" || state.step === "announced" || !state.atTable.includes(g) ? 0 : state.def.ante + (b ? putIn(b, g) : 0))]),
    );
    // Once a Deal's chips are settled the stacks are the chips themselves.
    const open = state.step !== "ended" && state.step !== "announced";
    return {
      type: "maskedHand",
      /** The Deal now up, or for an ended match the Deals played. */
      deal: state.step === "ended" ? state.past.length : state.dealIndex + 1,
      deals: state.def.deals,
      step: state.step === "accusing" ? (a?.status === "showdown" ? "showdown" : "accusing") : state.step,
      mine: state.step === "ended" || state.step === "announced" ? [] : [...(state.hidden[guest] ?? [])],
      table: state.table.slice(0, tableUp(state)),
      stacks: open ? stacks : { ...state.chips },
      pot: open ? pot(state) : 0,
      cap: open && b ? b.cap : 0,
      room: open && b ? b.cap - Math.min(...b.inDeal.map((g) => b.committed[g]!)) : 0,
      bets: Object.fromEntries(state.guests.map((g) => [g, b?.bets[g] ?? 0])),
      folded: b ? state.atTable.filter((g) => !b.inDeal.includes(g)) : [],
      raisesLeft: b ? Math.max(0, b.maxRaises - b.raises) : state.def.raises,
      turn: b?.turn && state.step === "betting" ? { guest: b.turn.guest, deadline: bettingDeadline(b)! } : null,
      first: state.first,
      ready: a?.status === "accusing" ? accusationReady(a) : null,
      sealed: a?.status === "accusing" && guest in a.step.acts,
      accusations: showdown ? { ...showdown.accusations } : null,
      accusationHits: showdown ? { ...showdown.hits } : null,
      accused: showdown ? { ...showdown.accused } : null,
      shown: showdown ? Object.fromEntries(a!.step.guests.map((g) => [g, [...a!.hidden[g]!]])) : null,
      showdown: showdown ? { winners: [...showdown.winners], pot: a!.pot, hands: structuredClone(showdown.hands) } : null,
      past: state.past.map(publicDeal),
      deadline: deadlineOf(state),
      target: state.def.raceToSafe ? targetFor(state.def, state.guests.length) : null,
      safe: state.safe.map((e) => e.guest),
      out: state.out.map((e) => e.guest),
      announced: state.announced ? { safe: [...state.announced.safe], out: [...state.announced.out] } : null,
    };
  },

  unmasking(state): MaskedHandUnmasking | null {
    if ((!state.outcome && !state.ranking) || !state.why) return null;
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
        safe: [...(d.safe ?? [])],
        out: [...(d.out ?? [])],
        gifts: (d.gifts ?? []).map((g) => ({ ...g })),
      })),
      chips: { ...state.chips },
      winner: state.outcome && "winner" in state.outcome ? state.outcome.winner : null,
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

  leave(state, guest, now) {
    if (state.def.kind !== "salon" || state.step === "ended" || !state.atTable.includes(guest) || state.left.includes(guest)) return state;
    const next = advance(state, now);
    if (next.step === "ended" || !next.atTable.includes(guest)) return next;
    next.left = [...next.left, guest];
    return next;
  },
  resume(state, _now, pausedForMs) {
    if (state.step === "ended" || pausedForMs <= 0) return state;
    const next = structuredClone(state);
    if (next.stepEndsAt !== null) next.stepEndsAt += pausedForMs;
    if (next.betting?.turn) {
      next.betting.turn = {
        ...next.betting.turn,
        endsAt: next.betting.turn.endsAt + pausedForMs,
        absentSince: next.betting.turn.absentSince === null ? null : next.betting.turn.absentSince + pausedForMs,
      };
    }
    if (next.accusation) {
      next.accusation.step = { ...next.accusation.step, endsAt: next.accusation.step.endsAt + pausedForMs };
      if (next.accusation.showdownEndsAt !== null) next.accusation.showdownEndsAt += pausedForMs;
    }
    return next;
  },
  result: (state): Ranking | null => state.ranking ?? duelRanking(state.guests, state.outcome),
};

const pot = (s: MaskedHandState) => s.def.ante * s.atTable.length + (s.betting ? s.atTable.reduce((sum, g) => sum + putIn(s.betting!, g), 0) : 0);

/** How many table cards are turned up: the first two until the first betting round is over, then all. */
function tableUp(s: MaskedHandState): number {
  const [first = 0] = s.def.tableCards;
  if (s.step === "dealt" || (s.step === "betting" && s.betting?.round === 0)) return first;
  return s.table.length;
}

function deadlineOf(s: MaskedHandState): number | null {
  if (s.step === "dealt" || s.step === "turned" || s.step === "announced") return s.stepEndsAt;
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
  if (s.step === "announced") {
    s.announced = null;
    openDeal(s, at);
  } else if (s.step === "dealt") {
    s.betting = openBetting({ minimumBet: s.def.minimumBet, raises: s.def.raises, turnMs: Math.round(s.def.turnSeconds * 1000) }, s.atTable, stacksAfterAnte(s), s.first, (g) => s.here[g]!, at);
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

const stacksAfterAnte = (s: MaskedHandState): Record<GuestId, number> => Object.fromEntries(s.atTable.map((g) => [g, s.chips[g]! - s.def.ante]));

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
  s.accusation = openAccusations(s.def, b.inDeal, s.hidden, s.table, pot(s), order, (g) => s.here[g]!, at);
  s.step = "accusing";
  settleAccusations(s, at);
}

/** Who takes an odd chip first: at a Masked Table the Deal's first actor, then on in seat order; in a Duel the guest who acted second. */
function oddChipOrder(s: MaskedHandState): GuestId[] {
  const from = s.def.kind === "salon" ? s.first : nextInTurn(s.atTable, s.first, () => true)!;
  const at = s.atTable.indexOf(from);
  return s.atTable.map((_, i) => s.atTable[(at + i) % s.atTable.length]!);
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
  const record: DealRecord = {
    deal: s.dealIndex + 1,
    hidden: structuredClone(s.hidden),
    table: [...s.table],
    folded: s.atTable.filter((g) => !b.inDeal.includes(g)),
    accusations: result ? { ...result.accusations } : Object.fromEntries(s.atTable.map((g) => [g, null])),
    hits: Object.fromEntries(s.atTable.map((g) => [g, result?.hits[g] ?? false])),
    winners: [...winners],
    pot: total,
    showdown,
    safe: [],
    out: [],
    gifts: [],
  };
  s.past.push(record);
  const dealStart = { ...s.chips };
  s.betting = null;
  s.accusation = null;
  for (const g of s.atTable) s.chips[g] = s.chips[g]! - s.def.ante - putIn(b, g) + (payouts[g] ?? 0);
  if (s.def.raceToSafe) {
    const settled = settleTable(s, dealStart);
    record.safe = settled.safe;
    record.out = settled.out;
    record.gifts = settled.gifts;
  }
  const seconds = s.def.safeShownSeconds ?? 0;
  if (s.announced && seconds > 0) {
    s.step = "announced";
    s.stepEndsAt = at + ms(seconds);
    return;
  }
  s.announced = null;
  openDeal(s, at);
}

/** Hands `chips` to the guests at the table: evenly, the odd chips one each in seat order from the guest after `from`. */
function gift(s: MaskedHandState, chips: number, from: GuestId): void {
  if (chips <= 0 || s.atTable.length === 0) return;
  const each = Math.floor(chips / s.atTable.length);
  let odd = chips - each * s.atTable.length;
  for (const g of s.atTable) s.chips[g]! += each;
  const order = s.guests;
  for (let i = 1; i <= order.length && odd > 0; i++) {
    const g = order[(order.indexOf(from) + i) % order.length]!;
    if (s.atTable.includes(g)) {
      s.chips[g]! += 1;
      odd -= 1;
    }
  }
}

/**
 * After a pot is paid: guests at the target are safe (keeping exactly it), those with no chips are out, and leavers go.
 * Surpluses and leavers' chips are Gifts to the guests still at the table; none reaches a guest who is out.
 */
function settleTable(s: MaskedHandState, dealStart: Record<GuestId, number>): { safe: GuestId[]; out: GuestId[]; gifts: { from: GuestId; chips: number }[] } {
  const deal = s.dealIndex + 1; // the Deal just played: openDeal settles leavers before it moves on
  const race = !!s.def.raceToSafe;
  const target = race ? targetFor(s.def, s.guests.length) : Infinity;
  const newSafe = s.atTable.filter((g) => !s.left.includes(g) && s.chips[g]! >= target).sort((a, b) => s.chips[b]! - s.chips[a]!);
  const newOut = !race ? [] : s.atTable.filter((g) => !s.left.includes(g) && !newSafe.includes(g) && s.chips[g]! < s.def.ante);
  const leaving = s.atTable.filter((g) => s.left.includes(g));
  for (const g of newSafe) s.safe.push({ guest: g, deal, chips: s.chips[g]! });
  for (const g of newOut) s.out.push({ guest: g, deal, chips: dealStart[g]! });
  const gone = [...newSafe, ...newOut, ...leaving];
  const gifts = [
    ...newSafe.map((g) => ({ from: g, chips: s.chips[g]! - target })),
    ...leaving.map((g) => ({ from: g, chips: s.chips[g]! })),
  ].filter((g) => g.chips > 0);
  s.atTable = s.atTable.filter((g) => !gone.includes(g));
  for (const g of newSafe) s.chips[g] = target;
  for (const g of leaving) s.chips[g] = 0;
  for (const { from, chips } of gifts) gift(s, chips, from);
  s.announced = newSafe.length + newOut.length > 0 ? { safe: newSafe, out: newOut } : null;
  return { safe: newSafe, out: newOut, gifts };
}

/** A Masked Table's Ranking: safe guests in order, the table by chips, out guests (last out highest), then leavers (a later leaver above an earlier one). */
function tableRanking(s: MaskedHandState): Ranking {
  const places: Ranking = [];
  const group = <T extends { guest: GuestId }>(entries: T[], key: (e: T) => number[]) => {
    const sorted = [...entries].sort((a, b) => {
      const ka = key(a), kb = key(b);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i]! - ka[i]!;
      return 0;
    });
    sorted.forEach((e, i) => {
      const prev = sorted[i - 1];
      const same = prev && key(prev).every((v, j) => v === key(e)[j]);
      if (same) places[places.length - 1]!.push(e.guest);
      else places.push([e.guest]);
    });
  };
  // Earlier safe ranks higher; the same pot is level on Deal and ordered by chips after the pot.
  group(s.safe, (e) => [-e.deal, e.chips]);
  group(s.atTable.map((guest) => ({ guest, chips: s.chips[guest]! })), (e) => [e.chips]);
  group(s.out, (e) => [e.deal, e.chips]);
  for (const g of [...s.left].reverse()) places.push([g]);
  return places.map((p) => s.guests.filter((g) => p.includes(g)));
}

/**
 * Opens the next Deal at `at`, or ends the match. A Duel ends when a guest can't pay the ante (the other wins) or after the last Deal (more chips win).
 * A Masked Table drops a guest who can't pay the ante from the table, and ends when one guest or none is left, or after the last Deal.
 */
function openDeal(s: MaskedHandState, at: number): void {
  const salon = s.def.kind === "salon";
  if (salon && s.left.some((g) => s.atTable.includes(g))) settleTable(s, s.chips);
  s.announced = null;
  s.dealIndex += 1;
  const broke = s.atTable.filter((g) => s.chips[g]! < s.def.ante);
  if (salon) s.atTable = s.atTable.filter((g) => !broke.includes(g));
  if (salon ? s.atTable.length <= 1 || s.dealIndex >= s.def.deals : broke.length > 0 || s.dealIndex >= s.def.deals) {
    s.step = "ended";
    s.stepEndsAt = null;
    s.betting = null;
    s.accusation = null;
    s.hidden = {};
    s.table = [];
    if (salon) {
      s.ranking = tableRanking(s);
      s.why = (broke.length > 0 || s.out.length > 0) && s.atTable.length <= 1 ? "ante" : "chips";
      return;
    }
    const a = s.guests[0]!;
    const b = s.guests[1]!;
    const winner = broke.length > 0 ? s.guests.find((g) => !broke.includes(g)) ?? null : s.chips[a]! > s.chips[b]! ? a : s.chips[b]! > s.chips[a]! ? b : null;
    s.outcome = winner ? { winner } : { tie: true };
    s.why = broke.length > 0 ? "ante" : winner ? "chips" : "level";
    return;
  }
  const dealt = dealCards(s.def, s.atTable.length, s.seed);
  s.seed = dealt.seed;
  s.hidden = Object.fromEntries(s.atTable.map((g, i) => [g, dealt.hidden[i]!]));
  s.table = dealt.table;
  s.first = salon ? (s.dealIndex === 0 ? s.atTable[0]! : nextInTurn(s.guests, s.first, (g) => s.atTable.includes(g))!) : firstToAct(s.guests, s.start, s.dealIndex, () => true)!;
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
