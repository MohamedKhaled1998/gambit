import { describe, expect, it } from "vitest";
import { FOLLY_SETTINGS } from "../../src/engine/folly/boards";
import { applyMove, isCommissionMet, isStandardFollyBoard } from "../../src/engine/folly/board";
import { folly, type FollyState } from "../../src/engine/folly/folly";
import type { FollyDef, FollyMove } from "../../src/shared/types";

const T0 = 1_000_000;
const sec = (n: number) => n * 1000;

const TEST_FOLLY_DEF: FollyDef = {
  id: "the-folly",
  name: "The Folly",
  type: "folly",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "Pledge how few moves you need to build the Commission's tower.",
  rulesCard: {
    goal: "Reach 3 Laurels.",
    play: ["Pledge 1 to 9 moves."],
    win: ["More Laurels wins."],
    limits: ["8 Commissions with a Mason at most."],
  },
  explainer: {
    video: "folly",
    durationSeconds: 45,
    script: { en: "Folly explainer." },
    captions: { en: [{ startSeconds: 0, endSeconds: 45, text: "Folly." }] },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLY_SETTINGS,
};

describe("The Folly settings and Commission play", () => {
  it("carries the Folly settings as match data and starts Commission 1 in a 90 s opening window", () => {
    expect(FOLLY_SETTINGS.pledge).toEqual({ min: 1, max: 9 });
    expect(FOLLY_SETTINGS.openSeconds).toBe(90);
    expect(FOLLY_SETTINGS.undercutSeconds).toBe(30);
    expect(FOLLY_SETTINGS.buildSeconds).toBe(90);
    expect(FOLLY_SETTINGS.resultSeconds).toBe(3);
    expect(FOLLY_SETTINGS.laurelsToWin).toBe(3);
    expect(FOLLY_SETTINGS.maxBuiltCommissions).toBe(8);
    expect(FOLLY_SETTINGS.maxSkippedInARow).toBe(3);

    const { state } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    expect(folly.nextDeadline(state)).toBe(T0 + sec(90));
    expect(folly.result(state)).toBeNull();
    expect(folly.unmasking(state)).toBeNull();

    const v0 = folly.viewFor(state, "g0");
    const v1 = folly.viewFor(state, "g1");
    expect(v0).toEqual(v1);
    expect(v0.step).toBe("opening");
    expect(v0.commissionNumber).toBe(1);
    expect(v0.commission).not.toBeNull();
    expect(isStandardFollyBoard(v0.board)).toBe(true);
    expect(isCommissionMet(v0.board, v0.commission!)).toBe(false);
    expect(v0.laurels).toEqual({ g0: 0, g1: 0 });
    expect(v0.pledges).toEqual({});
    expect(v0.lowest).toBeNull();
    expect(v0.mason).toBeNull();
    expect(v0.builtCount).toBe(0);
    expect(v0.consecutiveSkips).toBe(0);
    expect(v0.deadline).toBe(T0 + sec(90));
  });

  it("rejects out-of-range, non-integer, duplicate, late, and non-strictly-lower Pledges, and runs a 30 s Undercut on the first Pledge", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);

    for (const bad of [0, 10, -2, 2.5, Number.NaN]) {
      expect(folly.apply(s0, { type: "pledge", moves: bad }, "g0", T0 + sec(5))).toEqual({
        ok: false,
        reason: "that Pledge is out of range",
      });
    }
    expect(folly.apply(s0, { type: "pledge", moves: 4 }, "stranger", T0 + sec(5))).toEqual({
      ok: false,
      reason: "no such step is running",
    });
    expect(folly.apply(s0, { type: "pledge", moves: 4 }, "g0", T0 + sec(90))).toEqual({
      ok: false,
      reason: "time is up",
    });

    const p1 = folly.apply(s0, { type: "pledge", moves: 5 }, "g0", T0 + sec(10));
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;

    const vUndercut = folly.viewFor(p1.state, "g1");
    expect(vUndercut.step).toBe("undercut");
    expect(vUndercut.deadline).toBe(T0 + sec(40));
    expect(vUndercut.pledges).toEqual({ g0: { moves: 5, undercut: false } });
    expect(vUndercut.lowest).toEqual({ guest: "g0", moves: 5, undercut: false });
    expect(vUndercut.mason).toBeNull();

    // Same guest cannot pledge again in this Commission.
    expect(folly.apply(p1.state, { type: "pledge", moves: 4 }, "g0", T0 + sec(12))).toEqual({
      ok: false,
      reason: "you have already submitted",
    });

    // Rival in Undercut must pledge strictly lower.
    for (const notLower of [5, 6, 9]) {
      expect(folly.apply(p1.state, { type: "pledge", moves: notLower }, "g1", T0 + sec(15))).toEqual({
        ok: false,
        reason: "an Undercut must be lower than the lowest Pledge",
      });
    }

    // Out-of-range in Undercut is still out of range.
    expect(folly.apply(p1.state, { type: "pledge", moves: 0 }, "g1", T0 + sec(15))).toEqual({
      ok: false,
      reason: "that Pledge is out of range",
    });

    // At exact Undercut deadline, pledge is rejected as time is up.
    expect(folly.apply(p1.state, { type: "pledge", moves: 3 }, "g1", T0 + sec(40))).toEqual({
      ok: false,
      reason: "time is up",
    });

    // Ticking 1 ms before Undercut deadline leaves it in Undercut; ticking at exact deadline enters build.
    const justBefore = folly.tick(p1.state, T0 + sec(40) - 1);
    expect(folly.viewFor(justBefore, "g0").step).toBe("undercut");
    const atDeadline = folly.tick(p1.state, T0 + sec(40));
    const vBuild = folly.viewFor(atDeadline, "g0");
    expect(vBuild.step).toBe("build");
    expect(vBuild.mason).toBe("g0");
    expect(vBuild.movesAllowed).toBe(5);
    expect(vBuild.deadline).toBe(T0 + sec(40) + sec(90));
  });

  it("ends the Undercut immediately when both guests pledge or when any Pledge is 1 (even as the first Pledge)", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);

    // Case A: both guests pledge (second guest undercuts).
    const a1 = folly.apply(s0, { type: "pledge", moves: 5 }, "g0", T0 + sec(10));
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const a2 = folly.apply(a1.state, { type: "pledge", moves: 3 }, "g1", T0 + sec(18));
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;

    const vA = folly.viewFor(a2.state, "g0");
    expect(vA.step).toBe("build");
    expect(vA.mason).toBe("g1");
    expect(vA.movesAllowed).toBe(3);
    expect(vA.pledges).toEqual({
      g0: { moves: 5, undercut: false },
      g1: { moves: 3, undercut: true },
    });
    expect(vA.deadline).toBe(T0 + sec(18) + sec(90));
    expect(folly.apply(a2.state, { type: "pledge", moves: 2 }, "g0", T0 + sec(20))).toEqual({
      ok: false,
      reason: "no such step is running",
    });

    // Case B: first Pledge in opening window is 1 -> skips Undercut and enters build at once.
    const b1 = folly.apply(s0, { type: "pledge", moves: 1 }, "g0", T0 + sec(7));
    expect(b1.ok).toBe(true);
    if (!b1.ok) return;

    const vB = folly.viewFor(b1.state, "g1");
    expect(vB.step).toBe("build");
    expect(vB.mason).toBe("g0");
    expect(vB.movesAllowed).toBe(1);
    expect(vB.pledges).toEqual({ g0: { moves: 1, undercut: false } });
    expect(vB.deadline).toBe(T0 + sec(7) + sec(90));
    expect(folly.apply(b1.state, { type: "pledge", moves: 1 }, "g1", T0 + sec(8))).toEqual({
      ok: false,
      reason: "no such step is running",
    });

    // Case C: Undercut Pledge of 1 ends Undercut immediately (also in multi-guest Salon).
    const salonDef: FollyDef = { ...TEST_FOLLY_DEF, kind: "salon", guestCounts: [3], laurelsToWin: 5, maxBuiltCommissions: 10 };
    const { state: sal0 } = folly.start(salonDef, ["g0", "g1", "g2"], 42, T0);
    const c1 = folly.apply(sal0, { type: "pledge", moves: 4 }, "g0", T0 + sec(5));
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    const c2 = folly.apply(c1.state, { type: "pledge", moves: 1 }, "g1", T0 + sec(9));
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    const vC = folly.viewFor(c2.state, "g2");
    expect(vC.step).toBe("build");
    expect(vC.mason).toBe("g1");
    expect(vC.movesAllowed).toBe(1);
    expect(vC.deadline).toBe(T0 + sec(9) + sec(90));

    // A second Pledge in Undercut does not reset the 30 s Undercut deadline.
    const c3 = folly.apply(sal0, { type: "pledge", moves: 7 }, "g0", T0 + sec(5));
    expect(c3.ok).toBe(true);
    if (!c3.ok) return;
    const c4 = folly.apply(c3.state, { type: "pledge", moves: 4 }, "g1", T0 + sec(20));
    expect(c4.ok).toBe(true);
    if (!c4.ok) return;
    expect(folly.viewFor(c4.state, "g2").step).toBe("undercut");
    expect(folly.viewFor(c4.state, "g2").deadline).toBe(T0 + sec(35));
  });

  it("skips a Commission with no Pledge at the 90 s opening deadline on the same board, and ends on 3 skips in a row", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    const v0 = folly.viewFor(s0, "g0");

    // 1 ms before opening deadline: still Commission 1.
    const before = folly.tick(s0, T0 + sec(90) - 1);
    expect(folly.viewFor(before, "g0").commissionNumber).toBe(1);
    expect(folly.viewFor(before, "g0").consecutiveSkips).toBe(0);

    // At exact 90 s deadline: Commission 1 skipped, Commission 2 opens on the same board.
    const s1 = folly.tick(s0, T0 + sec(90));
    const v1 = folly.viewFor(s1, "g0");
    expect(v1.step).toBe("opening");
    expect(v1.commissionNumber).toBe(2);
    expect(v1.consecutiveSkips).toBe(1);
    expect(v1.board).toEqual(v0.board);
    expect(v1.deadline).toBe(T0 + sec(180));
    expect(folly.result(s1)).toBeNull();

    // Skip Commission 2 at 180 s.
    const s2 = folly.tick(s1, T0 + sec(180));
    const v2 = folly.viewFor(s2, "g0");
    expect(v2.step).toBe("opening");
    expect(v2.commissionNumber).toBe(3);
    expect(v2.consecutiveSkips).toBe(2);
    expect(v2.board).toEqual(v0.board);
    expect(v2.deadline).toBe(T0 + sec(270));
    expect(folly.result(s2)).toBeNull();

    // Skip Commission 3 at 270 s -> 3 skips in a row ends the match.
    const s3 = folly.tick(s2, T0 + sec(270));
    const v3 = folly.viewFor(s3, "g0");
    expect(v3.step).toBe("done");
    expect(v3.consecutiveSkips).toBe(3);
    expect(v3.deadline).toBeNull();
    expect(folly.nextDeadline(s3)).toBeNull();
    expect(folly.result(s3)).toEqual([["g0", "g1"]]);

    const unmasked = folly.unmasking(s3);
    expect(unmasked).not.toBeNull();
    expect(unmasked!.commissions).toHaveLength(3);
    expect(unmasked!.commissions.every((c) => c.skipped && c.mason === null)).toBe(true);
    expect(unmasked!.winner).toBeNull();
  });

  it("lets only the Mason lift, flip, and call done during build up to their Pledge, awards ±1/±2 Laurels with no floor, shows result for 3 s, and carries the board over", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);

    // Build actions are rejected before build starts.
    expect(folly.apply(s0, { type: "lift", from: 0, to: 1, count: 1 }, "g0", T0 + sec(1))).toEqual({
      ok: false,
      reason: "no such step is running",
    });
    expect(folly.apply(s0, { type: "done" }, "g0", T0 + sec(1))).toEqual({
      ok: false,
      reason: "no such step is running",
    });

    // Commission 1: g0 pledges in opening window and g1 does not -> opening-window Mason (±1 Laurel).
    // Give g0 a Pledge matching house.length so g0 can replay the house's way to stand the tower.
    const house1 = (s0 as FollyState).house;
    const p1 = folly.apply(s0, { type: "pledge", moves: house1.length }, "g0", T0 + sec(5));
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;

    // Build actions still rejected during undercut.
    expect(folly.apply(p1.state, { type: "flip", plinth: 0, count: 2 }, "g0", T0 + sec(6))).toEqual({
      ok: false,
      reason: "no such step is running",
    });

    const buildStartAt = T0 + sec(5) + sec(30);
    let cur = folly.tick(p1.state, buildStartAt);
    expect(folly.viewFor(cur, "g0").step).toBe("build");
    expect(folly.viewFor(cur, "g0").mason).toBe("g0");

    // Non-Mason cannot build or tap done.
    expect(folly.apply(cur, { type: "lift", from: 0, to: 1, count: 1 }, "g1", buildStartAt + sec(1))).toEqual({
      ok: false,
      reason: "only the Mason can do that",
    });
    expect(folly.apply(cur, { type: "done" }, "g1", buildStartAt + sec(1))).toEqual({
      ok: false,
      reason: "only the Mason can do that",
    });

    // Invalid board move propagates board rejection and does not consume a move.
    expect(folly.apply(cur, { type: "lift", from: 0, to: 0, count: 1 }, "g0", buildStartAt + sec(1))).toEqual({
      ok: false,
      reason: "can't lift onto the same Plinth",
    });
    expect(folly.viewFor(cur, "g0").movesUsed).toBe(0);

    // Replay the house's way move by move.
    let t = buildStartAt + sec(2);
    for (const move of house1) {
      const action =
        move.type === "lift"
          ? { type: "lift" as const, from: move.from, to: move.to, count: move.count }
          : { type: "flip" as const, plinth: move.plinth, count: move.count };
      const res = folly.apply(cur, action, "g0", t);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      cur = res.state;
      t += sec(1);
    }

    const vAtCap = folly.viewFor(cur, "g1");
    expect(vAtCap.movesUsed).toBe(house1.length);
    expect(vAtCap.moves).toEqual(house1);
    expect(isCommissionMet(vAtCap.board, vAtCap.commission!)).toBe(true);

    // Move beyond Pledge is rejected.
    expect(folly.apply(cur, { type: "flip", plinth: 0, count: 2 }, "g0", t)).toEqual({
      ok: false,
      reason: "no moves left in your Pledge",
    });

    // Done at exact build deadline is rejected as time is up.
    expect(folly.apply(cur, { type: "done" }, "g0", buildStartAt + sec(90))).toEqual({
      ok: false,
      reason: "time is up",
    });

    // Done before deadline succeeds -> +1 Laurel, 3 s result window.
    const done1 = folly.apply(cur, { type: "done" }, "g0", t);
    expect(done1.ok).toBe(true);
    if (!done1.ok) return;
    const vRes1 = folly.viewFor(done1.state, "g1");
    expect(vRes1.step).toBe("result");
    expect(vRes1.deadline).toBe(t + sec(3));
    expect(vRes1.laurels).toEqual({ g0: 1, g1: 0 });
    expect(vRes1.stoodCount).toEqual({ g0: 1, g1: 0 });
    expect(vRes1.builtCount).toBe(1);
    expect(vRes1.lastResult).toEqual({
      mason: "g0",
      pledge: house1.length,
      undercut: false,
      moves: house1.length,
      stood: true,
      delta: 1,
    });

    // 1 ms before 3 s result deadline -> still in result.
    expect(folly.viewFor(folly.tick(done1.state, t + sec(3) - 1), "g0").step).toBe("result");

    // At exact 3 s result deadline -> Commission 2 opens on the board as left.
    const c2At = t + sec(3);
    const c2 = folly.tick(done1.state, c2At);
    const vC2 = folly.viewFor(c2, "g0");
    expect(vC2.step).toBe("opening");
    expect(vC2.commissionNumber).toBe(2);
    expect(vC2.board).toEqual(vRes1.board);
    expect(vC2.mason).toBeNull();
    expect(vC2.lastResult).toBeNull();

    // Commission 2: g0 pledges 4, g1 undercuts with 2, g1 makes 1 wrong move and taps done -> -2 Laurels (below 0!).
    const c2p1 = folly.apply(c2, { type: "pledge", moves: 4 }, "g0", c2At + sec(5));
    expect(c2p1.ok).toBe(true);
    if (!c2p1.ok) return;
    const c2p2 = folly.apply(c2p1.state, { type: "pledge", moves: 2 }, "g1", c2At + sec(8));
    expect(c2p2.ok).toBe(true);
    if (!c2p2.ok) return;
    expect(folly.viewFor(c2p2.state, "g1").step).toBe("build");
    expect(folly.viewFor(c2p2.state, "g1").mason).toBe("g1");

    // Pick a move that leaves the Commission unmet.
    const boardBeforeWrong = folly.viewFor(c2p2.state, "g1").board;
    const fromNonEmpty = boardBeforeWrong.findIndex((s) => s.length > 0);
    const toOther = (fromNonEmpty + 1) % 4;
    const wrongMove: FollyMove = { type: "lift", from: fromNonEmpty, to: toOther, count: 1 };
    const afterWrong = folly.apply(c2p2.state, wrongMove, "g1", c2At + sec(10));
    expect(afterWrong.ok).toBe(true);
    if (!afterWrong.ok) return;
    const expectedAfterWrong = applyMove(boardBeforeWrong, wrongMove);
    expect(expectedAfterWrong.ok).toBe(true);
    if (!expectedAfterWrong.ok) return;

    const done2 = folly.apply(afterWrong.state, { type: "done" }, "g1", c2At + sec(12));
    expect(done2.ok).toBe(true);
    if (!done2.ok) return;
    const vRes2 = folly.viewFor(done2.state, "g0");
    expect(vRes2.step).toBe("result");
    expect(vRes2.laurels).toEqual({ g0: 1, g1: -2 });
    expect(vRes2.stoodCount).toEqual({ g0: 1, g1: 0 });
    expect(vRes2.builtCount).toBe(2);
    expect(vRes2.lastResult).toEqual({
      mason: "g1",
      pledge: 2,
      undercut: true,
      moves: 1,
      stood: false,
      delta: -2,
    });

    // Commission 3 starts from the board as g1 left it!
    const c3 = folly.tick(done2.state, c2At + sec(15));
    expect(folly.viewFor(c3, "g0").step).toBe("opening");
    expect(folly.viewFor(c3, "g0").commissionNumber).toBe(3);
    expect(folly.viewFor(c3, "g0").board).toEqual(expectedAfterWrong.board);
  });

  it("supports undo and reset for the Mason, frees undone move slots, and rejects undo/reset at 0 moves", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    const house = (s0 as FollyState).house;

    // Outside build, undo/reset are rejected.
    expect(folly.apply(s0, { type: "undo" }, "g0", T0 + sec(1))).toEqual({ ok: false, reason: "no such step is running" });
    expect(folly.apply(s0, { type: "reset" }, "g0", T0 + sec(1))).toEqual({ ok: false, reason: "no such step is running" });

    // g0 pledges house.length, g1 doesn't pledge -> g0 builds at T0 + 35s.
    const p1 = folly.apply(s0, { type: "pledge", moves: house.length }, "g0", T0 + sec(5));
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    const buildAt = T0 + sec(35);
    let cur = folly.tick(p1.state, buildAt);
    const startBoard = folly.viewFor(cur, "g0").board;

    // At 0 moves, undo and reset are rejected; non-Mason gets "only the Mason can do that".
    expect(folly.apply(cur, { type: "undo" }, "g0", buildAt + sec(1))).toEqual({
      ok: false,
      reason: "no moves have been made",
    });
    expect(folly.apply(cur, { type: "reset" }, "g0", buildAt + sec(1))).toEqual({
      ok: false,
      reason: "no moves have been made",
    });
    expect(folly.apply(cur, { type: "undo" }, "g1", buildAt + sec(1))).toEqual({
      ok: false,
      reason: "only the Mason can do that",
    });
    expect(folly.apply(cur, { type: "reset" }, "g1", buildAt + sec(1))).toEqual({
      ok: false,
      reason: "only the Mason can do that",
    });

    // Make moves up to house.length (first a wrong lift + flip if needed, or fill up to Pledge cap).
    const firstFrom = startBoard.findIndex((s) => s.length >= 2);
    const firstFlip: FollyMove = { type: "flip", plinth: firstFrom, count: 2 };
    const r1 = folly.apply(cur, firstFlip, "g0", buildAt + sec(2));
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    cur = r1.state;
    const boardAfter1 = folly.viewFor(cur, "g0").board;

    // Fill remaining moves with lifts to reach the Pledge cap.
    let t = buildAt + sec(3);
    while (folly.viewFor(cur, "g0").movesUsed < house.length) {
      const b = folly.viewFor(cur, "g0").board;
      const from = b.findIndex((s) => s.length > 0);
      const to = (from + 1) % 4;
      const step = folly.apply(cur, { type: "lift", from, to, count: 1 }, "g0", t);
      expect(step.ok).toBe(true);
      if (!step.ok) return;
      cur = step.state;
      t += sec(1);
    }

    // At cap: extra move rejected.
    expect(folly.apply(cur, { type: "flip", plinth: firstFrom, count: 2 }, "g0", t)).toEqual({
      ok: false,
      reason: "no moves left in your Pledge",
    });

    // Undo one move -> standing moves drops by 1, freeing a slot.
    const undoneOne = folly.apply(cur, { type: "undo" }, "g0", t);
    expect(undoneOne.ok).toBe(true);
    if (!undoneOne.ok) return;
    expect(folly.viewFor(undoneOne.state, "g0").movesUsed).toBe(house.length - 1);
    if (house.length === 2) {
      expect(folly.viewFor(undoneOne.state, "g0").board).toEqual(boardAfter1);
    }

    // Can make a move again in that freed slot.
    const bAfterUndo = folly.viewFor(undoneOne.state, "g0").board;
    const fromAgain = bAfterUndo.findIndex((s) => s.length > 0);
    const replaced = folly.apply(undoneOne.state, { type: "lift", from: fromAgain, to: (fromAgain + 2) % 4, count: 1 }, "g0", t + sec(1));
    expect(replaced.ok).toBe(true);
    if (!replaced.ok) return;
    cur = replaced.state;

    // Undo/reset at exact deadline are rejected as time is up.
    expect(folly.apply(cur, { type: "undo" }, "g0", buildAt + sec(90))).toEqual({
      ok: false,
      reason: "time is up",
    });
    expect(folly.apply(cur, { type: "reset" }, "g0", buildAt + sec(90))).toEqual({
      ok: false,
      reason: "time is up",
    });

    // Reset restores the exact board as the build began and clears standing moves.
    const resetRes = folly.apply(cur, { type: "reset" }, "g0", t + sec(2));
    expect(resetRes.ok).toBe(true);
    if (!resetRes.ok) return;
    const vReset = folly.viewFor(resetRes.state, "g0");
    expect(vReset.board).toEqual(startBoard);
    expect(vReset.movesUsed).toBe(0);
    expect(vReset.moves).toEqual([]);

    // Undo/reset at 0 moves after reset are rejected again.
    expect(folly.apply(resetRes.state, { type: "undo" }, "g0", t + sec(3))).toEqual({
      ok: false,
      reason: "no moves have been made",
    });
    expect(folly.apply(resetRes.state, { type: "reset" }, "g0", t + sec(3))).toEqual({
      ok: false,
      reason: "no moves have been made",
    });

    // Replay the house's way after reset and tap done -> tower stands!
    cur = resetRes.state;
    let rt = t + sec(4);
    for (const move of house) {
      const action =
        move.type === "lift"
          ? { type: "lift" as const, from: move.from, to: move.to, count: move.count }
          : { type: "flip" as const, plinth: move.plinth, count: move.count };
      const step = folly.apply(cur, action, "g0", rt);
      expect(step.ok).toBe(true);
      if (!step.ok) return;
      cur = step.state;
      rt += sec(1);
    }
    const doneRes = folly.apply(cur, { type: "done" }, "g0", rt);
    expect(doneRes.ok).toBe(true);
    if (!doneRes.ok) return;
    expect(folly.viewFor(doneRes.state, "g0").lastResult?.stood).toBe(true);
    expect(folly.viewFor(doneRes.state, "g0").laurels).toEqual({ g0: 1, g1: 0 });
  });

  it("checks the build automatically at the 90 s build deadline whether standing or not, then shows the result for 3 s", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    const house1 = (s0 as FollyState).house;

    // Commission 1: g0 completes the tower using house1, never taps done.
    const p1 = folly.apply(s0, { type: "pledge", moves: house1.length }, "g0", T0 + sec(5));
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    const build1At = T0 + sec(35);
    let cur = folly.tick(p1.state, build1At);

    let t = build1At + sec(1);
    for (const move of house1) {
      const action =
        move.type === "lift"
          ? { type: "lift" as const, from: move.from, to: move.to, count: move.count }
          : { type: "flip" as const, plinth: move.plinth, count: move.count };
      const step = folly.apply(cur, action, "g0", t);
      expect(step.ok).toBe(true);
      if (!step.ok) return;
      cur = step.state;
      t += sec(1);
    }

    // 1 ms before build deadline: still building.
    expect(folly.viewFor(folly.tick(cur, build1At + sec(90) - 1), "g0").step).toBe("build");

    // At exact build deadline: tower stands -> +1 Laurel, result shown for 3 s.
    const atDeadline1 = folly.tick(cur, build1At + sec(90));
    const vRes1 = folly.viewFor(atDeadline1, "g0");
    expect(vRes1.step).toBe("result");
    expect(vRes1.deadline).toBe(build1At + sec(93));
    expect(vRes1.laurels).toEqual({ g0: 1, g1: 0 });
    expect(vRes1.lastResult?.stood).toBe(true);

    // Commission 2: g0 pledges 5, g1 undercuts with 3, g1 makes 0 moves and times out.
    const c2At = build1At + sec(93);
    const c2 = folly.tick(atDeadline1, c2At);
    const c2p1 = folly.apply(c2, { type: "pledge", moves: 5 }, "g0", c2At + sec(2));
    expect(c2p1.ok).toBe(true);
    if (!c2p1.ok) return;
    const c2p2 = folly.apply(c2p1.state, { type: "pledge", moves: 3 }, "g1", c2At + sec(4));
    expect(c2p2.ok).toBe(true);
    if (!c2p2.ok) return;
    const build2At = c2At + sec(4);
    expect(folly.viewFor(c2p2.state, "g1").step).toBe("build");

    // Tick across build2At + 90 s -> fails (-2 Laurels), shows result until +93 s.
    const atDeadline2 = folly.tick(c2p2.state, build2At + sec(90));
    const vRes2 = folly.viewFor(atDeadline2, "g1");
    expect(vRes2.step).toBe("result");
    expect(vRes2.deadline).toBe(build2At + sec(93));
    expect(vRes2.laurels).toEqual({ g0: 1, g1: -2 });
    expect(vRes2.lastResult).toEqual({
      mason: "g1",
      pledge: 3,
      undercut: true,
      moves: 0,
      stood: false,
      delta: -2,
    });

    // Ticking past both build and result deadlines in one call advances cleanly to Commission 3.
    const c3 = folly.tick(c2p2.state, build2At + sec(93));
    expect(folly.viewFor(c3, "g0").step).toBe("opening");
    expect(folly.viewFor(c3, "g0").commissionNumber).toBe(3);
  });

  it("resets consecutive skips when a build occurs and rejects play actions during result and done", () => {
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    // 2 skips in a row.
    const afterSkip2 = folly.tick(s0, T0 + sec(180));
    expect(folly.viewFor(afterSkip2, "g0").consecutiveSkips).toBe(2);

    // g0 pledges 2, Undercut expires, g0 taps done (fails: -1 Laurel) -> consecutiveSkips resets to 0.
    const p = folly.apply(afterSkip2, { type: "pledge", moves: 2 }, "g0", T0 + sec(185));
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const built = folly.tick(p.state, T0 + sec(215));
    expect(folly.viewFor(built, "g0").consecutiveSkips).toBe(0);

    const resState = folly.apply(built, { type: "done" }, "g0", T0 + sec(216));
    expect(resState.ok).toBe(true);
    if (!resState.ok) return;

    // During result, pledge and build actions are rejected.
    expect(folly.apply(resState.state, { type: "pledge", moves: 2 }, "g1", T0 + sec(217))).toEqual({
      ok: false,
      reason: "no such step is running",
    });
    expect(folly.apply(resState.state, { type: "done" }, "g0", T0 + sec(217))).toEqual({
      ok: false,
      reason: "no such step is running",
    });

    // Next Commission opens at +3 s, and 2 more skips leave consecutiveSkips at 2 (still running!).
    const c4 = folly.tick(resState.state, T0 + sec(219));
    expect(folly.viewFor(c4, "g0").commissionNumber).toBe(4);
    const afterTwoMoreSkips = folly.tick(c4, T0 + sec(219) + sec(180));
    expect(folly.viewFor(afterTwoMoreSkips, "g0").step).toBe("opening");
    expect(folly.viewFor(afterTwoMoreSkips, "g0").consecutiveSkips).toBe(2);
    expect(folly.result(afterTwoMoreSkips)).toBeNull();
  });

  it("ends the match after the 3 s result window once a guest reaches 3 Laurels", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    let now = T0;

    // Commission 1: g0 pledges in opening (+1 Laurel).
    const house1 = (state as FollyState).house;
    const p1 = folly.apply(state, { type: "pledge", moves: house1.length }, "g0", now + sec(2));
    if (!p1.ok) throw new Error(p1.reason);
    now += sec(2) + sec(30);
    state = folly.tick(p1.state, now);
    for (const move of house1) {
      now += sec(1);
      const r = folly.apply(state, move, "g0", now);
      if (!r.ok) throw new Error(r.reason);
      state = r.state;
    }
    now += sec(1);
    const d1 = folly.apply(state, { type: "done" }, "g0", now);
    if (!d1.ok) throw new Error(d1.reason);
    now += sec(3);
    state = folly.tick(d1.state, now);
    expect(folly.viewFor(state, "g0").laurels).toEqual({ g0: 1, g1: 0 });

    // Commission 2: g1 pledges 8, g0 undercuts with house2.length (+2 Laurels -> g0 reaches 3!).
    const house2 = (state as FollyState).house;
    const p2a = folly.apply(state, { type: "pledge", moves: 8 }, "g1", now + sec(1));
    if (!p2a.ok) throw new Error(p2a.reason);
    const p2b = folly.apply(p2a.state, { type: "pledge", moves: house2.length }, "g0", now + sec(2));
    if (!p2b.ok) throw new Error(p2b.reason);
    now += sec(2);
    state = p2b.state;
    for (const move of house2) {
      now += sec(1);
      const r = folly.apply(state, move, "g0", now);
      if (!r.ok) throw new Error(r.reason);
      state = r.state;
    }
    now += sec(1);
    const d2 = folly.apply(state, { type: "done" }, "g0", now);
    if (!d2.ok) throw new Error(d2.reason);
    state = d2.state;

    // Result shows for 3 s before match ends.
    expect(folly.viewFor(state, "g0").step).toBe("result");
    expect(folly.result(state)).toBeNull();
    expect(folly.unmasking(state)).toBeNull();
    const justBeforeEnd = folly.tick(state, now + sec(3) - 1);
    expect(folly.viewFor(justBeforeEnd, "g0").step).toBe("result");

    const ended = folly.tick(state, now + sec(3));
    expect(folly.viewFor(ended, "g0").step).toBe("done");
    expect(folly.viewFor(ended, "g0").mason).toBeNull();
    expect(folly.nextDeadline(ended)).toBeNull();
    expect(folly.result(ended)).toEqual([["g0"], ["g1"]]);

    // Done state rejects further actions.
    expect(folly.apply(ended, { type: "pledge", moves: 2 }, "g0", now + sec(4))).toEqual({
      ok: false,
      reason: "no such step is running",
    });

    const unmasked = folly.unmasking(ended);
    expect(unmasked).not.toBeNull();
    expect(unmasked!.winner).toBe("g0");
    expect(unmasked!.laurels).toEqual({ g0: 3, g1: 0 });
    expect(unmasked!.commissions).toHaveLength(2);
    expect(unmasked!.commissions[0]!.house).toEqual(house1);
    expect(unmasked!.commissions[1]!.house).toEqual(house2);
  });

  it("ends the match after 8 Commissions with a Mason (ignoring skips) and ties when Laurels are level", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, ["g0", "g1"], 42, T0);
    let now = T0;

    // Skip Commission 1 first to verify skips don't count toward the 8 built Commissions.
    now += sec(90);
    state = folly.tick(state, now);
    expect(folly.viewFor(state, "g0").commissionNumber).toBe(2);
    expect(folly.viewFor(state, "g0").builtCount).toBe(0);

    // Play 8 built Commissions where each Mason alternates failing (-1 each, 4 times each -> -4 vs -4 tie).
    for (let i = 0; i < 8; i++) {
      const mason = i % 2 === 0 ? "g0" : "g1";
      const pledged = folly.apply(state, { type: "pledge", moves: 2 }, mason, now + sec(1));
      if (!pledged.ok) throw new Error(pledged.reason);
      now += sec(1) + sec(30);
      state = folly.tick(pledged.state, now);
      const done = folly.apply(state, { type: "done" }, mason, now + sec(1));
      if (!done.ok) throw new Error(done.reason);
      now += sec(1) + sec(3);
      state = folly.tick(done.state, now);
      if (i < 7) {
        expect(folly.viewFor(state, "g0").step).toBe("opening");
        expect(folly.result(state)).toBeNull();
      }
    }

    expect(folly.viewFor(state, "g0").step).toBe("done");
    expect(folly.viewFor(state, "g0").builtCount).toBe(8);
    expect(folly.viewFor(state, "g0").laurels).toEqual({ g0: -4, g1: -4 });
    expect(folly.result(state)).toEqual([["g0", "g1"]]);
    expect(folly.unmasking(state)!.commissions).toHaveLength(9);
  });

  it("ends the match immediately when no Commission can be made", () => {
    const deadDef: FollyDef = {
      ...TEST_FOLLY_DEF,
      minValue: 1_000_000,
      attemptsPerLength: 5,
    };
    const { state } = folly.start(deadDef, ["g0", "g1"], 42, T0);
    expect(folly.viewFor(state, "g0").step).toBe("done");
    expect(folly.viewFor(state, "g0").commissionNumber).toBe(0);
    expect(folly.nextDeadline(state)).toBeNull();
    expect(folly.result(state)).toEqual([["g0", "g1"]]);
    expect(folly.unmasking(state)?.commissions).toEqual([]);
  });
});
