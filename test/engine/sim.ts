import { apply, newGame } from "../../src/engine/game";
import type { Action, GameState } from "../../src/shared/types";

export function must(state: GameState, action: Action, now = 0): GameState {
  const r = apply(state, action, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

/** A Foyer with `n` guests joined (the game takes two; more are for rejecting). */
export function foyerWith(n: number, seed = 42): GameState {
  let s = newGame(seed);
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
}

/** A started game whose Host has ended it early: the end screen. */
export function endedGame(seed = 42, now = 0): GameState {
  return must(must(foyerWith(2, seed), { type: "start", guest: "g0" }, now), { type: "endGame", guest: "g0" }, now);
}
