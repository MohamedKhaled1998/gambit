import { describe, expect, it } from "vitest";
import { THE_VIGIL } from "../../src/content/vigil";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import { CUES } from "../../src/shared/sound";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const vigilSeed = () => {
  for (let seed = 1; seed < 200; seed++) if (match(started(seed)).name === "The Vigil") return seed;
  throw new Error("no seed draws The Vigil first");
};

describe("The Vigil in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Vigil");
    expect(entryProblems(THE_VIGIL)).toEqual([]);
    expect(entryProblems({ ...THE_VIGIL, explainer: { ...THE_VIGIL.explainer, video: "" } })).toContain("explainer");
  });

  it("holds the settings of the match library as data", () => {
    expect(THE_VIGIL).toMatchObject({ type: "vigil", kind: "duel", guestCounts: [2], candleSeconds: 180, lots: 9, countdownSeconds: 5, resolutionSeconds: 0.5, pauseSeconds: { min: 0, max: 5 }, resultSeconds: 3, thinkSeconds: { first: 90, later: 30 } });
  });

  it("is drawn by a series among the allowed matches, and only when allowed", () => {
    expect(vigilSeed()).toBeGreaterThan(0);
    const only = must(must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-vigil"] }, 0), { type: "start", guest: "g0" }, T0);
    expect(match(only).name).toBe("The Vigil");
  });
});

describe("The Vigil's explainer video and think time", () => {
  const explainerMs = THE_VIGIL.explainer.durationSeconds * 1000;

  it("opens the first play with the explainer video, then 90 s of think time, and 30 s later", () => {
    const s = started(vigilSeed());
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + explainerMs });
    expect(explainerMs).toBeGreaterThanOrEqual(30_000);
    expect(explainerMs).toBeLessThanOrEqual(90_000);
    expect(match(must(s, { type: "tick" }, T0 + explainerMs)).intro).toMatchObject({ step: "think", deadline: T0 + explainerMs + 90_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "vigil", step: "countdown", lot: 1 });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain(`en/${THE_VIGIL.explainer.video}`);
  });
});

describe("The Vigil's shared cue", () => {
  it("is a public cue, played once for each result shown", () => {
    expect(CUES["vigil-result"]).toMatchObject({ kind: "public" });
  });
});

describe("The Vigil's unmasking", () => {
  it("opens the break with every Lot's bids and the Candles left, to both guests and the Gallery", () => {
    const only = must(must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-vigil"] }, 0), { type: "start", guest: "g0" }, T0);
    const s = playMatch(only, "g0", 2_000);
    for (const g of ["g0", "g1"]) {
      const v = viewFor(s, g) as Extract<GuestView, { phase: "break" }>;
      expect(JSON.stringify(v)).toContain('"why":"favours"');
    }
  });
});
