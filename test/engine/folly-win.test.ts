import { describe, expect, it } from "vitest";
import { apply, nextDeadline, viewFor } from "../../src/engine/game";
import { applyMove, isCommissionMet } from "../../src/engine/folly/board";
import { FOLLY_SETTINGS } from "../../src/engine/folly/boards";
import { folly, type FollyState } from "../../src/engine/folly/folly";
import { MATCH_TYPES } from "../../src/engine/match-type";
import {
  isClientAction,
  type FollyAction,
  type FollyBoard,
  type FollyDef,
  type FollyMove,
  type FollyUnmasking,
  type FollyView,
  type GameState,
  type GuestView,
} from "../../src/shared/types";
import { foyerWith, must } from "./sim";

const G: [string, string] = ["g0", "g1"];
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

function act(state: FollyState, action: FollyAction, guest: string, now: number): FollyState {
  const res = folly.apply(state, action, guest, now);
  if (!res.ok) throw new Error(`rejected: ${res.reason}`);
  return res.state;
}

function replayMoves(board: FollyBoard, moves: readonly FollyMove[]): FollyBoard {
  let cur = board;
  for (const move of moves) {
    const res = applyMove(cur, move);
    if (!res.ok) throw new Error(`house move failed: ${res.reason}`);
    cur = res.board;
  }
  return cur;
}

function playHouseCommission(
  state: FollyState,
  mason: string,
  other: string | null,
  now: number,
  options: { undercut?: boolean } = {},
): { state: FollyState; now: number } {
  const house = state.house;
  let cur = state;
  let t = now;

  if (options.undercut && other) {
    const openerPledge = Math.min(9, house.length + 1);
    cur = act(cur, { type: "pledge", moves: openerPledge }, other, t + sec(1));
    cur = act(cur, { type: "pledge", moves: house.length }, mason, t + sec(2));
    t += sec(2);
  } else {
    cur = act(cur, { type: "pledge", moves: house.length }, mason, t + sec(1));
    t += sec(1) + sec(30);
    cur = folly.tick(cur, t);
  }

  for (const move of house) {
    t += sec(1);
    cur = act(cur, move, mason, t);
  }
  t += sec(1);
  cur = act(cur, { type: "done" }, mason, t);
  t += sec(3);
  cur = folly.tick(cur, t);
  return { state: cur, now: t };
}

function failCommission(
  state: FollyState,
  mason: string,
  other: string | null,
  now: number,
  options: { undercut?: boolean } = {},
): { state: FollyState; now: number } {
  let cur = state;
  let t = now;
  if (options.undercut && other) {
    cur = act(cur, { type: "pledge", moves: 5 }, other, t + sec(1));
    cur = act(cur, { type: "pledge", moves: 2 }, mason, t + sec(2));
    t += sec(2);
  } else {
    cur = act(cur, { type: "pledge", moves: 2 }, mason, t + sec(1));
    t += sec(1) + sec(30);
    cur = folly.tick(cur, t);
  }
  t += sec(1);
  cur = act(cur, { type: "done" }, mason, t);
  t += sec(3);
  cur = folly.tick(cur, t);
  return { state: cur, now: t };
}

