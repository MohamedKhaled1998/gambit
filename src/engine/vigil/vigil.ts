import type { GuestId, MatchResult, Ranking, VigilDef, VigilUnmasking, VigilView } from "../../shared/types";
import { duelGuests, duelRanking } from "../ranking";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";

/** A closed Lot: what each guest bid (null: sat out) and who took the Favour (null: No Favour). */
export interface VigilLot {
  lot: number;
  bids: Record<GuestId, number | null>;
  winner: GuestId | null;
}

/** What a Vigil match holds. Times are server milliseconds; a hold is only ever measured from the actions' arrival times. */
export interface VigilState {
  def: VigilDef;
  guests: [GuestId, GuestId];
  seed: number;
  /** The Lot now up, from 1. */
  lot: number;
  step: "countdown" | "burning" | "pause" | "result" | "done";
  /** What is left of each Candle, in ms, settled when a guest lets go. */
  candle: Record<GuestId, number>;
  favours: Record<GuestId, number>;
  /** Holding the Candle button: freely during the countdown, from entering until letting go after it. */
  holding: Record<GuestId, boolean>;
  /** In the Lot: held when the countdown ended, and not let go yet. */
  entered: Record<GuestId, boolean>;
  /** Bids made in the Lot so far (floored holds, in ms). */
  bids: Record<GuestId, number | null>;
  /** When the Lot's countdown ends and its Candles begin to burn. */
  burnFrom: number;
  /** Closed Lots, in order. */
  lots: VigilLot[];
  /** How many of those have had their result shown. */
  shown: number;
  deadline: number | null;
  outcome: MatchResult | null;
  /** What decided the match, once it has ended. */
  why: VigilUnmasking["why"] | null;
}

export type VigilAction = { type: "press" } | { type: "release" };

type VigilType = MatchType<VigilDef, VigilState, VigilAction>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;

const ms = (seconds: number) => Math.round(seconds * 1000);

export const vigil: VigilType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    const state: VigilState = {
      def: structuredClone(def),
      guests: [...guests],
      seed,
      lot: 0,
      step: "countdown",
      candle: { [guests[0]]: ms(def.candleSeconds), [guests[1]]: ms(def.candleSeconds) },
      favours: { [guests[0]]: 0, [guests[1]]: 0 },
      holding: {},
      entered: {},
      bids: {},
      burnFrom: at,
      lots: [],
      shown: 0,
      deadline: null,
      outcome: null,
      why: null,
    };
    openLot(state, at);
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return NO_SUCH_STEP;
    const next = advance(state, now);
    if (action.type === "press") {
      if (next.step !== "countdown" || next.candle[guest]! <= 0) return NO_SUCH_STEP;
      next.holding[guest] = true;
      return { ok: true, state: next };
    }
    if (action.type === "release") {
      if (next.step === "countdown") {
        if (!next.holding[guest]) return NO_SUCH_STEP;
        next.holding[guest] = false;
        return { ok: true, state: next };
      }
      if (next.step !== "burning" || !next.entered[guest]) return NO_SUCH_STEP;
      letGo(next, guest, now);
      settle(next, now);
      return { ok: true, state: next };
    }
    return NO_SUCH_STEP;
  },

  tick: (state, now) => (state.deadline !== null && now >= state.deadline ? advance(state, now) : state),

  nextDeadline: (state) => state.deadline,

  viewFor(state, guest): VigilView {
    // While a Lot is burning or paused, a guest sees only their own part of it: the rival's release, burn-out and the Lot's closing
    // must not show in a step, a deadline or a Favour. Their own Candle is the one thing that can end their burn.
    const hidden = state.step === "burning" || state.step === "pause";
    const mine = state.step === "burning" && state.entered[guest] === true;
    const seated = state.guests.includes(guest);
    const satOut = seated && hidden && !mine && !(guest in state.bids);
    const shown = state.lots.slice(0, state.shown);
    const favours: Record<GuestId, number> = Object.fromEntries(state.guests.map((g) => [g, shown.filter((l) => l.winner === g).length]));
    return {
      type: "vigil",
      step: hidden ? (mine ? "burning" : "pause") : state.step,
      lot: state.lot,
      lots: state.def.lots,
      favours,
      candleMs: state.candle[guest] ?? 0,
      candleMaxMs: ms(state.def.candleSeconds),
      resolutionMs: ms(state.def.resolutionSeconds),
      holding: state.holding[guest] === true,
      burning: mine,
      satOut,
      burnFrom: state.burnFrom,
      results: shown.map((l) => ({ lot: l.lot, winner: l.winner })),
      deadline: mine ? state.burnFrom + state.candle[guest]! : hidden ? null : state.deadline,
    };
  },

  // The match's own ending, unmasking and leave rule are built on top of this by later tickets.
  unmasking(state): VigilUnmasking | null {
    if (!state.outcome || !state.why) return null;
    return {
      type: "vigil",
      lots: state.lots.map((l) => ({ lot: l.lot, bids: { ...l.bids }, winner: l.winner })),
      candleMs: { ...state.candle },
      winner: "winner" in state.outcome ? state.outcome.winner : null,
      why: state.why,
    };
  },
  presence(state, guest, here, now) {
    if (here || !state.guests.includes(guest)) return state;
    const next = advance(state, now);
    // Away while holding in the countdown: not holding when it ends, so they sit the Lot out.
    if (next.step === "countdown") next.holding[guest] = false;
    // Away while burning: they let go at the moment the server saw the close.
    else if (next.step === "burning" && next.entered[guest]) {
      letGo(next, guest, now);
      settle(next, now);
    }
    return next;
  },
  leave: (state) => state,
  result: (state): Ranking | null => duelRanking(state.guests, state.outcome),
};

