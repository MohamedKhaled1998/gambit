import { describe, expect, it } from "vitest";
import { checkPaths } from "../../src/engine/weave/paths";
import type { Thread, WeaveBoard } from "../../src/shared/types";

// 7 wide: square = row * 7 + column.
const sq = (r: number, c: number) => r * 7 + c;
const row = (r: number, from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => sq(r, from + Math.sign(to - from) * i));
const room: WeaveBoard = { id: "r", name: "Room", rows: Array(7).fill(".......") };
const withAnchors: WeaveBoard = { id: "h", name: "Hall", rows: [".......", ".......", ".......", ".......", ".......", ".......", "X.....X"] };
const th = (cell: number, colour: string): Thread => ({ cell, colour });

describe("checkPaths", () => {
  it("accepts a complete valid board: Threads, an Anchor pair and a lone Thread's placed partner", () => {
    const pieces = [th(sq(0, 0), "A"), th(sq(0, 5), "A"), th(sq(2, 0), "B")];
    const r = checkPaths(withAnchors, pieces, {
      A: row(0, 0, 5),
      B: [...row(2, 0, 5)],
      X: [sq(6, 0), sq(5, 0), sq(4, 0), sq(4, 1), sq(5, 1), sq(5, 2), sq(6, 2), sq(6, 3), sq(6, 4), sq(6, 5), sq(6, 6)],
    });
    expect(r).toEqual({ ok: true });
  });

  it("reports a pair with no path yet as not joined, per colour", () => {
    const r = checkPaths(room, [th(0, "A"), th(6, "A")], {});
    expect(r).toEqual({ ok: false, reasons: { A: "not joined yet" } });
  });

  it("rejects a crossing: two paths sharing a square", () => {
    const pieces = [th(sq(3, 0), "A"), th(sq(3, 6), "A"), th(sq(0, 3), "B"), th(sq(6, 3), "B")];
    const r = checkPaths(room, pieces, { A: row(3, 0, 6), B: [0, 1, 2, 3, 4, 5, 6].map((i) => sq(i, 3)) });
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(Object.keys(r.reasons).sort()).toEqual(["A", "B"]);
  });

  it("rejects a path through a Thread or an Anchor", () => {
    const thread = checkPaths(room, [th(sq(0, 0), "A"), th(sq(0, 6), "A"), th(sq(0, 3), "B"), th(sq(5, 5), "B")], { A: row(0, 0, 6) });
    expect(thread).toMatchObject({ ok: false, reasons: { A: "passes through a piece" } });
    const anchor = checkPaths(withAnchors, [th(sq(4, 0), "A"), th(sq(6, 3), "A")], { A: [sq(4, 0), sq(5, 0), sq(6, 0), sq(6, 1), sq(6, 2), sq(6, 3)] });
    expect(anchor).toMatchObject({ ok: false, reasons: { A: "passes through a piece" } });
  });

  it("rejects a path shorter than 6 squares, counting both ends", () => {
    const pieces = [th(sq(0, 0), "A"), th(sq(0, 4), "A")];
    expect(checkPaths(room, pieces, { A: row(0, 0, 4) })).toMatchObject({ ok: false, reasons: { A: "shorter than 6 squares" } });
    expect(checkPaths(room, [th(sq(0, 0), "A"), th(sq(0, 5), "A")], { A: row(0, 0, 5) })).toEqual({ ok: true });
  });

  it("rejects squares that aren't orthogonally adjacent, a repeat, and blocked or off-board squares", () => {
    const pieces = [th(sq(0, 0), "A"), th(sq(1, 6), "A")];
    expect(checkPaths(room, pieces, { A: [0, 1, 2, 3, 4, 5, 13] })).toMatchObject({ reasons: { A: "isn't a line of adjacent squares" } });
    expect(checkPaths(room, [th(0, "A"), th(1, "A")], { A: [0, 7, 8, 1, 2, 3, 2, 1] })).toMatchObject({ reasons: { A: "visits a square twice" } });
    const blocked: WeaveBoard = { id: "b", name: "B", rows: ["..#....", ".......", ".......", ".......", ".......", ".......", "......."] };
    expect(checkPaths(blocked, [th(0, "A"), th(6, "A")], { A: row(0, 0, 6) })).toMatchObject({ reasons: { A: "runs off the playable squares" } });
  });

  it("rejects a path that doesn't run from one of the pair to the other", () => {
    const pieces = [th(sq(0, 0), "A"), th(sq(0, 6), "A")];
    expect(checkPaths(room, pieces, { A: row(1, 0, 6) })).toMatchObject({ reasons: { A: "doesn't join the pair" } });
    expect(checkPaths(room, pieces, { A: row(0, 6, 0) })).toEqual({ ok: true });
  });

  it("joins a lone Thread to a partner placed on the path's last empty square", () => {
    const pieces = [th(sq(0, 0), "A")];
    expect(checkPaths(room, pieces, { A: row(0, 0, 5) })).toEqual({ ok: true });
    expect(checkPaths(room, pieces, { A: row(0, 5, 0) })).toEqual({ ok: true });
    expect(checkPaths(room, pieces, { A: row(0, 0, 3) })).toMatchObject({ reasons: { A: "shorter than 6 squares" } });
    // The partner can't sit on another piece.
    expect(checkPaths(room, [th(sq(0, 0), "A"), th(sq(0, 5), "B"), th(sq(5, 5), "B")], { A: row(0, 0, 5) })).toMatchObject({ reasons: { A: "passes through a piece" } });
  });

  it("has nothing to check for a colour with no Thread, and reports every unjoined pair", () => {
    const r = checkPaths(withAnchors, [th(0, "C")], {});
    expect(r).toEqual({ ok: false, reasons: { C: "not joined yet", X: "not joined yet" } });
  });
});
