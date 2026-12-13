import type { FollyBoard, FollyCommission, FollyMove, FollySettings, FollyStack, FollyWalkRange } from "../../shared/types";
import { drawInt } from "../random";
import { applyMove, isCommissionMet, towerValue } from "./board";
import { FOLLY_SETTINGS } from "./boards";

export type FollyCommissionSettings = Pick<
  FollySettings,
  "walkLengths" | "minHeight" | "minValue" | "maxFallbackLength" | "attemptsPerLength"
>;

export type MakeCommissionResult =
  | { ok: true; commission: FollyCommission; house: FollyMove[]; seed: number }
  | { ok: false; seed: number };

/** Returns the `[min, max]` walk-length range for 1-based `commissionNumber`. */
export function walkRangeFor(commissionNumber: number, walkLengths: readonly FollyWalkRange[]): { min: number; max: number } {
  if (walkLengths.length === 0) throw new Error("Folly walkLengths cannot be empty");
  let chosen = walkLengths[0]!;
  for (const entry of walkLengths) {
    if (entry.fromCommission <= commissionNumber && entry.fromCommission >= chosen.fromCommission) {
      chosen = entry;
    }
  }
  return { min: chosen.min, max: chosen.max };
}

/** Lists every legal move on `board`, excluding trivial lifts of a whole stack onto an empty Plinth. */
export function legalNonTrivialMoves(board: readonly FollyStack[]): FollyMove[] {
  const moves: FollyMove[] = [];
  for (let from = 0; from < board.length; from++) {
    const len = board[from]!.length;
    if (len === 0) continue;
    for (let count = 2; count <= len; count++) {
      moves.push({ type: "flip", plinth: from, count });
    }
    for (let to = 0; to < board.length; to++) {
      if (to === from) continue;
      const toEmpty = board[to]!.length === 0;
      for (let count = 1; count <= len; count++) {
        if (toEmpty && count === len) continue;
        moves.push({ type: "lift", from, to, count });
      }
    }
  }
  return moves;
}

function tryWalk(
  realBoard: readonly FollyStack[],
  length: number,
  seed: number,
  settings: FollyCommissionSettings,
): MakeCommissionResult {
  let current: FollyBoard = realBoard.map((stack) => [...stack]);
  const house: FollyMove[] = [];
  let nextSeed = seed;

  for (let step = 0; step < length; step++) {
    const moves = legalNonTrivialMoves(current);
    if (moves.length === 0) return { ok: false, seed: nextSeed };
    let moveIndex: number;
    [moveIndex, nextSeed] = drawInt(nextSeed, 0, moves.length - 1);
    const move = moves[moveIndex]!;
    const applied = applyMove(current, move);
    if (!applied.ok) return { ok: false, seed: nextSeed };
    current = applied.board;
    house.push(move);
  }

  const candidates: FollyCommission[] = [];
  for (const stack of current) {
    if (stack.length < settings.minHeight) continue;
    const value = towerValue(stack);
    if (value === null || value < settings.minValue) continue;
    const candidate: FollyCommission = { number: value, height: stack.length };
    if (!isCommissionMet(realBoard, candidate)) {
      candidates.push(candidate);
    }
  }

  if (candidates.length === 0) return { ok: false, seed: nextSeed };
  const [pickIndex, finalSeed] = drawInt(nextSeed, 0, candidates.length - 1);
  return { ok: true, commission: candidates[pickIndex]!, house, seed: finalSeed };
}

/**
 * Generates a Commission and its hidden house's way from `seed` on `board`.
 * Draws a walk length from the setting for `commissionNumber`, then on failure falls back
 * up to `attemptsPerLength` walks at each length from `lo` up to `maxFallbackLength`.
 */
export function makeCommission(
  board: readonly FollyStack[],
  commissionNumber: number,
  seed: number,
  settings: FollyCommissionSettings = FOLLY_SETTINGS,
): MakeCommissionResult {
  if (legalNonTrivialMoves(board).length === 0) return { ok: false, seed };

  const { min: lo, max: hi } = walkRangeFor(commissionNumber, settings.walkLengths);
  const [initialLength, afterLength] = drawInt(seed, lo, hi);
  let nextSeed = afterLength;

  const initial = tryWalk(board, initialLength, nextSeed, settings);
  if (initial.ok) return initial;
  nextSeed = initial.seed;

  for (let length = lo; length <= settings.maxFallbackLength; length++) {
    for (let attempt = 0; attempt < settings.attemptsPerLength; attempt++) {
      const attemptResult = tryWalk(board, length, nextSeed, settings);
      if (attemptResult.ok) return attemptResult;
      nextSeed = attemptResult.seed;
    }
  }

  return { ok: false, seed: nextSeed };
}
