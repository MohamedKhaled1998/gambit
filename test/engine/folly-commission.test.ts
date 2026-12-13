import { describe, expect, it } from "vitest";
import { applyMove, isCommissionMet, isStandardFollyBoard } from "../../src/engine/folly/board";
import { drawStartingBoard, FOLLIES_SETTINGS, FOLLY_SETTINGS, FOLLY_STARTING_BOARDS } from "../../src/engine/folly/boards";
import { legalNonTrivialMoves, makeCommission, walkRangeFor } from "../../src/engine/folly/commission";
import { drawInt } from "../../src/engine/random";
import type { FollyBlock, FollyBoard, FollyMove, FollyOp } from "../../src/shared/types";

const cap = (n: number, id: string): FollyBlock => ({ id, kind: "capstone", n });
const brick = (op: FollyOp, n: number, id: string): FollyBlock => ({ id, kind: "brick", op, n });

const boardSignature = (board: FollyBoard): string =>
  board
    .map((stack) => stack.map((b) => (b.kind === "capstone" ? `${b.n}` : `${b.op}${b.n}`)).join(" "))
    .join(" · ");

describe("Folly starting boards", () => {
  it("provides five distinct standard starting boards of 4 stacks of 4, including the prototype board", () => {
    expect(FOLLY_STARTING_BOARDS).toHaveLength(5);

    const signatures = new Set<string>();
    for (const board of FOLLY_STARTING_BOARDS) {
      expect(board).toHaveLength(4);
      for (const stack of board) {
        expect(stack).toHaveLength(4);
      }
      expect(isStandardFollyBoard(board)).toBe(true);
      signatures.add(boardSignature(board));
    }

    expect(signatures.size).toBe(5);
    expect(signatures.has("4 ×3 +6 −2 · −5 7 ×2 +3 · +2 ×5 2 −4 · ×4 −3 +5 6")).toBe(true);
  });

  it("draws a starting board deterministically from the seed without aliasing the bank", () => {
    const first = drawStartingBoard(FOLLY_STARTING_BOARDS, 42);
    const second = drawStartingBoard(FOLLY_STARTING_BOARDS, 42);
    expect(first.board).toEqual(second.board);
    expect(first.seed).toBe(second.seed);
    expect(isStandardFollyBoard(first.board)).toBe(true);

    // Mutating the drawn board never mutates the shared bank.
    first.board[0]!.pop();
    expect(isStandardFollyBoard(drawStartingBoard(FOLLY_STARTING_BOARDS, 42).board)).toBe(true);

    // Different seeds cover all 5 starting boards.
    const drawn = new Set<string>();
    for (let s = 0; s < 50; s++) {
      drawn.add(boardSignature(drawStartingBoard(FOLLY_STARTING_BOARDS, s).board));
    }
    expect(drawn.size).toBe(5);
  });

  it("defines match settings for both The Folly and The Follies", () => {
    expect(FOLLY_SETTINGS.boards).toBe(FOLLY_STARTING_BOARDS);
    expect(FOLLY_SETTINGS.minHeight).toBe(3);
    expect(FOLLY_SETTINGS.minValue).toBe(1);
    expect(FOLLY_SETTINGS.maxFallbackLength).toBe(8);
    expect(FOLLY_SETTINGS.attemptsPerLength).toBe(200);
    expect(FOLLY_SETTINGS.laurelsToWin).toBe(3);
    expect(FOLLY_SETTINGS.maxBuiltCommissions).toBe(8);
    expect(FOLLIES_SETTINGS.laurelsToWin).toBe(5);
    expect(FOLLIES_SETTINGS.maxBuiltCommissions).toBe(10);
  });
});

function replayHouse(startBoard: FollyBoard, house: readonly FollyMove[]): FollyBoard {
  let board = startBoard.map((stack) => stack.map((block) => ({ ...block })));
  for (const move of house) {
    if (move.type === "lift") {
      const fromStack = board[move.from]!;
      const toStack = board[move.to]!;
      expect(move.count === fromStack.length && toStack.length === 0).toBe(false);
    }
    const res = applyMove(board, move);
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error(res.reason);
    board = res.board;
  }
  return board;
}

