import type { GuestId, LanternsDef, LanternsView, Ranking, Rejection } from "../../shared/types";
import { duelGuests } from "../ranking";
import { shiftResume, type MatchType } from "../match-type";
import { checkGarland, drawGarland, type GarlandReason } from "./garland";

/** What a Lanterns match holds. */
export interface LanternsState {
  def: LanternsDef;
  guests: [GuestId, GuestId];
  seed: number;
  /** Building the Garlands, then the Showings (played from a later ticket). */
  step: "building" | "showings";
  /** Private: each guest's Garland as they last set it, null for a Lantern not filled yet. */
  pending: Record<GuestId, (number | null)[]>;
  /** Private until the unmasking: each guest's sealed Garland, null until sealed or drawn. */
  garlands: Record<GuestId, number[] | null>;
  /** Who sealed a Garland of their own, in order. */
  sealed: GuestId[];
  deadline: number | null;
}

export type LanternsAction = { type: "setGarland"; fortunes: (number | null)[] } | { type: "sealGarland"; fortunes: number[] };

type LanternsType = MatchType<LanternsDef, LanternsState, LanternsAction>;
type Applied = ReturnType<LanternsType["apply"]>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;

/** The Rejection for each rule a Garland breaks. */
const GARLAND_REJECTION: Record<GarlandReason, Rejection> = {
  "wrong length": "that Garland has the wrong number of Lanterns",
  "out of range": "that Garland holds a Fortune out of range",
  "goes down": "that Garland goes down",
  "too many copies": "that Garland holds a Fortune too many times",
  "over the total": "that Garland adds up to too much",
};

export const lanterns: LanternsType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    const empty = () => def.glows.map(() => null);
    return {
      state: {
        def: structuredClone(def),
        guests: [...guests],
        seed,
        step: "building",
        pending: { [guests[0]]: empty(), [guests[1]]: empty() },
        garlands: { [guests[0]]: null, [guests[1]]: null },
        sealed: [],
        deadline: at + def.buildSeconds * 1000,
      },
      seed,
    };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return NO_SUCH_STEP;
    if (action.type === "setGarland" || action.type === "sealGarland") return build(state, action, guest, now);
    return NO_SUCH_STEP;
  },

  tick(state, now) {
    if (state.step !== "building" || state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    endBuilding(next);
    return next;
  },

  nextDeadline: (state) => state.deadline,

  viewFor(state, guest): LanternsView {
    const def = state.def;
    const seated = state.guests.includes(guest);
    const garland = seated ? (state.garlands[guest] ?? state.pending[guest]!) : null;
    return {
      type: "lanterns",
      step: state.step,
      glows: [...def.glows],
      fortunes: { ...def.fortunes },
      copies: def.copies,
      total: def.total,
      garland: garland ? [...garland] : null,
      sealed: seated && state.garlands[guest] !== null,
      ready: state.step === "building" ? state.sealed.length : state.guests.length,
      of: state.guests.length,
      deadline: state.deadline,
    };
  },

  // The Showings, the win, the unmasking and the full views come with later tickets.
  unmasking: () => null,
  presence: (state) => state,
  leave: (state) => state,
  resume: shiftResume,
  result: (): Ranking | null => null,
};

/** Setting a pending Garland (any Fortunes in range, unfinished or not) or sealing a valid one, final. */
function build(state: LanternsState, action: LanternsAction, guest: GuestId, now: number): Applied {
  if (state.step !== "building") return NO_SUCH_STEP;
  if (state.garlands[guest] !== null) return { ok: false, reason: "you have already submitted" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  const next = structuredClone(state);
  if (action.type === "setGarland") {
    const fortunes = action.fortunes;
    if (!Array.isArray(fortunes) || fortunes.length !== state.def.glows.length) return { ok: false, reason: GARLAND_REJECTION["wrong length"] };
    // A pending Garland may break the order, copy and total rules while it is built; only its shape is checked.
    const { min, max } = state.def.fortunes;
    if (!fortunes.every((f) => f === null || (Number.isInteger(f) && f >= min && f <= max))) return { ok: false, reason: GARLAND_REJECTION["out of range"] };
    next.pending[guest] = [...fortunes];
    return { ok: true, state: next };
  }
  const check = checkGarland(state.def, action.fortunes);
  if (!check.ok) return { ok: false, reason: GARLAND_REJECTION[check.code] };
  next.garlands[guest] = [...action.fortunes];
  next.sealed.push(guest);
  if (next.sealed.length === next.guests.length) endBuilding(next);
  return { ok: true, state: next };
}

/** The building step ends: a complete, valid pending Garland is sealed as it is, and anything else replaced by a random valid one from the seed. */
function endBuilding(state: LanternsState): void {
  for (const g of state.guests) {
    if (state.garlands[g] !== null) continue;
    const pending = state.pending[g]!;
    if (checkGarland(state.def, pending).ok) state.garlands[g] = pending as number[];
    else [state.garlands[g], state.seed] = drawGarland(state.def, state.seed);
  }
  state.step = "showings";
  state.deadline = null;
}