describe("The Folly endings and Duel tie", () => {
  it("ends when a guest reaches 3 Laurels and ranks the winner first", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, G, 7, T0);
    let now = T0;

    ({ state, now } = playHouseCommission(state, "g0", "g1", now)); // g0: +1
    expect(folly.result(state)).toBeNull();
    ({ state, now } = playHouseCommission(state, "g0", "g1", now, { undercut: true })); // g0: +3

    expect(folly.viewFor(state, "g0").step).toBe("done");
    expect(folly.nextDeadline(state)).toBeNull();
    expect(folly.result(state)).toEqual([["g0"], ["g1"]]);
    expect(folly.unmasking(state)?.winner).toBe("g0");
  });

  it("ends after the 8th Commission with a Mason and gives more Laurels the win", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, G, 11, T0);
    let now = T0;

    // 7 failing Commissions and 1 winning Commission -> g0 finishes with 1 vs 0 (below 3 Laurels).
    ({ state, now } = playHouseCommission(state, "g0", "g1", now)); // g0: 1
    for (let i = 0; i < 3; i++) {
      ({ state, now } = failCommission(state, "g1", null, now));
      ({ state, now } = playHouseCommission(state, "g1", null, now));
    }
    ({ state, now } = failCommission(state, "g1", null, now)); // 8th built Commission: g1 ends at -1, g0 at 1

    expect(folly.viewFor(state, "g0").step).toBe("done");
    expect(folly.viewFor(state, "g0").builtCount).toBe(8);
    expect(folly.viewFor(state, "g0").laurels).toEqual({ g0: 1, g1: -1 });
    expect(folly.result(state)).toEqual([["g0"], ["g1"]]);
  });

  it("never tie-breaks a Duel on towers that stood: equal Laurels is always a tie [[g0, g1]]", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, G, 19, T0);
    let now = T0;

    // g0: +1, +1, -2 = 0 Laurels, 2 towers stood.
    // g1: +2 (undercut), -1, -1 = 0 Laurels, 1 tower stood.
    // Remaining 2 builds: both fail -1 -> -1 vs -1 (still equal Laurels, 2 stood vs 1 stood!).
    ({ state, now } = playHouseCommission(state, "g0", null, now));
    ({ state, now } = playHouseCommission(state, "g0", null, now));
    ({ state, now } = failCommission(state, "g0", "g1", now, { undercut: true }));
    ({ state, now } = playHouseCommission(state, "g1", "g0", now, { undercut: true }));
    ({ state, now } = failCommission(state, "g1", null, now));
    ({ state, now } = failCommission(state, "g1", null, now));
    ({ state, now } = failCommission(state, "g0", null, now));
    ({ state, now } = failCommission(state, "g1", null, now));

    const v = folly.viewFor(state, "g0");
    expect(v.step).toBe("done");
    expect(v.builtCount).toBe(8);
    expect(v.laurels).toEqual({ g0: -1, g1: -1 });
    expect(v.stoodCount).toEqual({ g0: 2, g1: 1 });
    expect(folly.result(state)).toEqual([["g0", "g1"]]);
    expect(folly.unmasking(state)?.winner).toBeNull();
  });

  it("ends after 3 skipped Commissions in a row and when no Commission can be made", () => {
    // 3 skips in a row.
    let { state: skipped } = folly.start(TEST_FOLLY_DEF, G, 23, T0);
    skipped = folly.tick(skipped, T0 + sec(90));
    skipped = folly.tick(skipped, T0 + sec(180));
    expect(folly.result(skipped)).toBeNull();
    skipped = folly.tick(skipped, T0 + sec(270));
    expect(folly.viewFor(skipped, "g0").step).toBe("done");
    expect(folly.viewFor(skipped, "g0").consecutiveSkips).toBe(3);
    expect(folly.result(skipped)).toEqual([["g0", "g1"]]);
    expect(folly.unmasking(skipped)?.commissions).toHaveLength(3);

    // Unmakable Commission on start.
    const deadDef: FollyDef = { ...TEST_FOLLY_DEF, minValue: 1_000_000, attemptsPerLength: 2 };
    const { state: deadAtStart } = folly.start(deadDef, G, 23, T0);
    expect(folly.viewFor(deadAtStart, "g0").step).toBe("done");
    expect(folly.result(deadAtStart)).toEqual([["g0", "g1"]]);
    expect(folly.unmasking(deadAtStart)?.commissions).toEqual([]);

    // Unmakable Commission after Commission 1 was built -> keeps Commission 1's score and history.
    let { state: mid } = folly.start(TEST_FOLLY_DEF, G, 23, T0);
    const house1 = mid.house;
    mid = act(mid, { type: "pledge", moves: house1.length }, "g0", T0 + sec(1));
    let t = T0 + sec(31);
    mid = folly.tick(mid, t);
    for (const m of house1) {
      t += sec(1);
      mid = act(mid, m, "g0", t);
    }
    t += sec(1);
    mid = act(mid, { type: "done" }, "g0", t);
    mid = { ...mid, def: deadDef };
    mid = folly.tick(mid, t + sec(3));
    expect(folly.viewFor(mid, "g0").step).toBe("done");
    expect(folly.result(mid)).toEqual([["g0"], ["g1"]]);
    expect(folly.unmasking(mid)?.commissions).toHaveLength(1);
  });

  it("replays a tied Duel match in game.ts on a fresh starting board without counting the tie", () => {
    let game = must(must(foyerWith(2, 13), { type: "start", guest: "g0" }, 0), { type: "skipIntro", guest: "g0" }, 0);
    game = must(game, { type: "join", guest: "w0", name: "Watcher", role: "watch" }, 1);

    // Determine what board `game.seed` will draw on replay, then pick an initial seed with a different starting board.
    let probe: GameState = { ...game, match: { def: TEST_FOLLY_DEF, state: folly.start(TEST_FOLLY_DEF, G, 1, T0).state, intro: null }, deadline: T0 + sec(90) };
    probe = must(probe, { type: "tick" }, T0 + sec(270));
    probe = must(probe, { type: "ready", guest: "g0" }, T0 + sec(275));
    probe = must(probe, { type: "ready", guest: "g1" }, T0 + sec(276));
    const replayedBoard = ((viewFor(probe, "g0") as Extract<GuestView, { phase: "match" }>).match.view as FollyView).board;

    let initialSeed = 1;
    for (let s = 1; s <= 20; s++) {
      const b = folly.start(TEST_FOLLY_DEF, G, s, T0).state.board;
      if (JSON.stringify(b) !== JSON.stringify(replayedBoard)) {
        initialSeed = s;
        break;
      }
    }

    const tiedStart = folly.start(TEST_FOLLY_DEF, G, initialSeed, T0).state;
    const initialBoard = folly.viewFor(tiedStart, "g0").board;
    game = { ...game, match: { def: TEST_FOLLY_DEF, state: tiedStart, intro: null }, deadline: folly.nextDeadline(tiedStart) };

    // Play 3 skips via game ticks -> tie -> game enters replay think time without counting the tie.
    game = must(game, { type: "tick" }, T0 + sec(270));
    expect(game.phase).toBe("match");
    expect(game.match?.intro).toMatchObject({ step: "think", later: true });
    expect(nextDeadline(game)).toBe(T0 + sec(270) + sec(TEST_FOLLY_DEF.thinkSeconds.later));
    expect(game.series?.wins).toEqual({ g0: 0, g1: 0 });
    expect(game.series?.results).toEqual([]);

    for (const viewer of ["g0", "g1", "w0"]) {
      const v = viewFor(game, viewer) as Extract<GuestView, { phase: "match" }>;
      expect(v.match.tied).toMatchObject({
        matchId: TEST_FOLLY_DEF.id,
        result: { tie: true },
        ranking: [["g0", "g1"]],
      });
      expect(v.match.tied?.folly?.commissions).toHaveLength(3);
    }

    // Both guests ready up -> replay begins on a newly drawn starting board.
    game = must(game, { type: "ready", guest: "g0" }, T0 + sec(275));
    game = must(game, { type: "ready", guest: "g1" }, T0 + sec(276));
    expect(game.match?.intro).toBeNull();
    const replayedView = (viewFor(game, "g0") as Extract<GuestView, { phase: "match" }>).match.view as FollyView;
    expect(replayedView.step).toBe("opening");
    expect(replayedView.commissionNumber).toBe(1);
    expect(replayedView.board).not.toEqual(initialBoard);
  });
});