/** Runs every event whose time has come, each at its own deadline. */
function advance(state: VigilState, now: number): VigilState {
  const next = structuredClone(state);
  while (next.deadline !== null && now >= next.deadline) step(next, next.deadline);
  return next;
}

/** Opens the next Lot at `at`: a countdown that ends `countdownSeconds` later. */
function openLot(state: VigilState, at: number): void {
  state.lot += 1;
  state.step = "countdown";
  state.holding = {};
  state.entered = {};
  state.bids = {};
  state.burnFrom = at + ms(state.def.countdownSeconds);
  state.deadline = state.burnFrom;
}

/** The event due at `at`. */
function step(state: VigilState, at: number): void {
  if (state.step === "countdown") {
    for (const g of state.guests) state.entered[g] = state.holding[g] === true && state.candle[g]! > 0;
    state.step = "burning";
    settle(state, at);
  } else if (state.step === "burning") {
    for (const g of state.guests) if (state.entered[g] && state.burnFrom + state.candle[g]! <= at) letGo(state, g, at);
    settle(state, at);
  } else if (state.step === "pause") {
    state.step = "result";
    state.shown += 1;
    state.deadline = at + ms(state.def.resultSeconds);
  } else if (state.step === "result") {
    if (!decide(state)) openLot(state, at);
  }
}

/** A holder lets go at `at` (or burns out): the Candle loses the exact time held, and the bid is that time rounded down. */
function letGo(state: VigilState, guest: GuestId, at: number): void {
  const held = Math.min(at - state.burnFrom, state.candle[guest]!);
  state.candle[guest] = state.candle[guest]! - held;
  const resolution = ms(state.def.resolutionSeconds);
  state.bids[guest] = Math.floor(held / resolution) * resolution;
  state.entered[guest] = false;
  state.holding[guest] = false;
}

/** While burning: closes the Lot once nobody is still in, otherwise waits for the soonest Candle to burn out. */
function settle(state: VigilState, at: number): void {
  const burning = state.guests.filter((g) => state.entered[g]);
  if (burning.length > 0) {
    state.deadline = Math.min(...burning.map((g) => state.burnFrom + state.candle[g]!));
    return;
  }
  const [a, b] = state.guests;
  const bidA = state.bids[a] ?? null;
  const bidB = state.bids[b] ?? null;
  let winner: GuestId | null = null;
  if (bidA !== null && (bidB === null || bidA > bidB)) winner = a;
  else if (bidB !== null && (bidA === null || bidB > bidA)) winner = b;
  if (winner) state.favours[winner] = (state.favours[winner] ?? 0) + 1;
  state.lots.push({ lot: state.lot, bids: { [a]: bidA, [b]: bidB }, winner });
  let pause: number;
  [pause, state.seed] = drawInt(state.seed, ms(state.def.pauseSeconds.min), ms(state.def.pauseSeconds.max));
  state.step = "pause";
  state.deadline = at + pause;
}

/** Ends the match after a result if it is decided: a lead greater than the Lots left, or the last Lot played. Returns whether it ended. */
function decide(state: VigilState): boolean {
  const [a, b] = state.guests;
  const left = state.def.lots - state.lot;
  const lead = state.favours[a]! - state.favours[b]!;
  if (left > 0 && Math.abs(lead) <= left) return false;
  const resolution = ms(state.def.resolutionSeconds);
  const candle = (g: GuestId) => Math.floor(state.candle[g]! / resolution);
  let winner: GuestId | null = null;
  if (lead !== 0) {
    winner = lead > 0 ? a : b;
    state.why = "favours";
  } else if (candle(a) !== candle(b)) {
    winner = candle(a) > candle(b) ? a : b;
    state.why = "candle";
  } else state.why = "level";
  state.outcome = winner ? { winner } : { tie: true };
  state.step = "done";
  state.deadline = null;
  return true;
}
