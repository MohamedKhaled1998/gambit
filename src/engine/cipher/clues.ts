import type { Clue } from "../../shared/types";

/**
 * Each tile of a guess against the secret, by the Wordle rule for repeated tiles: greens first, then
 * yellows while unmatched copies of the tile remain in the secret, and the rest red.
 */
export function clues(guess: readonly string[], secret: readonly string[]): Clue[] {
  const result: Clue[] = guess.map(() => "red");
  const left = new Map<string, number>();
  guess.forEach((t, i) => {
    if (secret[i] === t) result[i] = "green";
  });
  secret.forEach((t, i) => {
    if (guess[i] !== t) left.set(t, (left.get(t) ?? 0) + 1);
  });
  guess.forEach((t, i) => {
    if (result[i] === "green") return;
    const n = left.get(t) ?? 0;
    if (n > 0) {
      result[i] = "yellow";
      left.set(t, n - 1);
    }
  });
  return result;
}
