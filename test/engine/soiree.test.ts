import { describe, expect, it, vi } from "vitest";
import { TEST_SALON_ANY, TEST_SALON_MID, type TestSalonState } from "./salon-test-match";

vi.mock("../../src/content/library", async (original) => {
  const real = await original<typeof import("../../src/content/library")>();
  return { ...real, LIBRARY: [...real.LIBRARY.filter((m) => m.kind !== "salon"), TEST_SALON_ANY, TEST_SALON_MID] };
});

import { apply, newGame, normalizeState, viewFor } from "../../src/engine/game";
import type { Action, GameState, GuestView, SeriesView } from "../../src/shared/types";
import { must } from "./sim";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `g${i}`);

const salon = (n: number, length?: "three" | "five" | "single", seed = 5): GameState => {
  let s = newGame(seed, "salon");
  for (const g of ids(n)) s = must(s, { type: "join", guest: g, name: g }, 0);
  if (length) s = must(s, { type: "setSoireeLength", guest: "g0", length });
  return s;
};
const reason = (s: GameState, a: Action) => {
  const r = apply(s, a, 0);
  return r.ok ? null : r.reason;
};

/** Through the explainer video or think time to play. */
function intoPlay(s: GameState, now = 100): GameState {
  while (s.phase === "match" && s.match?.intro) {
    if (s.match.intro.step === "video") s = must(s, { type: "skipIntro", guest: s.host! }, now);
    else for (const g of s.guests) if (s.match?.intro?.step === "think") s = must(s, { type: "ready", guest: g.id }, now);
  }
  return s;
}
/** Plays the running match to the end with the given places, naming guests by index in the table order they were joined (g0…). */
function finishWith(s: GameState, places: number[][], now = 200): GameState {
  s = intoPlay(s, now);
  const ranking = places.map((p) => p.map((i) => `g${i}`));
  const st = s.match!.state as TestSalonState;
  return must({ ...s, match: { ...s.match!, state: { ...st, ranking } } }, { type: "tick" }, now);
}
const endBreak = (s: GameState, now = 300) => {
  for (const g of s.guests) s = must(s, { type: "ready", guest: g.id }, now);
  return s;
};
const series = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { series: SeriesView | null }>).series!;

describe("the Host's Soirée length", () => {
  it("defaults to 3 matches, and the Host changes it in the Foyer for every guest to see", () => {
    expect((viewFor(salon(3), "g1") as { soireeLength: string }).soireeLength).toBe("three");
    expect((viewFor(salon(3, "five"), "g1") as { soireeLength: string }).soireeLength).toBe("five");
    expect((viewFor(salon(3, "single"), "g2") as { soireeLength: string }).soireeLength).toBe("single");
  });

  it("rejects a guest who isn't the Host, an unknown length, a started game and a Duel", () => {
    const s = salon(3);
    expect(reason(s, { type: "setSoireeLength", guest: "g1", length: "five" })).toBe("only the Host can do that");
    expect(reason(s, { type: "setSoireeLength", guest: "g0", length: "nine" as never })).toBe("no such Soirée length");
    expect(reason(must(s, { type: "start", guest: "g0" }), { type: "setSoireeLength", guest: "g0", length: "five" })).toBe("the game has started");
    let d = newGame(1);
    d = must(must(d, { type: "join", guest: "a", name: "A" }), { type: "join", guest: "b", name: "B" });
    expect(reason(d, { type: "setSoireeLength", guest: "a", length: "five" })).toBe("a Duel has no Soirée");
  });
});

