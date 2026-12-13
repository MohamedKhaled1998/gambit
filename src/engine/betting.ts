import type { GuestId } from "../shared/types";
import { nextInTurn, startTurn, turnDeadline, turnExpired, turnPresence, type Turn } from "./turn-order";

/** What a match type sets for its betting: the minimum bet of each round, how many raises a round allows, and how long a turn lasts. The ante is the caller's, taken before betting opens. */
export interface BettingOptions {
  minimumBet: readonly number[];
  raises: number;
  turnMs: number;
}

/** What a guest may do on their turn: bet or raise to a round total, call, or fold. There is no checking. */
export type BettingAction = { type: "bet"; to: number } | { type: "call" } | { type: "fold" };

export type BettingRejection =
  | "not your turn"
  | "the betting round is over"
  | "no checking: bet or fold"
  | "nothing to call"
  | "below the minimum bet"
  | "above the cap"
  | "a raise must beat the current bet"
  | "no raises left";

/** The betting of one Deal, for any guests in seat order. Pure: time comes in as `now`. */
export interface BettingState {
  seats: GuestId[];
  /** Guests still in the Deal (not folded), in seat order. */
  inDeal: GuestId[];
  /** Fixed for the Deal: the smaller stack after the ante. */
  cap: number;
  minimumBet: number[];
  maxRaises: number;
  turnMs: number;
  /** 0 for the first betting round, 1 for the second. */
  round: number;
  /** Each guest's total bet in this round. */
  bets: Record<GuestId, number>;
  /** What each guest put in during earlier rounds. */
  committed: Record<GuestId, number>;
  raises: number;
  acted: GuestId[];
  /** Who acts first in each round. */
  first: GuestId;
  here: Record<GuestId, boolean>;
  turn: Turn | null;
  status: "betting" | "round over" | "won";
  winner?: GuestId;
}

const current = (s: BettingState) => Math.max(0, ...s.inDeal.map((g) => s.bets[g]!));

/** Who acts first in a Deal: the drawn first seat on the first Deal, then the next seat in turn for each Deal, skipping guests not in. */
export function firstToAct(seats: readonly GuestId[], start: GuestId, dealIndex: number, isIn: (guest: GuestId) => boolean): GuestId | null {
  let guest: GuestId | null = isIn(start) ? start : nextInTurn(seats, start, isIn);
  for (let i = 0; i < dealIndex && guest; i++) guest = nextInTurn(seats, guest, isIn);
  return guest;
}

/** Opens the first betting round of a Deal. `stacks` are what each guest has after the ante. */
export function openBetting(
  options: BettingOptions,
  seats: readonly GuestId[],
  stacks: Record<GuestId, number>,
  first: GuestId,
  isHere: (guest: GuestId) => boolean,
  now: number,
): BettingState {
  const zero = Object.fromEntries(seats.map((g) => [g, 0]));
  const state: BettingState = {
    seats: [...seats],
    inDeal: [...seats],
    cap: Math.min(...seats.map((g) => stacks[g]!)),
    minimumBet: [...options.minimumBet],
    maxRaises: options.raises,
    turnMs: options.turnMs,
    round: 0,
    bets: { ...zero },
    committed: { ...zero },
    raises: 0,
    acted: [],
    first,
    here: Object.fromEntries(seats.map((g) => [g, isHere(g)])),
    turn: null,
    status: "betting",
  };
  return beginRound(state, now);
}

/** The next betting round, once the last is over; skipped (still "round over") when the cap is already in. */
export function openRound(state: BettingState, now: number): BettingState {
  if (state.status !== "round over") return state;
  const committed = { ...state.committed };
  for (const g of state.seats) committed[g] = committed[g]! + state.bets[g]!;
  const bets = Object.fromEntries(state.seats.map((g) => [g, 0]));
  return beginRound({ ...state, round: state.round + 1, committed, bets, raises: 0, acted: [], status: "betting" }, now);
}

function beginRound(state: BettingState, now: number): BettingState {
  const room = state.cap - Math.min(...state.inDeal.map((g) => state.committed[g]!));
  const starter = state.inDeal.includes(state.first) ? state.first : nextInTurn(state.seats, state.first, (g) => state.inDeal.includes(g));
  if (room <= 0 || starter === null) return { ...state, status: "round over", turn: null };
  return { ...state, turn: startTurn(starter, state.here[starter]!, now, state.turnMs) };
}

