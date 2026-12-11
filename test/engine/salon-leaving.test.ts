import { describe, expect, it, vi } from "vitest";
import { TEST_SALON_ANY, TEST_SALON_MID, type TestSalonState } from "./salon-test-match";

vi.mock("../../src/content/library", async (original) => {
  const real = await original<typeof import("../../src/content/library")>();
  return { ...real, LIBRARY: [...real.LIBRARY.filter((m) => m.kind !== "salon"), TEST_SALON_ANY, TEST_SALON_MID] };
});

import { apply, newGame, viewFor } from "../../src/engine/game";
import { MATCH_TYPES } from "../../src/engine/match-type";
import type { Action, GameState, GuestView } from "../../src/shared/types";
import { must } from "./sim";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `g${i}`);
const salon = (n: number, length: "three" | "five" | "single" = "three"): GameState => {
  let s = newGame(5, "salon");
  for (const g of ids(n)) s = must(s, { type: "join", guest: g, name: g }, 0);
  return must(must(s, { type: "setSoireeLength", guest: "g0", length }), { type: "start", guest: "g0" });
};
const reason = (s: GameState, a: Action) => {
  const r = apply(s, a, 0);
  return r.ok ? null : r.reason;
};
const stayers = (s: GameState) => s.guests.map((g) => g.id).filter((g) => !(s.left ?? []).includes(g));
function intoPlay(s: GameState, now = 100): GameState {
  while (s.phase === "match" && s.match?.intro) {
    if (s.match.intro.step === "video") {
      const host = s.guests.find((g) => g.id === s.host && !(s.left ?? []).includes(g.id));
      if (host) s = must(s, { type: "skipIntro", guest: host.id }, now);
      else for (const g of stayers(s)) if (s.match?.intro?.step === "video") s = must(s, { type: "skipIntro", guest: g }, now);
    } else {
      for (const g of stayers(s)) if (s.match?.intro?.step === "think") s = must(s, { type: "ready", guest: g }, now);
    }
  }
  return s;
}
/** Ends the match in play with the given ranking of the stayers (by id), leavers not named. */
function finishWith(s: GameState, places: string[][], now = 200): GameState {
  s = intoPlay(s, now);
  const st = s.match!.state as TestSalonState;
  return must({ ...s, match: { ...s.match!, state: { ...st, ranking: places } } }, { type: "tick" }, now);
}
const endBreak = (s: GameState, now = 300) => {
  for (const g of stayers(s)) s = must(s, { type: "ready", guest: g }, now);
  return s;
};
const ended = (s: GameState, g = "g0") => viewFor(s, g) as Extract<GuestView, { phase: "ended" }>;

describe("a guest leaving a Soirée", () => {
  it("takes last place in the match in play, a later leaver above an earlier one", () => {
    let s = salon(5, "single");
    s = intoPlay(s);
    s = must(s, { type: "leave", guest: "g1" }, 150);
    s = must(s, { type: "leave", guest: "g3" }, 160);
    s = finishWith(s, [["g0"], ["g2", "g4"]]);
    expect(s.series!.soiree!.rankings[0]!.ranking).toEqual([["g0"], ["g2", "g4"], ["g3"], ["g1"]]);
    expect(s.series!.soiree!.points).toMatchObject({ g0: 4, g2: 3, g4: 3, g3: 1, g1: 0 });
  });

  it("calls the match's leave", () => {
    const real = MATCH_TYPES.testSalon!.leave;
    const calls: string[] = [];
    (MATCH_TYPES.testSalon as unknown as { leave: unknown }).leave = (st: unknown, g: string) => (calls.push(g), st);
    try {
      let s = intoPlay(salon(4));
      s = must(s, { type: "leave", guest: "g2" }, 150);
      expect(calls).toEqual(["g2"]);
    } finally {
      (MATCH_TYPES.testSalon as unknown as { leave: unknown }).leave = real as unknown;
    }
  });

  it("plays as absent and is placed last in every later match, and the others play on", () => {
    let s = finishWith(salon(5), [["g0"], ["g1"], ["g2"], ["g3"], ["g4"]]);
    s = must(s, { type: "leave", guest: "g1" }, 250);
    expect(s.phase).toBe("break");
    s = endBreak(s);
    expect(s.phase).toBe("match");
    expect(viewFor(s, "g0")!.guests.find((g) => g.id === "g1")!.disconnected).toBe(true);
    s = finishWith(s, [["g4"], ["g0"], ["g2"], ["g3"]]);
    expect(s.series!.soiree!.rankings[1]!.ranking).toEqual([["g4"], ["g0"], ["g2"], ["g3"], ["g1"]]);
    // a drop-and-return report never brings a leaver back
    s = must(s, { type: "presence", present: ids(5) }, 400);
    expect(s.absent).toContain("g1");
  });

  it("no longer holds up a step everyone acts in at once", () => {
    let s = must(salon(3), { type: "leave", guest: "g2" }, 5);
    s = must(s, { type: "skipIntro", guest: "g0" }, 6);
    expect(s.match!.intro!.step).toBe("think");
    s = must(s, { type: "ready", guest: "g0" }, 7);
    s = must(s, { type: "ready", guest: "g1" }, 7);
    expect(s.match!.intro).toBeNull();
  });

  it("is rejected twice, and a guest who left can't act", () => {
    const s = must(salon(4), { type: "leave", guest: "g2" }, 5);
    expect(reason(s, { type: "leave", guest: "g2" })).toBe("you have left");
    expect(reason(s, { type: "skipIntro", guest: "g2" })).toBe("you have left");
  });

  it("lists leavers below every guest who stayed, marked left, later leavers above earlier ones", () => {
    let s = intoPlay(salon(5, "single"));
    s = must(s, { type: "leave", guest: "g0" }, 150);
    s = must(s, { type: "leave", guest: "g4" }, 160);
    s = finishWith(s, [["g2"], ["g1", "g3"]]);
    const v = ended(s, "g1").series!;
    expect(v.standings!.map((r) => r.guest).slice(0, 1)).toEqual(["g2"]);
    expect(v.standings!.slice(1, 3).map((r) => r.guest).sort()).toEqual(["g1", "g3"]);
    expect(v.standings!.slice(3)).toEqual([{ guest: "g4", left: true }, { guest: "g0", left: true }]);
    expect(v.standings!.slice(0, 3).every((r) => !r.left)).toBe(true);
    expect(v.soiree!.winners).toEqual(["g2"]);
  });

  it("ends the Soirée on its score below the minimum to continue, after the match in play", () => {
    let s = intoPlay(salon(3));
    s = must(s, { type: "leave", guest: "g2" }, 150);
    expect(s.phase).toBe("match");
    s = finishWith(s, [["g1"], ["g0"]]);
    expect(s.phase).toBe("ended");
    expect(s.series!.soiree!.winners).toEqual(["g1"]);
  });
});