describe("a Soirée's points", () => {
  it("scores N−1 down to 0 for a Ranking with no shared places", () => {
    let s = must(salon(5, "single"), { type: "start", guest: "g0" });
    s = finishWith(s, [[3], [0], [4], [1], [2]]);
    expect(series(s).soiree!.points).toEqual({ g3: 4, g0: 3, g4: 2, g1: 1, g2: 0 });
  });

  it("scores a shared place the best place it covers, and the next guest the place after the group", () => {
    let s = must(salon(5, "single"), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1, 2], [3], [4]]);
    expect(series(s).soiree!.points).toEqual({ g0: 4, g1: 3, g2: 3, g3: 1, g4: 0 });
  });

  it("never replays a Salon match tied for first: the Soirée goes on", () => {
    let s = must(salon(4, "three"), { type: "start", guest: "g0" });
    s = finishWith(s, [[0, 1, 2, 3]]);
    expect(s.phase).toBe("break");
    expect(series(s).soiree!.points).toEqual({ g0: 3, g1: 3, g2: 3, g3: 3 });
  });
});

describe("a Soirée's length", () => {
  it("plays every match of 3, with a break between, then ends", () => {
    let s = must(salon(4), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1], [2], [3]]);
    expect(s.phase).toBe("break");
    s = finishWith(endBreak(s), [[0], [1], [2], [3]]);
    expect(s.phase).toBe("break");
    s = finishWith(endBreak(s), [[0], [1], [2], [3]]);
    expect(s.phase).toBe("ended");
  });

  it("plays 5 matches, and a single match once", () => {
    let s = must(salon(3, "five"), { type: "start", guest: "g0" });
    for (let i = 0; i < 4; i++) {
      s = finishWith(s, [[0], [1], [2]]);
      expect(s.phase).toBe("break");
      s = endBreak(s);
    }
    expect(finishWith(s, [[0], [1], [2]]).phase).toBe("ended");
    expect(finishWith(must(salon(3, "single"), { type: "start", guest: "g0" }), [[0], [1], [2]]).phase).toBe("ended");
  });

  it("doesn't end early when the leader can no longer be caught", () => {
    let s = must(salon(3), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1], [2]]);
    s = finishWith(endBreak(s), [[0], [1], [2]]);
    expect(s.phase).toBe("break");
  });

  it("teaches a match's explainer video only on its first play in the Soirée", () => {
    // Only the any-guests match fits three guests, so it is drawn again every time.
    let s = must(salon(3, "three"), { type: "start", guest: "g0" });
    expect(s.match!.intro!.step).toBe("video");
    s = finishWith(s, [[0], [1], [2]]);
    s = endBreak(s);
    expect(s.match!.def.id).toBe("test-salon-any");
    expect(s.match!.intro).toMatchObject({ step: "think", later: true });
  });
});

describe("the Soirée's winner", () => {
  const play = (rankings: number[][][], n = 4) => {
    let s = must(salon(n, rankings.length === 1 ? "single" : rankings.length === 5 ? "five" : "three"), { type: "start", guest: "g0" });
    rankings.forEach((r, i) => {
      s = finishWith(s, r);
      if (i < rankings.length - 1) s = endBreak(s);
    });
    return s;
  };

  it("goes to the guest with the most points", () => {
    const s = play([[[2], [0], [1], [3]], [[2], [1], [0], [3]], [[0], [2], [1], [3]]]);
    expect(s.phase).toBe("ended");
    expect(series(s).soiree!.winners).toEqual(["g2"]);
  });

  it("breaks equal points by more 1st places", () => {
    const s = play([[[0], [1], [2], [3]], [[1], [2], [3], [0]], [[0], [3], [1], [2]]]);
    // g0: 3+0+3 = 6 with two firsts; g1: 2+3+1 = 6 with one.
    expect(series(s).soiree!.points).toMatchObject({ g0: 6, g1: 6 });
    expect(series(s).soiree!.winners).toEqual(["g0"]);
  });

  it("then by more 2nd places, and so on", () => {
    const s = play([[[0], [2], [1], [3]], [[1], [0], [2], [3]], [[3], [2], [1], [0]]]);
    // g0, g1 and g2 all score 5; g0 and g1 have a first each and g2 none; g0 has a 2nd and g1 none.
    expect(series(s).soiree!.points).toMatchObject({ g0: 5, g1: 5, g2: 5 });
    expect(series(s).soiree!.winners).toEqual(["g0"]);
  });

  it("is shared by every guest still level on points and places, and every guest sees them named", () => {
    const s = play([[[0], [1], [2], [3]], [[1], [0], [2], [3]], [[0, 1], [2], [3]]]);
    // g0 and g1 score 3+2+3 and 2+3+3 = 8, with two firsts each.
    expect(s.phase).toBe("ended");
    expect([...series(s).soiree!.winners].sort()).toEqual(["g0", "g1"]);
    expect(series(s, "g3").soiree!.winners).toEqual(series(s).soiree!.winners);
  });
});