describe("makeCommission", () => {
  it("selects walk length ranges by 1-based Commission number", () => {
    expect(walkRangeFor(1, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 2, max: 3 });
    expect(walkRangeFor(2, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 2, max: 3 });
    expect(walkRangeFor(3, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 3, max: 4 });
    expect(walkRangeFor(4, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 3, max: 4 });
    expect(walkRangeFor(5, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 3, max: 4 });
    expect(walkRangeFor(6, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 4, max: 6 });
    expect(walkRangeFor(10, FOLLY_SETTINGS.walkLengths)).toEqual({ min: 4, max: 6 });
  });

  it("deterministically generates a Commission and house's way from the seed that does not already stand and replays to a valid tower", () => {
    const board = FOLLY_STARTING_BOARDS[0]!;
    const a = makeCommission(board, 1, 12345, FOLLY_SETTINGS);
    const b = makeCommission(board, 1, 12345, FOLLY_SETTINGS);
    expect(a).toEqual(b);
    expect(a.ok).toBe(true);
    if (!a.ok) return;

    expect(a.commission.height).toBeGreaterThanOrEqual(3);
    expect(a.commission.number).toBeGreaterThanOrEqual(1);
    expect(isCommissionMet(board, a.commission)).toBe(false);

    const endBoard = replayHouse(board, a.house);
    expect(isCommissionMet(endBoard, a.commission)).toBe(true);
  });

  it("draws walk lengths across the setting's range for each ramp tier", () => {
    const board = FOLLY_STARTING_BOARDS[0]!;
    for (const [commissionNumber, expectedLengths] of [
      [1, [2, 3]],
      [3, [3, 4]],
      [6, [4, 5, 6]],
    ] as const) {
      const seenLengths = new Set<number>();
      for (let seed = 1; seed <= 40; seed++) {
        const res = makeCommission(board, commissionNumber, seed, FOLLY_SETTINGS);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        seenLengths.add(res.house.length);
      }
      for (const len of expectedLengths) {
        expect(seenLengths.has(len)).toBe(true);
      }
    }
  });

  it("never picks a tower that already stands on the real board", () => {
    // Prototype board already has valid tower 4 ×3 +6 −2 = 16, height 4 on Plinth 0.
    const board = FOLLY_STARTING_BOARDS[0]!;
    expect(isCommissionMet(board, { number: 16, height: 4 })).toBe(true);
    for (let seed = 0; seed < 100; seed++) {
      const res = makeCommission(board, 1, seed, FOLLY_SETTINGS);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      expect(res.commission).not.toEqual({ number: 16, height: 4 });
      expect(isCommissionMet(board, res.commission)).toBe(false);
    }
  });

  it("does not impose an artificial < 200 upper bound on Commission values", () => {
    // High-multiplication board where 7 ×7 ×7 ×7 = 2401 is easily formed.
    const highBoard: FollyBoard = [
      [cap(7, "b0"), brick("×", 7, "b1")],
      [brick("×", 7, "b2"), brick("×", 7, "b3")],
      [cap(6, "b4"), brick("×", 6, "b5")],
      [brick("×", 6, "b6"), brick("×", 5, "b7")],
    ];
    let sawOver200 = false;
    for (let seed = 0; seed < 50; seed++) {
      const res = makeCommission(highBoard, 1, seed, FOLLY_SETTINGS);
      if (res.ok && res.commission.number >= 200) {
        sawOver200 = true;
        expect(isCommissionMet(replayHouse(highBoard, res.house), res.commission)).toBe(true);
        break;
      }
    }
    expect(sawOver200).toBe(true);
  });

  it("escalates through fallback walk lengths up to maxFallbackLength when shorter walks fail", () => {
    // Every stack has Bricks in indices 0..2 and Capstone at index 3, so 1 move can never yield a height >= 5 valid tower.
    const board: FollyBoard = [
      [brick("−", 7, "b0"), brick("−", 6, "b1"), brick("+", 7, "b2"), cap(7, "b3")],
      [brick("−", 5, "b4"), brick("−", 4, "b5"), brick("+", 6, "b6"), cap(6, "b7")],
      [brick("−", 3, "b8"), brick("−", 2, "b9"), brick("+", 5, "b10"), cap(5, "b11")],
      [brick("×", 2, "b12"), brick("×", 3, "b13"), brick("+", 4, "b14"), cap(4, "b15")],
    ];
    const res = makeCommission(board, 1, 7, {
      walkLengths: [{ fromCommission: 1, min: 1, max: 1 }],
      minHeight: 5,
      minValue: 1,
      maxFallbackLength: 8,
      attemptsPerLength: 200,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.house.length).toBeGreaterThanOrEqual(2);
    expect(res.house.length).toBeLessThanOrEqual(8);
    expect(isCommissionMet(replayHouse(board, res.house), res.commission)).toBe(true);
  });

  it("returns ok: false when no qualifying Commission can be made", () => {
    // No legal moves at all.
    const singleBlock: FollyBoard = [[cap(4, "b0")], [], [], []];
    expect(makeCommission(singleBlock, 1, 1, FOLLY_SETTINGS).ok).toBe(false);

    // Fewer than minHeight (3) blocks in total.
    const twoBlocks: FollyBoard = [[cap(4, "b0")], [brick("+", 2, "b1")], [], []];
    expect(makeCommission(twoBlocks, 1, 1, FOLLY_SETTINGS).ok).toBe(false);

    // Standard board with impossible value threshold cleanly exhausts fallback without hanging.
    const impossible = makeCommission(FOLLY_STARTING_BOARDS[0]!, 1, 9, {
      ...FOLLY_SETTINGS,
      minValue: 1_000_000,
      attemptsPerLength: 10,
    });
    expect(impossible.ok).toBe(false);
  });
});

describe("CI starting-board Commission simulation", () => {
  it("always makes Commissions within the settings' walk lengths across all five starting boards and random Mason play", () => {
    const matchesPerBoard = 50;
    const commissionsPerMatch = 10;

    for (const [boardIndex, startingBoard] of FOLLY_STARTING_BOARDS.entries()) {
      for (let matchSeed = 0; matchSeed < matchesPerBoard; matchSeed++) {
        let board: FollyBoard = startingBoard.map((stack) => stack.map((block) => ({ ...block })));
        let seed = (boardIndex + 1) * 10_000 + matchSeed;

        for (let commissionNumber = 1; commissionNumber <= commissionsPerMatch; commissionNumber++) {
          const range = walkRangeFor(commissionNumber, FOLLY_SETTINGS.walkLengths);
          const made = makeCommission(board, commissionNumber, seed, FOLLY_SETTINGS);
          expect(made.ok, `board ${boardIndex}, seed ${matchSeed}, commission ${commissionNumber}`).toBe(true);
          if (!made.ok) continue;

          seed = made.seed;
          expect(made.house.length).toBeGreaterThanOrEqual(range.min);
          expect(made.house.length).toBeLessThanOrEqual(range.max);
          expect(made.commission.height).toBeGreaterThanOrEqual(FOLLY_SETTINGS.minHeight);
          expect(made.commission.number).toBeGreaterThanOrEqual(FOLLY_SETTINGS.minValue);
          expect(isCommissionMet(board, made.commission)).toBe(false);

          const solved = replayHouse(board, made.house);
          expect(isCommissionMet(solved, made.commission)).toBe(true);
          expect(isStandardFollyBoard(solved)).toBe(true);

          // Simulate a Mason playing 0..6 random legal moves (or building via house's way) before the next Commission.
          let masonSteps: number;
          [masonSteps, seed] = drawInt(seed, 0, 6);
          if (masonSteps === 6) {
            board = solved;
          } else {
            for (let m = 0; m < masonSteps; m++) {
              const moves = legalNonTrivialMoves(board);
              let moveIdx: number;
              [moveIdx, seed] = drawInt(seed, 0, moves.length - 1);
              const applied = applyMove(board, moves[moveIdx]!);
              expect(applied.ok).toBe(true);
              if (applied.ok) board = applied.board;
            }
          }
        }
      }
    }
  });
});
