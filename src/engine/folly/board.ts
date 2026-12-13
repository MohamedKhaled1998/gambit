import type { FollyBlock, FollyBoard, FollyCommission, FollyMove, FollyOp, FollyStack, Rejection } from "../../shared/types";

export type FollyBoardResult = { ok: true; board: FollyBoard } | { ok: false; reason: Rejection };

const isPlinth = (board: readonly FollyStack[], index: number): boolean =>
  Number.isInteger(index) && index >= 0 && index < board.length;

export const FOLLY_PLINTH_COUNT = 4;
export const FOLLY_BLOCK_COUNT = 16;
export const FOLLY_BLOCK_MIN = 2;
export const FOLLY_BLOCK_MAX = 7;
export const FOLLY_PER_KIND = 4;

/** True iff `board` has 4 Plinths and 16 uniquely-identified blocks (4 Capstones and four each of `+n`, `−n`, `×n`, n 2..7). */
export function isStandardFollyBoard(board: readonly FollyStack[]): boolean {
  if (board.length !== FOLLY_PLINTH_COUNT) return false;
  const ids = new Set<string>();
  const counts = { capstone: 0, "+": 0, "−": 0, "×": 0 };

  for (const stack of board) {
    for (const block of stack) {
      if (!block.id || ids.has(block.id)) return false;
      if (!Number.isInteger(block.n) || block.n < FOLLY_BLOCK_MIN || block.n > FOLLY_BLOCK_MAX) return false;
      ids.add(block.id);
      if (block.kind === "capstone") counts.capstone += 1;
      else counts[block.op] += 1;
    }
  }

  return (
    ids.size === FOLLY_BLOCK_COUNT &&
    counts.capstone === FOLLY_PER_KIND &&
    counts["+"] === FOLLY_PER_KIND &&
    counts["−"] === FOLLY_PER_KIND &&
    counts["×"] === FOLLY_PER_KIND
  );
}

/** True iff `stack` is non-empty, topped by a Capstone, and every block below is a Brick. */
export function isValidTower(stack: readonly FollyBlock[]): boolean {
  if (stack.length === 0) return false;
  if (stack[0]!.kind !== "capstone") return false;
  for (let i = 1; i < stack.length; i++) {
    if (stack[i]!.kind !== "brick") return false;
  }
  return true;
}

/**
 * Evaluates a valid tower top-down with `×` before `+` and `−`, left to right otherwise,
 * returning exact integer arithmetic, or `null` if `stack` is not a valid tower.
 */
export function towerValue(stack: readonly FollyBlock[]): number | null {
  if (!isValidTower(stack)) return null;
  const top = stack[0]!;
  if (top.kind !== "capstone") return null;

  const terms: number[] = [top.n];
  const signs: Exclude<FollyOp, "×">[] = [];
  for (let i = 1; i < stack.length; i++) {
    const block = stack[i]!;
    if (block.kind !== "brick") return null;
    if (block.op === "×") {
      terms[terms.length - 1] = terms[terms.length - 1]! * block.n;
    } else {
      signs.push(block.op);
      terms.push(block.n);
    }
  }

  let value = terms[0]!;
  for (let i = 0; i < signs.length; i++) {
    value = signs[i] === "+" ? value + terms[i + 1]! : value - terms[i + 1]!;
  }
  return value;
}

/** True iff any Plinth holds a valid tower whose value and height match `commission`. */
export function isCommissionMet(board: readonly FollyStack[], commission: FollyCommission): boolean {
  return board.some((stack) => stack.length === commission.height && towerValue(stack) === commission.number);
}

/** Lifts the top `count` blocks from `from` onto `to`, keeping their top-down order. */
export function applyLift(board: readonly FollyStack[], from: number, to: number, count: number): FollyBoardResult {
  if (!isPlinth(board, from) || !isPlinth(board, to)) return { ok: false, reason: "no such Plinth" };
  const source = board[from]!;
  if (source.length === 0) return { ok: false, reason: "that Plinth is empty" };
  if (from === to) return { ok: false, reason: "can't lift onto the same Plinth" };
  if (!Number.isInteger(count) || count < 1) return { ok: false, reason: "a lift takes at least 1 block" };
  if (count > source.length) return { ok: false, reason: "not enough blocks on that Plinth" };

  const lifted = source.slice(0, count);
  const remaining = source.slice(count);
  const next: FollyBoard = board.map((stack, i) => {
    if (i === from) return remaining;
    if (i === to) return [...lifted, ...stack];
    return [...stack];
  });
  return { ok: true, board: next };
}

/** Reverses the top `count` blocks on `plinth` in place. */
export function applyFlip(board: readonly FollyStack[], plinth: number, count: number): FollyBoardResult {
  if (!isPlinth(board, plinth)) return { ok: false, reason: "no such Plinth" };
  const stack = board[plinth]!;
  if (stack.length === 0) return { ok: false, reason: "that Plinth is empty" };
  if (!Number.isInteger(count) || count < 2) return { ok: false, reason: "a flip takes at least 2 blocks" };
  if (count > stack.length) return { ok: false, reason: "not enough blocks on that Plinth" };

  const flipped = stack.slice(0, count).reverse();
  const remaining = stack.slice(count);
  const next: FollyBoard = board.map((s, i) => (i === plinth ? [...flipped, ...remaining] : [...s]));
  return { ok: true, board: next };
}

/** Applies either a lift or a flip move to `board`. */
export function applyMove(board: readonly FollyStack[], move: FollyMove): FollyBoardResult {
  return move.type === "lift" ? applyLift(board, move.from, move.to, move.count) : applyFlip(board, move.plinth, move.count);
}
