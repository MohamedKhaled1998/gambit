import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyFlip, applyLift, applyMove, isCommissionMet, isStandardFollyBoard, isValidTower, towerValue } from "../../src/engine/folly/board";
import type { FollyBlock, FollyBoard, FollyCommission, FollyMove, FollyOp, FollyStack } from "../../src/shared/types";

const cap = (n: number, id = `c${n}`): FollyBlock => ({ id, kind: "capstone", n });
const brick = (op: FollyOp, n: number, id = `${op}${n}`): FollyBlock => ({ id, kind: "brick", op, n });

describe("Folly towers", () => {
  it("treats an empty stack as invalid", () => {
    const stack: FollyStack = [];
    expect(isValidTower(stack)).toBe(false);
    expect(towerValue(stack)).toBeNull();
  });

  it("treats a lone Capstone as valid with its own number", () => {
    const stack: FollyStack = [cap(5)];
    expect(isValidTower(stack)).toBe(true);
    expect(towerValue(stack)).toBe(5);
  });

  it("rejects a stack topped by a Brick", () => {
    const stack: FollyStack = [brick("+", 3), cap(4)];
    expect(isValidTower(stack)).toBe(false);
    expect(towerValue(stack)).toBeNull();
  });

  it("rejects a stack with a Capstone anywhere below the top", () => {
    const stack: FollyStack = [cap(2), brick("+", 7), cap(3), brick("+", 2)];
    expect(isValidTower(stack)).toBe(false);
    expect(towerValue(stack)).toBeNull();
  });

  it("evaluates 2 +7 ×3 +2 top-down with × before + and − as 25", () => {
    const stack: FollyStack = [cap(2), brick("+", 7), brick("×", 3), brick("+", 2)];
    expect(isValidTower(stack)).toBe(true);
    expect(towerValue(stack)).toBe(25);
  });

  it("allows negative intermediate and final values in exact integer arithmetic", () => {
    expect(towerValue([cap(2), brick("−", 7), brick("+", 6)])).toBe(1);
    expect(towerValue([cap(2), brick("−", 7)])).toBe(-5);
    expect(towerValue([cap(3), brick("×", 4), brick("−", 2), brick("×", 5), brick("+", 1)])).toBe(3);
  });
});

describe("isCommissionMet", () => {
  it("matches when any Plinth holds a valid tower of the exact number and height", () => {
    const board: FollyBoard = [
      [],
      [brick("+", 5), cap(3)],
      [cap(2), brick("+", 7), brick("×", 3), brick("+", 2)],
      [cap(6)],
    ];
    const commission: FollyCommission = { number: 25, height: 4 };
    expect(isCommissionMet(board, commission)).toBe(true);
  });

  it("requires both the exact number and exact height on the same valid tower", () => {
    const board: FollyBoard = [
      [cap(2), brick("+", 7), brick("×", 3), brick("+", 2)], // 25, height 4
      [cap(5)], // 5, height 1
      [cap(4), brick("+", 3), cap(2)], // invalid: capstone below top
      [],
    ];
    expect(isCommissionMet(board, { number: 25, height: 3 })).toBe(false);
    expect(isCommissionMet(board, { number: 5, height: 4 })).toBe(false);
    expect(isCommissionMet(board, { number: 5, height: 1 })).toBe(true);
    expect(isCommissionMet(board, { number: 9, height: 3 })).toBe(false);
  });
});