describe("the Host ending a Soirée early", () => {
  it("shows the end screen with no winner, and keeps Host leave separate from endGame", () => {
    const s = must(intoPlay(salon(4)), { type: "endGame", guest: "g0" }, 150);
    expect(s.phase).toBe("ended");
    expect(ended(s).cancelled).toBe(false);
    expect(ended(s).series!.soiree!.winners).toEqual([]);
    expect(ended(s).series!.winner).toBeNull();

    // Host leaving a live Salon forfeits only the Host's seat; the others play on.
    const hostLeft = must(intoPlay(salon(4)), { type: "leave", guest: "g0" }, 150);
    expect(hostLeft.phase).toBe("match");
    const done = finishWith(hostLeft, [["g1"], ["g2"], ["g3"]]);
    expect(done.phase).toBe("break");
    expect(done.series!.soiree!.rankings[0]!.ranking).toEqual([["g1"], ["g2"], ["g3"], ["g0"]]);
  });
});

describe("Rematch and One more in a Salon", () => {
  const over = (n: number, leavers: string[] = []) => {
    let s = intoPlay(salon(n, "single"));
    leavers.forEach((g, i) => (s = must(s, { type: "leave", guest: g }, 150 + i)));
    return finishWith(s, [stayers(s)].map((x) => x.map((g) => [g])).flat());
  };

  it("starts a new Soirée with the same guests, length and allowed matches once every guest still in the game has tapped it", () => {
    let s = over(5, ["g4"]);
    expect(s.phase).toBe("ended");
    for (const g of ["g0", "g1", "g2"]) s = must(s, { type: "rematch", guest: g }, 500);
    expect(ended(s, "g0").series!.rematchOf).toBe(4);
    s = must(s, { type: "rematch", guest: "g3" }, 500);
    expect(s.phase).toBe("match");
    expect(s.guests.map((g) => g.id)).toEqual(over(5, ["g4"]).guests.map((g) => g.id).filter((g) => g !== "g4"));
    expect(s.soireeLength).toBe("single");
    expect(s.left ?? []).toEqual([]);
    expect(s.series!.soiree!.points).toEqual({ g0: 0, g1: 0, g2: 0, g3: 0 });
  });

  it("refuses a guest who left, and a Rematch below the minimum to continue", () => {
    const s = over(4, ["g3"]);
    expect(reason(s, { type: "rematch", guest: "g3" })).toBe("you have left");
    const thin = over(4, ["g2", "g3"]);
    expect(reason(thin, { type: "rematch", guest: "g0" })).toBe("not enough guests remain");
  });

  it("lists Salon matches that fit the guests still in the game, unplayed first, and starts a single-match Soirée", () => {
    let s = over(4, ["g3"]);
    const one = ended(s, "g0").oneMore!;
    expect(one.choices.map((c) => c.id)).toEqual(["test-salon-mid", "test-salon-any"].filter((id) => id !== "test-salon-mid"));
    expect(one.choices[0]).toMatchObject({ id: "test-salon-any", played: true });
    s = must(s, { type: "pickOneMore", guest: "g0", match: "test-salon-any" }, 500);
    for (const g of ["g0", "g1"]) s = must(s, { type: "acceptOneMore", guest: g }, 501);
    expect(s.phase).toBe("ended");
    s = must(s, { type: "acceptOneMore", guest: "g2" }, 502);
    expect(s.phase).toBe("match");
    expect(s.soireeLength).toBe("single");
    expect(s.guests).toHaveLength(3);
    expect(s.match!.def.id).toBe("test-salon-any");
  });

  it("won't pick a match that doesn't fit the guests still in the game", () => {
    const s = over(5, ["g4"]);
    expect(ended(s).oneMore!.choices.map((c) => c.id).sort()).toEqual(["test-salon-any", "test-salon-mid"]);
    const t = over(5, ["g3", "g4"]);
    expect(ended(t).oneMore!.choices.map((c) => c.id)).toEqual(["test-salon-any"]);
    expect(reason(t, { type: "pickOneMore", guest: "g0", match: "test-salon-mid" })).toBe("no such match");
  });
});
