import { cipher } from "./cipher/cipher";
import { folly } from "./folly/folly";
import { lanterns } from "./lanterns/lanterns";
import { brim } from "./brim/brim";
import { maskedHand } from "./masked-hand/masked-hand";
import { pageant } from "./pageant/pageant";
import { murmur } from "./murmur/murmur";
import { quadrille } from "./quadrille/quadrille";
import { vigil } from "./vigil/vigil";
import { weave } from "./weave/weave";
import type { GuestId, MatchDef, Ranking, Rejection, Unmasking } from "../shared/types";

/**
 * What a match type is to the series: pure functions over the match's own state. A match ends in a Ranking:
 * places from the top, which a Duel series reads as a win or, for a shared first place, a tie it replays. A new match on an existing match type is data, and
 * needs no code change.
 */
export type MatchPresence = { absent: readonly GuestId[]; left: readonly GuestId[] };

export interface MatchType<Def extends MatchDef = MatchDef, State = unknown, Act = unknown> {
  /** The state of a match that starts at `at` between these guests, in seat order; every random draw comes from `seed`. */
  start(def: Def, guests: readonly GuestId[], seed: number, at: number, presence?: MatchPresence): { state: State; seed: number };
  /** A guest's action, final once accepted. */
  apply(state: State, action: Act, guest: GuestId, now: number): { ok: true; state: State } | { ok: false; reason: Rejection };
  /** The clock: runs every step whose deadline has passed, giving a guest who didn't act the step's worst result. */
  tick(state: State, now: number): State;
  nextDeadline(state: State): number | null;
  /** What `guest` may see: never the other guest's hidden data before its reveal. */
  viewFor(state: State, guest: GuestId): unknown;
  /** The match's final state as both guests and the Gallery see it when it ends; built from the finished state alone, and null while the match is running. */
  unmasking(state: State): Unmasking | null;
  /** A guest dropped or returned. The optional table snapshot includes other changes from the same update. */
  presence(state: State, guest: GuestId, here: boolean, now: number, table?: MatchPresence): State;
  /** A guest left for good; a match with no Leaving rule of its own returns the state unchanged. */
  leave(state: State, guest: GuestId, now: number): State;
  /** Optional hook for match types that must settle continuous state when paused at `now`. */
  pause?(state: State, now: number): State;
  /** Shifts clocks after `pausedForMs` ms of pause when the Host resumes at `now`. */
  resume?(state: State, now: number, pausedForMs: number): State;
  /** The Ranking; null while the match is running. */
  result(state: State): Ranking | null;
}

/** Shifts a match state's `deadline` (and optional `clockEnds`) forward by `pausedForMs` on resume. */
export function shiftResume<S extends { step: string; deadline: number | null; clockEnds?: number | null }>(
  state: S,
  _now: number,
  pausedForMs: number,
): S {
  if (state.step === "done" || pausedForMs <= 0) return state;
  const next: S = { ...state, deadline: state.deadline === null ? null : state.deadline + pausedForMs };
  if ("clockEnds" in state && state.clockEnds !== undefined) {
    next.clockEnds = state.clockEnds === null ? null : state.clockEnds + pausedForMs;
  }
  return next;
}

/** Every match type the game can play, by the `type` its matches name. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const MATCH_TYPES: Record<string, MatchType<any, any, any>> = {
  cipher,
  weave,
  vigil,
  quadrille,
  maskedHand,
  brim,
  lanterns,
  pageant,
  murmur,
  folly,
};