describe("Absent guests, presence, and leaving in Duel The Folly", () => {
  it("gives an absent guest no Pledge and runs an absent Mason's build to its full 90 s deadline with no Grace", () => {
    // g0 pledges 3 in opening window; g1 is absent and makes no Pledge -> full 30 s Undercut -> g0 builds.
    const { state: s0 } = folly.start(TEST_FOLLY_DEF, G, 31, T0, { absent: ["g1"], left: [] });
    const afterPledge = act(s0, { type: "pledge", moves: 3 }, "g0", T0 + sec(4));
    expect(folly.viewFor(afterPledge, "g0").step).toBe("undercut");
    expect(folly.nextDeadline(afterPledge)).toBe(T0 + sec(34));

    // Suppose g0 drops before or during the build: presence is a strict no-op in Duel, no 5 s Grace.
    const buildStart = T0 + sec(34);
    const buildState = folly.tick(afterPledge, buildStart);
    expect(folly.viewFor(buildState, "g0").step).toBe("build");
    expect(folly.viewFor(buildState, "g0").mason).toBe("g0");
    expect(folly.nextDeadline(buildState)).toBe(buildStart + sec(90));

    const afterPresence = folly.presence(buildState, "g0", false, buildStart + sec(1), { absent: ["g0", "g1"], left: [] });
    expect(afterPresence).toBe(buildState);
    expect(folly.nextDeadline(afterPresence)).toBe(buildStart + sec(90));

    // At 5 s (when a Salon Grace would expire) and 1 ms before 90 s, build is still running!
    expect(folly.viewFor(folly.tick(afterPresence, buildStart + sec(6)), "g1").step).toBe("build");
    expect(folly.viewFor(folly.tick(afterPresence, buildStart + sec(90) - 1), "g1").step).toBe("build");

    // At exact 90 s deadline, build is checked as it stands -> fails for -1 Laurel.
    const checked = folly.tick(afterPresence, buildStart + sec(90));
    const vChecked = folly.viewFor(checked, "g0");
    expect(vChecked.step).toBe("result");
    expect(vChecked.lastResult).toEqual({
      mason: "g0",
      pledge: 3,
      undercut: false,
      moves: 0,
      stood: false,
      delta: -1,
    });
    expect(vChecked.laurels).toEqual({ g0: -1, g1: 0 });
  });

  it("keeps presence and leave as strict no-ops in a Duel", () => {
    const { state } = folly.start(TEST_FOLLY_DEF, G, 42, T0);
    expect(folly.presence(state, "g0", false, T0 + 100)).toBe(state);
    expect(folly.presence(state, "g0", false, T0 + 100, { absent: ["g0"], left: ["g1"] })).toBe(state);
    expect(folly.presence(state, "g0", true, T0 + 200)).toBe(state);
    expect(folly.leave(state, "g1", T0 + 300)).toBe(state);
  });
});

