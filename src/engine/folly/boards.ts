import type { FollyBlock, FollyBoard, FollyOp, FollySettings } from "../../shared/types";
import { drawInt } from "../random";

type BlockSpec = number | [FollyOp, number];

function makeBoard(stacks: readonly (readonly BlockSpec[])[]): FollyBoard {
  let index = 0;
  return stacks.map((stack) =>
    stack.map((spec): FollyBlock => {
      const id = `b${index++}`;
      if (typeof spec === "number") return { id, kind: "capstone", n: spec };
      return { id, kind: "brick", op: spec[0], n: spec[1] };
    }),
  );
}

/**
 * Bank of five starting boards for The Folly and The Follies.
 * Each has 4 stacks of 4 blocks (top block at index 0) using 4 Capstones and 4 each of `+n`, `−n`, `×n` (2..7).
 */
export const FOLLY_STARTING_BOARDS: FollyBoard[] = [
  // Prototype board: 4 ×3 +6 −2 · −5 7 ×2 +3 · +2 ×5 2 −4 · ×4 −3 +5 6
  makeBoard([
    [4, ["×", 3], ["+", 6], ["−", 2]],
    [["−", 5], 7, ["×", 2], ["+", 3]],
    [["+", 2], ["×", 5], 2, ["−", 4]],
    [["×", 4], ["−", 3], ["+", 5], 6],
  ]),
  makeBoard([
    [["+", 4], 5, ["−", 6], ["×", 3]],
    [["×", 6], ["+", 2], 3, ["−", 7]],
    [7, ["−", 2], ["×", 4], ["+", 5]],
    [["−", 3], ["×", 5], ["+", 7], 2],
  ]),
  makeBoard([
    [["−", 4], ["×", 7], 6, ["+", 2]],
    [3, ["+", 5], ["−", 2], ["×", 4]],
    [["×", 2], ["−", 6], ["+", 3], 5],
    [["+", 6], 4, ["×", 5], ["−", 3]],
  ]),
  makeBoard([
    [["×", 3], ["−", 7], 2, ["+", 4]],
    [["+", 7], ["×", 2], ["−", 5], 6],
    [5, ["−", 3], ["×", 6], ["+", 2]],
    [["−", 2], 7, ["+", 3], ["×", 4]],
  ]),
  makeBoard([
    [["−", 6], ["+", 3], ["×", 2], 4],
    [["×", 5], 2, ["−", 4], ["+", 7]],
    [["+", 4], ["−", 5], 3, ["×", 7]],
    [6, ["×", 3], ["+", 2], ["−", 7]],
  ]),
];

/** The Folly's settings: 5 starting boards, 3 Laurels to win, 8 Commissions with a Mason at most. */
export const FOLLY_SETTINGS: FollySettings = {
  boards: FOLLY_STARTING_BOARDS,
  walkLengths: [
    { fromCommission: 1, min: 2, max: 3 },
    { fromCommission: 3, min: 3, max: 4 },
    { fromCommission: 6, min: 4, max: 6 },
  ],
  minHeight: 3,
  minValue: 1,
  maxFallbackLength: 8,
  attemptsPerLength: 200,
  pledge: { min: 1, max: 9 },
  openSeconds: 90,
  undercutSeconds: 30,
  buildSeconds: 90,
  resultSeconds: 3,
  laurelsToWin: 3,
  maxBuiltCommissions: 8,
  maxSkippedInARow: 3,
};

/** The Follies' settings: The Folly's, with 5 Laurels to win and 10 Commissions with a Mason at most. */
export const FOLLIES_SETTINGS: FollySettings = {
  ...FOLLY_SETTINGS,
  laurelsToWin: 5,
  maxBuiltCommissions: 10,
};

/** Draws a starting board deterministically from `seed` and returns a fresh copy alongside the advanced seed. */
export function drawStartingBoard(boards: readonly FollyBoard[], seed: number): { board: FollyBoard; seed: number } {
  if (boards.length === 0) throw new Error("Folly starting board bank cannot be empty");
  const [index, nextSeed] = drawInt(seed, 0, boards.length - 1);
  const chosen = boards[index]!;
  return {
    board: chosen.map((stack) => stack.map((block) => ({ ...block }))),
    seed: nextSeed,
  };
}