export function actBetting(
  state: BettingState,
  guest: GuestId,
  action: BettingAction,
  now: number,
): { ok: true; state: BettingState } | { ok: false; reason: BettingRejection } {
  if (state.status !== "betting" || !state.turn) return { ok: false, reason: "the betting round is over" };
  if (state.turn.guest !== guest) return { ok: false, reason: "not your turn" };
  const level = current(state);
  if (action.type === "fold") return { ok: true, state: fold(state, guest, now) };
  const room = state.cap - state.committed[guest]!;
  if (action.type === "call") {
    if (level === 0) return { ok: false, reason: "no checking: bet or fold" };
    return { ok: true, state: advance({ ...state, bets: { ...state.bets, [guest]: level }, acted: [...state.acted, guest] }, guest, now) };
  }
  const to = action.to;
  if (!Number.isInteger(to) || to > room) return { ok: false, reason: "above the cap" };
  const minimum = Math.min(state.minimumBet[state.round]!, room);
  if (level === 0) {
    if (to < minimum) return { ok: false, reason: "below the minimum bet" };
  } else {
    if (state.raises >= state.maxRaises) return { ok: false, reason: "no raises left" };
    if (to <= level) return { ok: false, reason: "a raise must beat the current bet" };
    if (to < minimum) return { ok: false, reason: "below the minimum bet" };
  }
  const next = { ...state, bets: { ...state.bets, [guest]: to }, raises: level === 0 ? state.raises : state.raises + 1, acted: [guest] };
  return { ok: true, state: advance(next, guest, now) };
}

function fold(state: BettingState, guest: GuestId, now: number): BettingState {
  const inDeal = state.inDeal.filter((g) => g !== guest);
  const next = { ...state, inDeal, acted: state.acted.filter((g) => g !== guest) };
  if (inDeal.length === 1) return { ...next, status: "won", winner: inDeal[0]!, turn: null };
  return advance(next, guest, now);
}

/** After `guest` acted: the round ends if bets are level and everyone in has acted, else the next guest in turn. */
function advance(state: BettingState, guest: GuestId, now: number): BettingState {
  const level = current(state);
  const done = state.inDeal.every((g) => state.acted.includes(g) && state.bets[g] === level);
  if (done) return { ...state, status: "round over", turn: null };
  const next = nextInTurn(state.seats, guest, (g) => state.inDeal.includes(g))!;
  return { ...state, turn: startTurn(next, state.here[next]!, now, state.turnMs) };
}

export function bettingDeadline(state: BettingState): number | null {
  return state.turn ? turnDeadline(state.turn) : null;
}

/** A missed turn (20 s, or the Grace for an absent guest) folds. */
export function tickBetting(state: BettingState, now: number): BettingState {
  let s = state;
  while (s.status === "betting" && s.turn && turnExpired(s.turn, now)) s = fold(s, s.turn.guest, turnDeadline(s.turn));
  return s;
}

export function bettingPresence(state: BettingState, guest: GuestId, here: boolean, now: number): BettingState {
  const next = { ...state, here: { ...state.here, [guest]: here } };
  if (next.turn?.guest === guest) next.turn = turnPresence(next.turn, here, now);
  return next;
}

/** What a guest has put in across the Deal's betting so far, the open round included (the ante is not counted). */
export function putIn(state: BettingState, guest: GuestId): number {
  return state.committed[guest]! + state.bets[guest]!;
}

/**
 * A guest drops out of the Deal at once, whoever's turn it is, because they left the game: what they put in stays in the pot.
 * Their turn passes on if it was theirs; otherwise the turn stays where it was, and the round ends if the guests still in are all level.
 */
export function foldAtOnce(state: BettingState, guest: GuestId, now: number): BettingState {
  if (!state.inDeal.includes(guest) || state.status === "won") return state;
  if (state.status === "betting" && state.turn?.guest === guest) return fold(state, guest, now);
  const inDeal = state.inDeal.filter((g) => g !== guest);
  const next = { ...state, inDeal, acted: state.acted.filter((g) => g !== guest) };
  if (inDeal.length === 1) return { ...next, status: "won", winner: inDeal[0]!, turn: null };
  if (state.status === "betting") {
    const level = current(next);
    if (inDeal.every((g) => next.acted.includes(g) && next.bets[g] === level)) return { ...next, status: "round over", turn: null };
  }
  return next;
}
