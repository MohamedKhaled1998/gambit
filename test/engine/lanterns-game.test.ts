import { describe, expect, it } from "vitest";
import { apply, viewFor } from "../../src/engine/game";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { LanternsAction, LanternsState } from "../../src/engine/lanterns/lanterns";
import { isClientAction, type Action, type GameState, type GuestView, type LanternsDef, type LanternsView } from "../../src/shared/types";
import { foyerWith, intoPlay, must } from "./sim";

const DEF: LanternsDef = {
  id: "test-lanterns",
  name: "Test Lanterns",
  type: "lanterns",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "lanterns", durationSeconds: 50, script: { en: "Lanterns." }, captions: { en: [{ startSeconds: 0, endSeconds: 50, text: "Lanterns." }] } },
  thinkSeconds: { first: 90, later: 30 },
  glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
  fortunes: { min: 0, max: 9 },
  copies: 2,
  total: 30,
  buildSeconds: 180,
  playSeconds: 20,
  resultSeconds: 3,
  showings: 7,
};

const START = 10_000;
const lanterns = MATCH_TYPES.lanterns as unknown as MatchType<LanternsDef, LanternsState, LanternsAction>;

/**
 * A single-match game with an onlooker, at play, with its match swapped for a Lanterns match started at START,
 * so the test needn't hunt for a seed whose series draws The Lanterns first.
 */
function lanternsGame(): GameState {
  let s = must(foyerWith(2), { type: "join", guest: "o0", name: "o0", role: "watch" }, 0);
  s = must(s, { type: "setSeriesLength", guest: "g0", length: "single" }, 0);
  s = intoPlay(must(s, { type: "start", guest: "g0" }, 0), 0);
  const { state } = lanterns.start(DEF, ["g0", "g1"], 7, START);
  return { ...s, match: { def: DEF, state, intro: null }, deadline: lanterns.nextDeadline(state) };
}
const lanternsOf = (v: GuestView | null): LanternsView => {
  const view = v?.phase === "match" ? v.match.view : null;
  if (view?.type !== "lanterns") throw new Error("not at a Lanterns match");
  return view;
};
const tickTo = (s: GameState, at: number): GameState => {
  let st = s;
  while (st.deadline !== null && st.deadline <= at) st = must(st, { type: "tick" }, st.deadline);
  return st;
};

describe("Playing The Lanterns in a game", () => {
  it("takes the Lanterns actions from a guest's client", () => {
    for (const action of [{ type: "setGarland", fortunes: [] }, { type: "sealGarland", fortunes: [] }, { type: "choose", lantern: 0 }, { type: "show", lantern: 0 }])
      expect(isClientAction(action)).toBe(true);
  });

  it("builds, chooses and shows through the game, each guest seeing only their own view", () => {
    let s = lanternsGame();
    s = must(s, { type: "setGarland", guest: "g0", fortunes: [0, 1, null, null, null, null, null] }, START + 1);
    expect(lanternsOf(viewFor(s, "g0")).garland).toEqual([0, 1, null, null, null, null, null]);
    expect(lanternsOf(viewFor(s, "g1")).garland).toEqual([null, null, null, null, null, null, null]);
    s = must(s, { type: "sealGarland", guest: "g0", fortunes: [0, 1, 3, 4, 5, 8, 9] }, START + 2);
    s = must(s, { type: "sealGarland", guest: "g1", fortunes: [2, 2, 4, 4, 5, 6, 7] }, START + 3);
    const leader = lanternsOf(viewFor(s, "g0")).leader!;
    const follower = leader === "g0" ? "g1" : "g0";
    s = must(s, { type: "choose", guest: leader, lantern: 3 }, START + 4);
    expect(lanternsOf(viewFor(s, leader)).choice).toBe(3);
    expect(lanternsOf(viewFor(s, follower)).choice).toBeNull();
    s = must(s, { type: "show", guest: leader, lantern: 3 }, START + 5);
    expect(lanternsOf(viewFor(s, follower)).record[0]!.glows).toEqual({ [leader]: "brightest" });
    expect(lanternsOf(viewFor(s, "o0"))).toMatchObject({ play: "answer", garland: null });
    expect(s.deadline).toBe(START + 5 + 20_000);
  });

  it("refuses a Lanterns play from an onlooker", () => {
    const r = apply(lanternsGame(), { type: "setGarland", guest: "o0", fortunes: [null, null, null, null, null, null, null] } as Action, START + 1);
    expect(r).toEqual({ ok: false, reason: "onlookers can't act on play" });
  });

  it("ends the series on the match's win and draws its unmasking for guests and onlookers", () => {
    let s = lanternsGame();
    s = must(s, { type: "sealGarland", guest: "g0", fortunes: [0, 1, 3, 4, 5, 8, 9] }, START + 1);
    s = must(s, { type: "sealGarland", guest: "g1", fortunes: [2, 2, 4, 4, 5, 6, 7] }, START + 2);
    // On the clock alone g1 leads 3–0 with two Showings left after the fifth.
    s = tickTo(s, START + 2 + 5 * 43_000);
    for (const g of ["g0", "g1", "o0"]) {
      const v = viewFor(s, g);
      if (v?.phase !== "ended" || !v.match) throw new Error(`expected the end screen, got ${v?.phase}`);
      expect(v.match.result).toEqual({ winner: "g1" });
      expect(v.match.lanterns).toMatchObject({ type: "lanterns", settling: 5, winner: "g1" });
      expect(v.match.lanterns!.garlands.g0!.map((l) => l.fortune)).toEqual([0, 1, 3, 4, 5, 8, 9]);
    }
  });
});
