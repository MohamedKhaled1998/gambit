import { describe, expect, it } from "vitest";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
/** A seed whose series opens on The Quadrille. */
const quadrilleSeed = () => {
  for (let seed = 1; seed < 200; seed++) if (match(started(seed)).name === "The Quadrille") return seed;
  throw new Error("no seed draws The Quadrille first");
};

describe("The Quadrille in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Quadrille");
    expect(entryProblems(THE_QUADRILLE)).toEqual([]);
    expect(entryProblems({ ...THE_QUADRILLE, explainer: { ...THE_QUADRILLE.explainer, captions: { en: [] } } })).toContain("explainer");
  });

  it("draws three different matches when a series goes to three", () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = started(seed);
      const names = [match(s).name];
      s = playMatch(s, "g0", 2_000);
      const nextAt = s.deadline!;
      s = must(s, { type: "tick" }, nextAt);
      names.push(match(s).name);
      s = playMatch(s, "g1", nextAt + 1_000);
      s = must(s, { type: "tick" }, s.deadline!);
      names.push(match(s).name);
      expect(new Set(names).size, `seed ${seed}: ${names}`).toBe(3);
    }
  });
});

describe("The Quadrille's explainer video and think time", () => {
  const explainerMs = THE_QUADRILLE.explainer.durationSeconds * 1000;

  it("opens the first play with the explainer video, then 2 minutes of think time, and 30 s later", () => {
    const s = started(quadrilleSeed());
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + explainerMs });
    expect(explainerMs).toBeGreaterThanOrEqual(30_000);
    expect(explainerMs).toBeLessThanOrEqual(90_000);
    expect(match(must(s, { type: "tick" }, T0 + explainerMs)).intro).toMatchObject({ step: "think", deadline: T0 + explainerMs + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "quadrille", step: "routine" });
    expect(THE_QUADRILLE.thinkSeconds).toEqual({ first: 120, later: 30 });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain(`en/${THE_QUADRILLE.explainer.video}`);
  });
});
