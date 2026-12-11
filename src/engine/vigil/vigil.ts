import type { GuestId, MatchResult, Ranking, VigilDef, VigilUnmasking, VigilView } from "../../shared/types";
import { duelGuests, duelRanking, rankingOf } from "../ranking";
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
  /** In seat order: two in a Duel, three or more in a Salon. */
  guests: GuestId[];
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
  /** True while paused by the Host. */
  paused?: boolean;
  /** True during the 3-second resume countdown before burning resumes. */
  resuming?: boolean;
  /** Candle time burned in the current Lot before a pause, per guest. */
  burned?: Record<GuestId, number>;
}

export const VIGIL_RESUME_COUNTDOWN_MS = 3_000;

export type VigilAction = { type: "press" } | { type: "release" };

type VigilType = MatchType<VigilDef, VigilState, VigilAction>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;

const ms = (seconds: number) => Math.round(seconds * 1000);

export const vigil: VigilType = {
  start(def, seats, seed, at) {
    const guests = def.kind === "duel" ? duelGuests(seats) : [...seats];
    const state: VigilState = {
      def: structuredClone(def),
      guests: [...guests],
      seed,
      lot: 0,
      step: "countdown",
      candle: Object.fromEntries(guests.map((g) => [g, ms(def.candleSeconds)])),
      favours: Object.fromEntries(guests.map((g) => [g, 0])),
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
    if (!state.guests.includes(guest) || state.paused) return NO_SUCH_STEP;
    const next = advance(state, now);
    const resuming = next.step === "burning" && next.resuming === true && next.entered[guest] === true;
    if (action.type === "press") {
      if ((next.step !== "countdown" && !resuming) || next.candle[guest]! <= 0) return NO_SUCH_STEP;
      next.holding[guest] = true;
      return { ok: true, state: next };
    }
    if (action.type === "release") {
      if (next.step === "countdown" || resuming) {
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

  tick: (state, now) => (state.paused !== true && state.deadline !== null && now >= state.deadline ? advance(state, now) : state),

  nextDeadline: (state) => (state.paused ? null : state.deadline),

  viewFor(state, guest): VigilView {
    // While a Lot is burning or paused, a guest sees only their own part of it: the rival's release, burn-out and the Lot's closing
    // must not show in a step, a deadline or a Favour. Their own Candle is the one thing that can end their burn.
    const hidden = state.step === "burning" || state.step === "pause";
    const mine = state.step === "burning" && state.entered[guest] === true;
    const resuming = mine && state.resuming === true;
    const burning = mine && !resuming && state.paused !== true;
    const myBurned = mine ? (state.burned?.[guest] ?? 0) : 0;
    const seated = state.guests.includes(guest);
    const satOut = seated && hidden && !mine && !(guest in state.bids);
    const shown = state.lots.slice(0, state.shown);
    const favours: Record<GuestId, number> = Object.fromEntries(state.guests.map((g) => [g, shown.filter((l) => l.winner === g).length]));
    return {
      type: "vigil",
      step: hidden ? (resuming ? "countdown" : mine ? "burning" : "pause") : state.step,
      lot: state.lot,
      lots: state.def.lots,
      favours,
      candleMs: state.candle[guest] ?? 0,
      candleMaxMs: ms(state.def.candleSeconds),
      resolutionMs: ms(state.def.resolutionSeconds),
      holding: state.holding[guest] === true,
      burning,
      satOut,
      ...(resuming ? { resuming: true } : {}),
      ...(myBurned > 0 ? { burnedMs: myBurned } : {}),
      burnFrom: state.step === "countdown" ? state.burnFrom : mine && state.paused !== true ? state.burnFrom : null,
      results: shown.map((l) => ({ lot: l.lot, winner: l.winner })),
      deadline: resuming ? state.burnFrom : burning ? state.burnFrom + state.candle[guest]! : hidden ? null : state.deadline,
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
    if (here || !state.guests.includes(guest) || state.paused) return state;
    const next = advance(state, now);
    // Away while holding in the countdown: not holding when it ends, so they sit the Lot out.
    if (next.step === "countdown" || (next.step === "burning" && next.resuming)) next.holding[guest] = false;
    // Away while burning: they let go at the moment the server saw the close.
    else if (next.step === "burning" && next.entered[guest]) {
      letGo(next, guest, now);
      settle(next, now);
    }
    return next;
  },
  leave: (state) => state,
  pause(state, now) {
    const next = advance(state, now);
    if (next.step === "done") return next;
    next.paused = true;
    if (next.step === "countdown") {
      next.holding = {};
      return next;
    }
    if (next.step === "burning") {
      if (!next.resuming) {
        next.burned ??= {};
        for (const g of next.guests) {
          if (!next.entered[g]) continue;
          const held = Math.min(Math.max(0, now - next.burnFrom), next.candle[g]!);
          next.candle[g] = next.candle[g]! - held;
          next.burned[g] = (next.burned[g] ?? 0) + held;
        }
      }
      next.resuming = false;
      next.holding = {};
      next.deadline = null;
    }
    return next;
  },
  resume(state, now, pausedForMs) {
    const next = structuredClone(state);
    next.paused = false;
    if (next.step === "done") return next;
    if (next.step === "burning") {
      next.resuming = true;
      next.holding = {};
      next.burnFrom = now + VIGIL_RESUME_COUNTDOWN_MS;
      next.deadline = next.burnFrom;
      return next;
    }
    if (next.step === "countdown") {
      next.holding = {};
      next.burnFrom += pausedForMs;
      if (next.deadline !== null) next.deadline += pausedForMs;
      return next;
    }
    if (next.deadline !== null) next.deadline += pausedForMs;
    return next;
  },
  // A Duel ends in a win or a tie; a Salon ranks every guest by Favours, then Candle left to the half-second, sharing places still level.
  result: (state): Ranking | null =>
    state.def.kind === "duel" ? duelRanking(state.guests, state.outcome) : state.step === "done" ? salonRanking(state) : null,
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
  state.burned = {};
  state.resuming = false;
  state.paused = false;
  state.burnFrom = at + ms(state.def.countdownSeconds);
  state.deadline = state.burnFrom;
}

/** The event due at `at`. */
function step(state: VigilState, at: number): void {
  if (state.step === "countdown") {
    for (const g of state.guests) state.entered[g] = state.holding[g] === true && state.candle[g]! > 0;
    state.step = "burning";
    state.resuming = false;
    state.burned = {};
    settle(state, at);
  } else if (state.step === "burning") {
    if (state.resuming) {
      state.resuming = false;
      for (const g of state.guests) {
        if (!state.entered[g]) continue;
        if (state.holding[g] !== true || state.candle[g]! <= 0) letGo(state, g, at);
      }
      settle(state, at);
    } else {
      for (const g of state.guests) if (state.entered[g] && state.burnFrom + state.candle[g]! <= at) letGo(state, g, at);
      settle(state, at);
    }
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
  const held = state.resuming ? 0 : Math.min(Math.max(0, at - state.burnFrom), state.candle[guest]!);
  state.candle[guest] = state.candle[guest]! - held;
  const total = (state.burned?.[guest] ?? 0) + held;
  const resolution = ms(state.def.resolutionSeconds);
  state.bids[guest] = Math.floor(total / resolution) * resolution;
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
  // The single highest bid takes the Favour; any bid beats sitting out, and a tie for the highest bid voids the Lot.
  const bids: Record<GuestId, number | null> = Object.fromEntries(state.guests.map((g) => [g, state.bids[g] ?? null]));
  const made = state.guests.filter((g) => bids[g] !== null);
  const top = Math.max(...made.map((g) => bids[g]!));
  const leaders = made.filter((g) => bids[g] === top);
  const winner: GuestId | null = leaders.length === 1 ? leaders[0]! : null;
  if (winner) state.favours[winner] = (state.favours[winner] ?? 0) + 1;
  state.lots.push({ lot: state.lot, bids, winner });
  let pause: number;
  [pause, state.seed] = drawInt(state.seed, ms(state.def.pauseSeconds.min), ms(state.def.pauseSeconds.max));
  state.step = "pause";
  state.deadline = at + pause;
}

/** Ends the match after a result if it is decided: a lead greater than the Lots left, or the last Lot played. Returns whether it ended. */
function decide(state: VigilState): boolean {
  const left = state.def.lots - state.lot;
  if (state.def.kind !== "duel") {
    // A Salon plays every Lot: places can change until the last.
    if (left > 0) return false;
    const ranking = salonRanking(state);
    state.outcome = ranking[0]!.length === 1 ? { winner: ranking[0]![0]! } : { tie: true };
    state.why = "ranking";
    state.step = "done";
    state.deadline = null;
    return true;
  }
  const [a, b] = state.guests as [GuestId, GuestId];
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

/** Every guest's place: more Favours first, then more Candle left counted in whole bid steps (the half-second), sharing places still level. */
function salonRanking(state: VigilState): Ranking {
  const resolution = ms(state.def.resolutionSeconds);
  const candle = Object.fromEntries(state.guests.map((g) => [g, Math.floor(state.candle[g]! / resolution)]));
  return rankingOf(state.guests, state.favours, [candle]);
}