describe("The Folly views, live updates, unmasking, and game registration", () => {
  it("shows guests and onlookers every public field, live moves and undos, and never the house's way", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, G, 42, T0);
    const house1 = state.house;

    // Skip Commission 1 to make consecutiveSkips = 1 visible.
    state = folly.tick(state, T0 + sec(90));
    const house2 = state.house;

    // g0 pledges 6, g1 undercuts with 4.
    state = act(state, { type: "pledge", moves: 6 }, "g0", T0 + sec(95));
    state = act(state, { type: "pledge", moves: 4 }, "g1", T0 + sec(98));

    const vBuildStart = folly.viewFor(state, "onlooker");
    expect(vBuildStart).toEqual(folly.viewFor(state, "g0"));
    expect(vBuildStart).toEqual(folly.viewFor(state, "g1"));
    expect(vBuildStart.step).toBe("build");
    expect(vBuildStart.commissionNumber).toBe(2);
    expect(vBuildStart.commission).toEqual(state.commission);
    expect(vBuildStart.pledges).toEqual({
      g0: { moves: 6, undercut: false },
      g1: { moves: 4, undercut: true },
    });
    expect(vBuildStart.lowest).toEqual({ guest: "g1", moves: 4, undercut: true });
    expect(vBuildStart.mason).toBe("g1");
    expect(vBuildStart.moves).toEqual([]);
    expect(vBuildStart.movesUsed).toBe(0);
    expect(vBuildStart.movesAllowed).toBe(4);
    expect(vBuildStart.laurels).toEqual({ g0: 0, g1: 0 });
    expect(vBuildStart.builtCount).toBe(0);
    expect(vBuildStart.consecutiveSkips).toBe(0);
    expect(vBuildStart.deadline).toBe(T0 + sec(98) + sec(90));

    // Mason lifts, then flips, then undoes -> rival and onlooker see every move and undo live.
    const b0 = vBuildStart.board;
    const plinthWith2 = b0.findIndex((s) => s.length >= 2);
    const liftMove: FollyMove = { type: "lift", from: plinthWith2, to: (plinthWith2 + 1) % 4, count: 1 };
    state = act(state, liftMove, "g1", T0 + sec(100));

    const vAfterLift = folly.viewFor(state, "onlooker");
    expect(vAfterLift.moves).toEqual([liftMove]);
    expect(vAfterLift.movesUsed).toBe(1);
    expect(vAfterLift.board).not.toEqual(b0);
    expect(folly.viewFor(state, "g0")).toEqual(vAfterLift);

    const flipPlinth = vAfterLift.board.findIndex((s) => s.length >= 2);
    const flipMove: FollyMove = { type: "flip", plinth: flipPlinth, count: 2 };
    state = act(state, flipMove, "g1", T0 + sec(101));
    expect(folly.viewFor(state, "onlooker").moves).toEqual([liftMove, flipMove]);
    expect(folly.viewFor(state, "onlooker").movesUsed).toBe(2);

    state = act(state, { type: "undo" }, "g1", T0 + sec(102));
    const vAfterUndo = folly.viewFor(state, "onlooker");
    expect(vAfterUndo.moves).toEqual([liftMove]);
    expect(vAfterUndo.movesUsed).toBe(1);
    expect(vAfterUndo.board).toEqual(vAfterLift.board);
    expect(folly.viewFor(state, "g0")).toEqual(vAfterUndo);

    // Neither view nor unmasking reveals the house's way before done.
    expect(folly.unmasking(state)).toBeNull();
    expect(JSON.stringify(vAfterUndo)).not.toContain("house");
    void house1;
    void house2;
  });

  it("unmasks the final board, Laurels, and every Commission (skipped and built) with its starting board and house's way", () => {
    let { state } = folly.start(TEST_FOLLY_DEF, G, 42, T0);
    const house1 = state.house;
    const start1 = folly.viewFor(state, "g0").board;
    const comm1 = folly.viewFor(state, "g0").commission!;

    // Commission 1 skipped.
    state = folly.tick(state, T0 + sec(90));
    expect(folly.unmasking(state)).toBeNull();

    // Commission 2: g0 pledges 8, g1 undercuts with house2.length -> +2 -> Commission 3 -> g1 gets +1 -> reaches 3!
    const start2 = folly.viewFor(state, "g0").board;
    const comm2 = folly.viewFor(state, "g0").commission!;
    const house2 = state.house;
    let now = T0 + sec(90);
    ({ state, now } = playHouseCommission(state, "g1", "g0", now, { undercut: true }));
    expect(folly.unmasking(state)).toBeNull();

    const start3 = folly.viewFor(state, "g0").board;
    const comm3 = folly.viewFor(state, "g0").commission!;
    const house3 = state.house;
    ({ state, now } = playHouseCommission(state, "g1", "g0", now));

    const u = folly.unmasking(state) as FollyUnmasking;
    expect(u).not.toBeNull();
    expect(u.type).toBe("folly");
    expect(u.board).toEqual(folly.viewFor(state, "g0").board);
    expect(u.laurels).toEqual({ g0: 0, g1: 3 });
    expect(u.winner).toBe("g1");
    expect(u.commissions).toHaveLength(3);

    expect(u.commissions[0]).toEqual({
      commissionNumber: 1,
      commission: comm1,
      startBoard: start1,
      pledges: [],
      mason: null,
      moves: [],
      stood: null,
      laurelDelta: 0,
      skipped: true,
      house: house1,
    });
    expect(u.commissions[1]).toEqual({
      commissionNumber: 2,
      commission: comm2,
      startBoard: start2,
      pledges: [
        { guest: "g0", moves: Math.min(9, house2.length + 1), undercut: false },
        { guest: "g1", moves: house2.length, undercut: true },
      ],
      mason: "g1",
      moves: house2,
      stood: true,
      laurelDelta: 2,
      skipped: false,
      house: house2,
    });
    expect(u.commissions[2]).toEqual({
      commissionNumber: 3,
      commission: comm3,
      startBoard: start3,
      pledges: [{ guest: "g1", moves: house3.length, undercut: false }],
      mason: "g1",
      moves: house3,
      stood: true,
      laurelDelta: 1,
      skipped: false,
      house: house3,
    });

    // Replaying each Commission's house's way on its starting board meets that Commission!
    for (const entry of u.commissions) {
      const replayed = replayMoves(entry.startBoard, entry.house);
      expect(isCommissionMet(replayed, entry.commission)).toBe(true);
    }
  });

  it("registers folly in MATCH_TYPES and routes client actions through game.ts", () => {
    expect(MATCH_TYPES.folly).toBe(folly);
    for (const action of [
      { type: "pledge", moves: 3 },
      { type: "lift", from: 0, to: 1, count: 1 },
      { type: "flip", plinth: 0, count: 2 },
      { type: "undo" },
      { type: "reset" },
      { type: "done" },
    ]) {
      expect(isClientAction(action)).toBe(true);
    }

    let game = must(must(foyerWith(2), { type: "start", guest: "g0" }, 0), { type: "skipIntro", guest: "g0" }, 0);
    const started = folly.start(TEST_FOLLY_DEF, G, 42, T0).state;
    game = { ...game, match: { def: TEST_FOLLY_DEF, state: started, intro: null }, deadline: folly.nextDeadline(started) };
    const pledged = must(game, { type: "pledge", guest: "g0", moves: 4 }, T0 + sec(2));
    expect((pledged.match!.state as FollyState).pledges.g0).toEqual({ moves: 4, undercut: false });
    expect(apply(pledged, { type: "pledge", guest: "g0", moves: 3 }, T0 + sec(3))).toEqual({
      ok: false,
      reason: "you have already submitted",
    });
  });
});
