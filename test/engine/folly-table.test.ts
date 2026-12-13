import { describe, expect, it } from "vitest";
import { FOLLIES_SETTINGS } from "../../src/engine/folly/boards";
import { folly, type FollyState } from "../../src/engine/folly/folly";
import { apply, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import { GRACE_MS } from "../../src/engine/turn-order";
import type { FollyAction, FollyDef, FollyUnmasking, FollyView, GameState, GuestView } from "../../src/shared/types";
import { intoPlay, must } from "./sim";

const NAMES = ["ana", "ben", "cy", "dee", "eli", "fay"];
const seats = (n: number) => NAMES.slice(0, n);
const T0 = 1_000_000;
const sec = (n: number) => n * 1000;

const DEF: FollyDef = {
  id: "the-follies",
  name: "The Follies",
  type: "folly",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: "Pledge against the whole table how few moves you need to build the Commission's tower.",
  rulesCard: {
    goal: "Reach 5 Laurels first.",
    play: ["Pledge 1 to 9 moves."],
    win: ["More Laurels wins."],
    limits: ["10 Commissions with a Mason at most."],
  },
  explainer: {
    video: "follies",
    durationSeconds: 60,
    script: { en: "Follies explainer." },
    captions: { en: [{ startSeconds: 0, endSeconds: 60, text: "Follies." }] },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLIES_SETTINGS,
};

function act(state: FollyState, action: FollyAction, guest: string, now: number): FollyState {
  const res = folly.apply(state, action, guest, now);
  if (!res.ok) throw new Error(`rejected: ${res.reason}`);
  return res.state;
}

function playHouse(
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
    cur = act(cur, { type: "pledge", moves: Math.min(9, house.length + 1) }, other, t + sec(1));
    cur = act(cur, { type: "pledge", moves: house.length }, mason, t + sec(2));
    t += sec(2);
  } else {
    cur = act(cur, { type: "pledge", moves: house.length }, mason, t + sec(1));
    t += sec(1);
  }
  if (cur.step === "undercut") {
    t = folly.nextDeadline(cur)!;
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

function failOne(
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
    t += sec(1);
  }
  if (cur.step === "undercut") {
    t = folly.nextDeadline(cur)!;
    cur = folly.tick(cur, t);
  }
  t += sec(1);
  cur = act(cur, { type: "done" }, mason, t);
  t += sec(3);
  cur = folly.tick(cur, t);
  return { state: cur, now: t };
}

describe("The Follies' seats, Pledging, and Undercut", () => {
  it("starts only with 3 to 6 guests and initializes seat-ordered Laurels", () => {
    expect(() => folly.start(DEF, seats(2), 7, T0)).toThrow();
    expect(() => folly.start(DEF, [...seats(6), "gus"], 7, T0)).toThrow();
    for (const n of [3, 4, 5, 6]) {
      const { state } = folly.start(DEF, seats(n), 7, T0);
      const v = folly.viewFor(state, "ana");
      expect(Object.keys(v.laurels)).toEqual(seats(n));
      expect(v.laurelsToWin).toBe(5);
      expect(v.maxBuiltCommissions).toBe(10);
      expect(v.step).toBe("opening");
    }
  });

  it("takes strictly lower Pledges in the Undercut and closes at deadline, when lowest is 1, or once every present guest has pledged", () => {
    let s = folly.start(DEF, seats(4), 11, T0).state;
    s = act(s, { type: "pledge", moves: 6 }, "ana", T0 + sec(2));
    expect(folly.viewFor(s, "ana").step).toBe("undercut");
    expect(folly.nextDeadline(s)).toBe(T0 + sec(32));

    s = act(s, { type: "pledge", moves: 4 }, "ben", T0 + sec(4));
    expect(folly.apply(s, { type: "pledge", moves: 4 }, "cy", T0 + sec(5))).toEqual({
      ok: false,
      reason: "an Undercut must be lower than the lowest Pledge",
    });
    expect(folly.apply(s, { type: "pledge", moves: 5 }, "ana", T0 + sec(5))).toEqual({
      ok: false,
      reason: "you have already submitted",
    });

    s = act(s, { type: "pledge", moves: 3 }, "cy", T0 + sec(6));
    expect(folly.viewFor(s, "ana").step).toBe("undercut");

    s = act(s, { type: "pledge", moves: 2 }, "dee", T0 + sec(8));
    expect(folly.viewFor(s, "ana").step).toBe("build");
    expect(folly.viewFor(s, "ana").mason).toBe("dee");
    expect(folly.viewFor(s, "ana").movesAllowed).toBe(2);

    // Lowest Pledge of 1 closes Undercut immediately even if other guests haven't pledged.
    let s1 = folly.start(DEF, seats(5), 13, T0).state;
    s1 = act(s1, { type: "pledge", moves: 5 }, "ana", T0 + sec(1));
    s1 = act(s1, { type: "pledge", moves: 1 }, "cy", T0 + sec(2));
    expect(folly.viewFor(s1, "ana").step).toBe("build");
    expect(folly.viewFor(s1, "ana").mason).toBe("cy");

    // Otherwise Undercut ends at its 30 s deadline.
    let sTimeout = folly.start(DEF, seats(4), 15, T0).state;
    sTimeout = act(sTimeout, { type: "pledge", moves: 5 }, "ben", T0 + sec(3));
    expect(folly.tick(sTimeout, T0 + sec(33) - 1).step).toBe("undercut");
    sTimeout = folly.tick(sTimeout, T0 + sec(33));
    expect(sTimeout.step).toBe("build");
    expect(sTimeout.mason).toBe("ben");
  });

  it("waits only for present guests in the Undercut and waits out the 90 s opening deadline when everyone is absent", () => {
    const allAbsent = folly.start(DEF, seats(3), 17, T0, { absent: seats(3), left: [] }).state;
    expect(allAbsent.step).toBe("opening");
    expect(folly.nextDeadline(allAbsent)).toBe(T0 + sec(90));
    expect(folly.tick(allAbsent, T0 + sec(90) - 1).step).toBe("opening");
    expect(folly.tick(allAbsent, T0 + sec(90)).commissionNumber).toBe(2);

    // Only ana and ben present -> Undercut closes as soon as both pledge.
    let s = folly.start(DEF, seats(3), 19, T0, { absent: ["cy"], left: [] }).state;
    s = act(s, { type: "pledge", moves: 7 }, "ana", T0 + sec(1));
    expect(s.step).toBe("undercut");
    s = act(s, { type: "pledge", moves: 5 }, "ben", T0 + sec(2));
    expect(s.step).toBe("build");
    expect(s.mason).toBe("ben");

    // Unpledged present guest drops during Undercut -> closes immediately once all remaining present guests have pledged.
    let sDrop = folly.start(DEF, seats(4), 21, T0).state;
    sDrop = act(sDrop, { type: "pledge", moves: 6 }, "ana", T0 + sec(1));
    sDrop = act(sDrop, { type: "pledge", moves: 4 }, "ben", T0 + sec(2));
    sDrop = folly.presence(sDrop, "cy", false, T0 + sec(3));
    expect(sDrop.step).toBe("undercut");
    sDrop = folly.presence(sDrop, "dee", false, T0 + sec(4));
    expect(sDrop.step).toBe("build");
    expect(sDrop.mason).toBe("ben");
    expect(folly.nextDeadline(sDrop)).toBe(T0 + sec(4) + sec(90));
  });
});

describe("The Follies' absent Mason and 5 s Grace", () => {
  it("starts a 5 s Grace if the Mason is absent when the build starts, and checks the board as it stands when Grace expires", () => {
    let s = folly.start(DEF, seats(3), 23, T0).state;
    s = act(s, { type: "pledge", moves: 4 }, "ana", T0 + sec(1));
    s = folly.presence(s, "ana", false, T0 + sec(2));
    expect(s.step).toBe("undercut");
    const buildStart = T0 + sec(31);
    s = folly.tick(s, buildStart);
    expect(s.step).toBe("build");
    expect(s.mason).toBe("ana");
    expect(folly.nextDeadline(s)).toBe(buildStart + GRACE_MS);
    expect(folly.tick(s, buildStart + GRACE_MS - 1).step).toBe("build");

    const checked = folly.tick(s, buildStart + GRACE_MS);
    expect(checked.step).toBe("result");
    expect(checked.lastResult).toEqual({
      mason: "ana",
      pledge: 4,
      undercut: false,
      moves: 0,
      stood: false,
      delta: -1,
    });
    expect(checked.laurels.ana).toBe(-1);
  });

  it("cuts the build to 5 s Grace when the Mason drops mid-build, restores remaining build time if they return, and succeeds if the tower already stood when Grace expires", () => {
    let s = folly.start(DEF, seats(3), 25, T0).state;
    const house = s.house;
    s = act(s, { type: "pledge", moves: 6 }, "ana", T0 + sec(1));
    s = act(s, { type: "pledge", moves: house.length }, "ben", T0 + sec(2));
    const buildStart = T0 + sec(31);
    s = folly.tick(s, buildStart);
    const fullDeadline = buildStart + sec(90);
    expect(folly.nextDeadline(s)).toBe(fullDeadline);

    // Mason drops at +10s -> deadline becomes +15s; returns at +13s -> fullDeadline restored.
    s = folly.presence(s, "ben", false, buildStart + sec(10));
    expect(folly.nextDeadline(s)).toBe(buildStart + sec(10) + GRACE_MS);
    expect(folly.viewFor(s, "ana").absent).toEqual(["ben"]);

    s = folly.presence(s, "ben", true, buildStart + sec(13));
    expect(folly.nextDeadline(s)).toBe(fullDeadline);
    expect(folly.viewFor(s, "ana").absent).toEqual([]);

    // Mason completes the tower without tapping Done, then drops again -> Grace expires -> tower stood -> +2 Laurels!
    let t = buildStart + sec(15);
    for (const move of house) {
      t += sec(1);
      s = act(s, move, "ben", t);
    }
    s = folly.presence(s, "ben", false, t + sec(1));
    expect(folly.nextDeadline(s)).toBe(t + sec(1) + GRACE_MS);
    s = folly.tick(s, t + sec(1) + GRACE_MS);
    expect(s.step).toBe("result");
    expect(s.lastResult).toMatchObject({ mason: "ben", undercut: true, stood: true, delta: 2 });
    expect(s.laurels.ben).toBe(2);
  });
});

describe("The Follies' leavers", () => {
  it("never lets a leaver pledge again, closes Undercut if all remaining present guests pledged, and places leavers last", () => {
    let s = folly.start(DEF, seats(4), 29, T0).state;
    s = folly.leave(s, "dee", T0 + sec(1));
    expect(folly.apply(s, { type: "pledge", moves: 3 }, "dee", T0 + sec(2))).toEqual({
      ok: false,
      reason: "you have left",
    });

    // ana, ben, cy remain: ana and ben pledge, then cy leaves mid-undercut -> Undercut closes immediately!
    s = act(s, { type: "pledge", moves: 5 }, "ana", T0 + sec(3));
    s = act(s, { type: "pledge", moves: 4 }, "ben", T0 + sec(4));
    s = folly.leave(s, "cy", T0 + sec(5));
    expect(s.step).toBe("build");
    expect(s.mason).toBe("ben");
  });

  it("fails a Mason who leaves mid-build at once with 0 Laurel change, leaving the board as it is, counting builtCount and resetting consecutiveSkips, then shows 3 s result or ends at 10 builds", () => {
    let s = folly.start(DEF, seats(4), 31, T0).state;
    // Skip Commission 1 so consecutiveSkips = 1.
    s = folly.tick(s, T0 + sec(90));
    expect(s.consecutiveSkips).toBe(1);

    // Commission 2: ana pledges 5, makes one move, then leaves mid-build.
    s = act(s, { type: "pledge", moves: 5 }, "ana", T0 + sec(91));
    s = folly.tick(s, T0 + sec(121));
    const plinth = s.board.findIndex((stack) => stack.length >= 2);
    s = act(s, { type: "lift", from: plinth, to: (plinth + 1) % 4, count: 1 }, "ana", T0 + sec(125));
    const boardBeforeLeave = folly.viewFor(s, "ben").board;

    const leftAt = T0 + sec(130);
    s = folly.leave(s, "ana", leftAt);
    expect(s.step).toBe("result");
    expect(folly.nextDeadline(s)).toBe(leftAt + sec(3));
    expect(s.board).toEqual(boardBeforeLeave);
    expect(s.laurels.ana).toBe(0);
    expect(s.stoodCount.ana).toBe(0);
    expect(s.builtCount).toBe(1);
    expect(s.consecutiveSkips).toBe(0);
    expect(s.lastResult).toEqual({
      mason: "ana",
      pledge: 5,
      undercut: false,
      moves: 1,
      stood: false,
      delta: 0,
    });

    // After 3 s, Commission 3 opens on the board as left.
    s = folly.tick(s, leftAt + sec(3));
    expect(s.step).toBe("opening");
    expect(s.commissionNumber).toBe(3);
    expect(s.board).toEqual(boardBeforeLeave);

    // If Mason leaves mid-build on the 10th built Commission, the match ends at once!
    s.builtCount = 9;
    s = act(s, { type: "pledge", moves: 4 }, "ben", leftAt + sec(5));
    s = folly.tick(s, leftAt + sec(35));
    s = folly.leave(s, "ben", leftAt + sec(40));
    expect(s.step).toBe("done");
    expect(s.builtCount).toBe(10);
    expect(s.laurels.ben).toBe(0);
    // Ranking places stayed guests first (cy, dee level at 0/0), then later leaver ben, then earlier leaver ana.
    expect(folly.result(s)).toEqual([["cy", "dee"], ["ben"], ["ana"]]);
  });
});

describe("The Follies' endings, Ranking, views, and unmasking", () => {
  it("ends at 5 Laurels and ranks by Laurels, then stoodCount, sharing places when level, with leavers last", () => {
    let { state } = folly.start(DEF, seats(5), 37, T0);
    let now = T0;

    // Commission 1: ana +2 (undercut over ben)
    ({ state, now } = playHouse(state, "ana", "ben", now, { undercut: true }));
    expect(state.laurels.ana).toBe(2);
    expect(folly.result(state)).toBeNull();

    // Commission 2: ana +2 -> 4 Laurels
    ({ state, now } = playHouse(state, "ana", "ben", now, { undercut: true }));
    expect(state.laurels.ana).toBe(4);
    expect(folly.result(state)).toBeNull();

    // Commission 3: ben +1, cy +1 on Comm 4, dee +2 on Comm 5 (ben & cy at 1 Laurel 1 stood; dee at 2 Laurels 1 stood)
    ({ state, now } = playHouse(state, "ben", null, now));
    ({ state, now } = playHouse(state, "cy", null, now));
    ({ state, now } = playHouse(state, "dee", "ben", now, { undercut: true }));

    // Commission 6: eli gets +1, then fails -1 -> 0 Laurels, 1 stood (vs initial 0 Laurels, 0 stood)
    ({ state, now } = playHouse(state, "eli", null, now));
    ({ state, now } = failOne(state, "eli", null, now));

    // Commission 8: ana gets +1 -> reaches 5 Laurels -> ends!
    ({ state, now } = playHouse(state, "ana", null, now));
    expect(state.step).toBe("done");
    expect(state.laurels).toEqual({ ana: 5, ben: 1, cy: 1, dee: 2, eli: 0 });
    expect(state.stoodCount).toEqual({ ana: 3, ben: 1, cy: 1, dee: 1, eli: 1 });
    expect(folly.result(state)).toEqual([["ana"], ["dee"], ["ben", "cy"], ["eli"]]);
  });

  it("breaks equal-Laurel ties by stoodCount in The Follies", () => {
    let { state } = folly.start(DEF, seats(4), 41, T0);
    let now = T0;
    // ana: +1, +1 = 2 Laurels (2 stood)
    // ben: +2 = 2 Laurels (1 stood)
    // cy: +2, -1 = 1 Laurel (1 stood)
    // dee: +1 = 1 Laurel (1 stood)
    // Remaining 5 builds: everyone fails -1 -> total 10 builds.
    ({ state, now } = playHouse(state, "ana", null, now));
    ({ state, now } = playHouse(state, "ana", null, now));
    ({ state, now } = playHouse(state, "ben", "cy", now, { undercut: true }));
    ({ state, now } = playHouse(state, "cy", "ben", now, { undercut: true }));
    ({ state, now } = failOne(state, "cy", null, now));
    ({ state, now } = playHouse(state, "dee", null, now));
    // 6 builds done. Do 4 more fails on dee so ana=2(2), ben=2(1), cy=1(1), dee=-3(1)
    for (let i = 0; i < 4; i++) ({ state, now } = failOne(state, "dee", null, now));

    expect(state.step).toBe("done");
    expect(state.builtCount).toBe(10);
    expect(folly.result(state)).toEqual([["ana"], ["ben"], ["cy"], ["dee"]]);
  });

  it("ends after 3 skips in a row or when no Commission can be made", () => {
    let s = folly.start(DEF, seats(3), 43, T0).state;
    s = folly.tick(s, T0 + sec(90));
    s = folly.tick(s, T0 + sec(180));
    s = folly.tick(s, T0 + sec(270));
    expect(s.step).toBe("done");
    expect(folly.result(s)).toEqual([["ana", "ben", "cy"]]);

    const deadDef: FollyDef = { ...DEF, minValue: 1_000_000, attemptsPerLength: 2 };
    const dead = folly.start(deadDef, seats(4), 43, T0).state;
    expect(dead.step).toBe("done");
    expect(folly.result(dead)).toEqual([["ana", "ben", "cy", "dee"]]);
  });

  it("shows Laurels and Pledges in seat order for every guest and onlooker, and lists every guest's Laurels in the unmasking", () => {
    let s = folly.start(DEF, seats(5), 47, T0).state;
    // Pledge out of seat order: eli (index 4) first, ben (index 1) second, ana (index 0) third.
    s = act(s, { type: "pledge", moves: 8 }, "eli", T0 + sec(1));
    s = act(s, { type: "pledge", moves: 5 }, "ben", T0 + sec(2));
    s = act(s, { type: "pledge", moves: 3 }, "ana", T0 + sec(3));

    const vGuest = folly.viewFor(s, "cy");
    const vOnlooker = folly.viewFor(s, "onlooker");
    expect(vOnlooker).toEqual(vGuest);
    expect(Object.keys(vGuest.laurels)).toEqual(seats(5));
    expect(Object.keys(vGuest.pledges)).toEqual(["ana", "ben", "eli"]);

    // End via 3 skips and verify unmasking laurels in seat order.
    s = folly.tick(s, T0 + sec(31)); // build starts (ana)
    s = folly.tick(s, T0 + sec(121)); // ana fails -1
    s = folly.tick(s, T0 + sec(124)); // Comm 2
    s = folly.tick(s, T0 + sec(214));
    s = folly.tick(s, T0 + sec(304));
    s = folly.tick(s, T0 + sec(394));
    const u = folly.unmasking(s) as FollyUnmasking;
    expect(u.type).toBe("folly");
    expect(Object.keys(u.laurels)).toEqual(seats(5));
    expect(u.laurels).toEqual({ ana: -2, ben: 0, cy: 0, dee: 0, eli: 0 });
  });
});

describe("The Follies inside game.ts Soirée", () => {
  it("runs presence Grace, leaving mid-build, onlooker views, and Soirée points end-to-end", () => {
    let g: GameState = newGame(19, "salon");
    for (let i = 0; i < 4; i++) g = must(g, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
    g = must(g, { type: "join", guest: "w0", name: "Watcher", role: "watch" }, 5);
    g = must(g, { type: "setSoireeLength", guest: "g0", length: "single" }, 6);
    g = must(g, { type: "setAllowedMatches", guest: "g0", matches: ["the-follies"] }, 7);
    g = must(g, { type: "start", guest: "g0" }, 100);
    g = intoPlay(g, 200);

    const seatsInOrder = g.guests.map((x) => x.id);
    const m0 = seatsInOrder[0]!;
    const m1 = seatsInOrder[1]!;

    // Onlooker sees the same public view with seat-ordered Laurels.
    const gv = (viewFor(g, m1) as Extract<GuestView, { phase: "match" }>).match.view as FollyView;
    const ov = (viewFor(g, "w0") as Extract<GuestView, { phase: "match" }>).match.view as FollyView;
    expect(ov).toEqual(gv);
    expect(Object.keys(ov.laurels)).toEqual(seatsInOrder);

    // m0 pledges 5, drops -> m1 does not undercut -> build starts with m0 absent -> 5 s Grace!
    g = must(g, { type: "pledge", guest: m0, moves: 5 }, 1_000);
    g = must(g, { type: "presence", present: seatsInOrder.filter((id) => id !== m0) }, 2_000);
    g = must(g, { type: "tick" }, 31_000);
    const graceView = (viewFor(g, "w0") as Extract<GuestView, { phase: "match" }>).match.view as FollyView;
    expect(graceView.step).toBe("build");
    expect(graceView.mason).toBe(m0);
    expect(graceView.absent).toEqual([m0]);
    expect(nextDeadline(g)).toBe(31_000 + GRACE_MS);

    // m0 leaves mid-build -> fails at once with 0 Laurel change -> 3 s result -> next Commission.
    g = must(g, { type: "leave", guest: m0 }, 33_000);
    const afterLeave = (viewFor(g, m1) as Extract<GuestView, { phase: "match" }>).match.view as FollyView;
    expect(afterLeave.step).toBe("result");
    expect(afterLeave.laurels[m0]).toBe(0);
    expect(afterLeave.left).toEqual([m0]);

    // Tick 3 s result -> Commission 2 opens, then skip 3 Commissions -> Soirée ends with m0 ranked last (0 points).
    g = must(g, { type: "tick" }, 36_000);
    g = must(g, { type: "tick" }, 36_000 + 270_000);
    expect(g.phase).toBe("ended");
    const endView = viewFor(g, "w0") as Extract<GuestView, { phase: "ended" }>;
    expect(endView.series?.soiree?.points[m0]).toBe(0);
    expect(endView.series?.soiree?.points[m1]).toBe(3);
  });
});