describe("the break and the end screen", () => {
  it("opens the break on the unmasking, with the Soirée score and the next match", () => {
    let s = must(salon(4), { type: "start", guest: "g0" });
    s = finishWith(s, [[1], [0], [2], [3]]);
    const v = viewFor(s, "g2") as Extract<GuestView, { phase: "break" }>;
    expect(v.phase).toBe("break");
    expect(v.match.ranking).toEqual([["g1"], ["g0"], ["g2"], ["g3"]]);
    expect(v.series!.soiree!.points).toEqual({ g1: 3, g0: 2, g2: 1, g3: 0 });
    expect(v.next.name).toBeTruthy();
  });

  it("ends on the last unmasking, the winner, the Soirée score and every match's Ranking", () => {
    let s = must(salon(3), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1], [2]]);
    s = finishWith(endBreak(s), [[0], [2], [1]]);
    s = finishWith(endBreak(s), [[1], [0], [2]]);
    const v = viewFor(s, "g2") as Extract<GuestView, { phase: "ended" }>;
    expect(v.match!.ranking).toEqual([["g1"], ["g0"], ["g2"]]);
    expect(v.series!.soiree).toMatchObject({
      points: { g0: 5, g1: 3, g2: 1 },
      winners: ["g0"],
      rankings: [
        { ranking: [["g0"], ["g1"], ["g2"]] },
        { ranking: [["g0"], ["g2"], ["g1"]] },
        { ranking: [["g1"], ["g0"], ["g2"]] },
      ],
    });
  });

  it("carries the points each place of a Ranking scored on the view, a shared place scoring the best it covers", () => {
    let s = must(salon(5), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1, 2], [3], [4]]);
    const v = viewFor(s, "g4") as Extract<GuestView, { phase: "break" }>;
    expect(v.series!.soiree!.rankings[0]!.points).toEqual([4, 3, 1, 0]);
  });

  it("names no winner when the Host ends the game early", () => {
    let s = must(salon(3), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1], [2]]);
    s = must(s, { type: "endGame", guest: "g0" }, 400);
    expect(series(s).soiree!.winners).toEqual([]);
  });

  it("starts a new Soirée at nothing on Rematch, keeping the length", () => {
    let s = must(salon(3, "single"), { type: "start", guest: "g0" });
    s = finishWith(s, [[0], [1], [2]]);
    for (const g of ids(3)) s = must(s, { type: "rematch", guest: g }, 500);
    expect(s.phase).toBe("match");
    expect(series(s).soiree).toMatchObject({ points: { g0: 0, g1: 0, g2: 0 }, rankings: [], winners: [] });
    expect(s.soireeLength).toBe("single");
  });
});

describe("a Salon saved before the Soirée score existed", () => {
  it("scores its next finished match once the stored state is normalised", () => {
    let s = must(salon(3), { type: "start", guest: "g0" });
    const { soiree: _, ...old } = s.series!;
    s = normalizeState({ ...s, series: old });
    s = finishWith(s, [[0], [1], [2]]);
    expect(series(s).soiree!.points).toEqual({ g0: 2, g1: 1, g2: 0 });
  });
});