describe("applyLift", () => {
  const sampleBoard = (): FollyBoard => [
    [cap(4, "b0"), brick("×", 3, "b1"), brick("+", 6, "b2")],
    [brick("−", 5, "b3"), cap(7, "b4")],
    [],
    [cap(6, "b5")],
  ];

  it("lifts the top block onto another stack without mutating the input board", () => {
    const board = sampleBoard();
    const before = structuredClone(board);
    const res = applyLift(board, 0, 1, 1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(board).toEqual(before);
    expect(res.board[0]!.map((b) => b.id)).toEqual(["b1", "b2"]);
    expect(res.board[1]!.map((b) => b.id)).toEqual(["b0", "b3", "b4"]);
  });

  it("lifts multiple blocks keeping their top-down order, including onto an empty Plinth", () => {
    const board = sampleBoard();
    const ontoStack = applyLift(board, 0, 3, 2);
    expect(ontoStack.ok).toBe(true);
    if (ontoStack.ok) {
      expect(ontoStack.board[0]!.map((b) => b.id)).toEqual(["b2"]);
      expect(ontoStack.board[3]!.map((b) => b.id)).toEqual(["b0", "b1", "b5"]);
    }

    const ontoEmpty = applyLift(board, 0, 2, 3);
    expect(ontoEmpty.ok).toBe(true);
    if (ontoEmpty.ok) {
      expect(ontoEmpty.board[0]).toEqual([]);
      expect(ontoEmpty.board[2]!.map((b) => b.id)).toEqual(["b0", "b1", "b2"]);
    }
  });

  it("rejects invalid Plinth indices, empty stacks, same-Plinth lifts, and bad counts", () => {
    const board = sampleBoard();
    expect(applyLift(board, -1, 1, 1)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyLift(board, 0, 4, 1)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyLift(board, 1.5, 0, 1)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyLift(board, Number.NaN, 0, 1)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyLift(board, 2, 0, 1)).toEqual({ ok: false, reason: "that Plinth is empty" });
    expect(applyLift(board, 0, 0, 1)).toEqual({ ok: false, reason: "can't lift onto the same Plinth" });
    expect(applyLift(board, 0, 1, 0)).toEqual({ ok: false, reason: "a lift takes at least 1 block" });
    expect(applyLift(board, 0, 1, -2)).toEqual({ ok: false, reason: "a lift takes at least 1 block" });
    expect(applyLift(board, 0, 1, 1.5)).toEqual({ ok: false, reason: "a lift takes at least 1 block" });
    expect(applyLift(board, 0, 1, 4)).toEqual({ ok: false, reason: "not enough blocks on that Plinth" });
  });
});

describe("applyFlip", () => {
  const sampleBoard = (): FollyBoard => [
    [cap(4, "b0"), brick("×", 3, "b1"), brick("+", 6, "b2"), brick("−", 2, "b3")],
    [cap(7, "b4")],
    [],
    [brick("+", 3, "b5"), cap(6, "b6")],
  ];

  it("reverses the top 2 or more blocks in place without mutating the input board", () => {
    const board = sampleBoard();
    const before = structuredClone(board);

    const top2 = applyFlip(board, 0, 2);
    expect(top2.ok).toBe(true);
    if (top2.ok) {
      expect(board).toEqual(before);
      expect(top2.board[0]!.map((b) => b.id)).toEqual(["b1", "b0", "b2", "b3"]);
    }

    const all4 = applyFlip(board, 0, 4);
    expect(all4.ok).toBe(true);
    if (all4.ok) {
      expect(all4.board[0]!.map((b) => b.id)).toEqual(["b3", "b2", "b1", "b0"]);
    }
  });

  it("rejects invalid Plinths, empty stacks, flips of fewer than 2, and counts above stack height", () => {
    const board = sampleBoard();
    expect(applyFlip(board, -1, 2)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyFlip(board, 4, 2)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyFlip(board, 1.5, 2)).toEqual({ ok: false, reason: "no such Plinth" });
    expect(applyFlip(board, 2, 2)).toEqual({ ok: false, reason: "that Plinth is empty" });
    expect(applyFlip(board, 0, 1)).toEqual({ ok: false, reason: "a flip takes at least 2 blocks" });
    expect(applyFlip(board, 1, 1)).toEqual({ ok: false, reason: "a flip takes at least 2 blocks" });
    expect(applyFlip(board, 0, 0)).toEqual({ ok: false, reason: "a flip takes at least 2 blocks" });
    expect(applyFlip(board, 0, 2.5)).toEqual({ ok: false, reason: "a flip takes at least 2 blocks" });
    expect(applyFlip(board, 1, 2)).toEqual({ ok: false, reason: "not enough blocks on that Plinth" });
    expect(applyFlip(board, 0, 5)).toEqual({ ok: false, reason: "not enough blocks on that Plinth" });
  });
});

describe("applyMove", () => {
  it("applies both lift and flip moves", () => {
    const board: FollyBoard = [
      [cap(4, "b0"), brick("×", 3, "b1")],
      [brick("+", 2, "b2")],
      [],
      [],
    ];
    const flipped = applyMove(board, { type: "flip", plinth: 0, count: 2 });
    expect(flipped.ok).toBe(true);
    if (!flipped.ok) return;
    const lifted = applyMove(flipped.board, { type: "lift", from: 0, to: 1, count: 1 });
    expect(lifted.ok).toBe(true);
    if (!lifted.ok) return;
    expect(lifted.board[0]!.map((b) => b.id)).toEqual(["b0"]);
    expect(lifted.board[1]!.map((b) => b.id)).toEqual(["b1", "b2"]);
  });
});

describe("standard board and block conservation", () => {
  const standardBoard = (): FollyBoard => [
    [cap(4, "b0"), brick("×", 3, "b1"), brick("+", 6, "b2"), brick("−", 2, "b3")],
    [brick("−", 5, "b4"), cap(7, "b5"), brick("×", 2, "b6"), brick("+", 3, "b7")],
    [brick("+", 2, "b8"), brick("×", 5, "b9"), cap(2, "b10"), brick("−", 4, "b11")],
    [brick("×", 4, "b12"), brick("−", 3, "b13"), brick("+", 5, "b14"), cap(6, "b15")],
  ];

  it("checks that a board holds 4 Plinths and 16 blocks (4 Capstones, 4 +, 4 −, 4 ×, n 2..7, distinct ids)", () => {
    const valid = standardBoard();
    expect(isStandardFollyBoard(valid)).toBe(true);

    // Wrong Plinth count
    expect(isStandardFollyBoard(valid.slice(0, 3))).toBe(false);
    // Missing a block
    expect(isStandardFollyBoard([valid[0]!.slice(1), valid[1]!, valid[2]!, valid[3]!])).toBe(false);
    // Duplicate id
    const dupId = structuredClone(valid);
    dupId[1]![0]!.id = "b0";
    expect(isStandardFollyBoard(dupId)).toBe(false);
    // Out-of-range n
    const badN = structuredClone(valid);
    badN[0]![0] = cap(8, "b0");
    expect(isStandardFollyBoard(badN)).toBe(false);
    // Wrong kind distribution (5 Capstones, 3 ×)
    const badDist = structuredClone(valid);
    badDist[0]![1] = cap(3, "b1");
    expect(isStandardFollyBoard(badDist)).toBe(false);
  });

  it("never creates, loses, or duplicates a block across arbitrary sequences of valid lifts and flips", () => {
    const initial = standardBoard();
    const initialBlocks = new Map(initial.flat().map((b) => [b.id, b]));
    const initialIds = [...initialBlocks.keys()].sort();

    const moveChoice = fc.record({
      kind: fc.constantFrom("lift" as const, "flip" as const),
      a: fc.integer({ min: 0, max: 3 }),
      b: fc.integer({ min: 1, max: 3 }),
      countSeed: fc.integer({ min: 0, max: 15 }),
    });

    fc.assert(
      fc.property(fc.array(moveChoice, { minLength: 1, maxLength: 60 }), (steps) => {
        let board = initial;
        for (const step of steps) {
          const nonEmpty = board
            .map((stack, i) => (stack.length > 0 ? i : -1))
            .filter((i) => i >= 0);
          const from = nonEmpty[step.a % nonEmpty.length]!;
          const stackLen = board[from]!.length;

          let move: FollyMove;
          if (step.kind === "flip" && stackLen >= 2) {
            const count = 2 + (step.countSeed % (stackLen - 1));
            move = { type: "flip", plinth: from, count };
          } else {
            const to = (from + step.b) % 4;
            const count = 1 + (step.countSeed % stackLen);
            move = { type: "lift", from, to, count };
          }

          const res = applyMove(board, move);
          expect(res.ok).toBe(true);
          if (!res.ok) return;
          board = res.board;

          const flat = board.flat();
          expect(board).toHaveLength(4);
          expect(flat).toHaveLength(16);
          expect(flat.map((blk) => blk.id).sort()).toEqual(initialIds);
          expect(isStandardFollyBoard(board)).toBe(true);
          for (const blk of flat) {
            expect(blk).toEqual(initialBlocks.get(blk.id));
          }
        }
      }),
    );
  });
});
