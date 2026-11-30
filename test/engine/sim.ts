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

const SECRETS: Record<string, string[]> = { g0: [..."18+63=9^2"], g1: [..."2×3^2=9×2"] };

/** Gets through the Prelude and think time, if the match is in them, with both guests skipping and readying at `now`. */
export function intoPlay(state: GameState, now: number): GameState {
  let s = state;
  while (s.phase === "match" && s.match?.intro) {
    const type = s.match.intro.step === "prelude" ? "skipPrelude" : "ready";
    s = must(must(s, { type, guest: "g0" }, now), { type, guest: "g1" }, now);
  }
  return s;
}

/**
 * Plays the running match to the end with scripted guests: both submit their secrets, then the winner
 * guesses the opponent's secret and the other guesses wrong. A tie is both guessing right. Returns the
 * state at `now`.
 */
export function playMatch(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  let s = must(intoPlay(state, now), { type: "submitSecret", guest: "g0", tiles: SECRETS.g0! }, now);
  s = must(s, { type: "submitSecret", guest: "g1", tiles: SECRETS.g1! }, now);
  const wrong = [..."123456789"];
  s = must(s, { type: "submitGuess", guest: "g0", tiles: result === "g1" ? wrong : SECRETS.g1! }, now);
  return must(s, { type: "submitGuess", guest: "g1", tiles: result === "g0" ? wrong : SECRETS.g0! }, now);
}
