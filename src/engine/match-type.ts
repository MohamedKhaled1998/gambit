import { cipher } from "./cipher/cipher";
import { quadrille } from "./quadrille/quadrille";
import { weave } from "./weave/weave";
import type { GuestId, MatchDef, MatchResult, Rejection, Unmasking } from "../shared/types";

/**
 * What a match type is to the series: pure functions over the match's own state. A match ends in a win
 * for one guest or a tie, which the series replays. A new match on an existing match type is data, and
 * needs no code change.
 */
export interface MatchType<Def extends MatchDef = MatchDef, State = unknown, Act = unknown> {
  /** The state of a match that starts at `at` between these two guests; every random draw comes from `seed`. */
  start(def: Def, guests: readonly [GuestId, GuestId], seed: number, at: number): { state: State; seed: number };
  /** A guest's action, final once accepted. */
  apply(state: State, action: Act, guest: GuestId, now: number): { ok: true; state: State } | { ok: false; reason: Rejection };
  /** The clock: runs every step whose deadline has passed, giving a guest who didn't act the step's worst result. */
  tick(state: State, now: number): State;
  nextDeadline(state: State): number | null;
  /** What `guest` may see: never the other guest's hidden data before its reveal. */
  viewFor(state: State, guest: GuestId): unknown;
  /** The match's final state as both guests and the Gallery see it when it ends; built from the finished state alone, and null while the match is running. */
  unmasking(state: State): Unmasking | null;
  /** Null while the match is running. */
  result(state: State): MatchResult | null;
}

/** Every match type the game can play, by the `type` its matches name. */
export const MATCH_TYPES: Record<string, MatchType<never, never, never>> = {
  cipher: cipher as unknown as MatchType<never, never, never>,
  weave: weave as unknown as MatchType<never, never, never>,
  quadrille: quadrille as unknown as MatchType<never, never, never>,
};
