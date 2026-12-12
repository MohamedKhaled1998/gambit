import { describe, expect, it } from "vitest";
import { THE_WEAVE } from "../../src/content/weave";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const firstName = (s: GameState) => match(s).name;
/** A seed whose series opens on The Weave. */
const weaveSeed = () => {
  for (let seed = 1; seed < 200; seed++) if (firstName(started(seed)) === "The Weave") return seed;
  throw new Error("no seed draws The Weave first");
};

describe("The Weave in the library", () => {
  it("is drawn by a series, and passes the library entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toEqual(["The Cipher", "The Weave", "The Quadrille", "The Vigil", "The Masked Hand", "The Masked Table", "The Candlelit Vigil", "The Lanterns"]);
    expect(entryProblems(THE_WEAVE)).toEqual([]);
  });

  it("is never drawn twice before The Cipher has been drawn, whichever seed", () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = playMatch(started(seed), "g0", 2_000);
      const first = firstName(started(seed));
      expect(s.phase).toBe("break");
      const next = (viewFor(s, "g0") as Extract<GuestView, { phase: "break" }>).next.name;
      expect(next, `seed ${seed}`).not.toBe(first);
      s = must(s, { type: "tick" }, s.deadline!);
      expect(match(s).name).toBe(next);
    }
  });

  it("draws The Weave first for some seeds and The Cipher first for others", () => {
    const names = new Set([...Array(40).keys()].map((i) => firstName(started(i + 1))));
    expect(names).toContain("The Cipher");
    expect(names).toContain("The Weave");
  });
});

describe("The Weave's explainer video and think time", () => {
  const explainerMs = THE_WEAVE.explainer.durationSeconds * 1000;

  it("opens The Weave's first play with the explainer video, then 2 minutes of think time", () => {
    const s = started(weaveSeed());
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + explainerMs });
    expect(explainerMs).toBeGreaterThanOrEqual(30_000);
    expect(explainerMs).toBeLessThanOrEqual(90_000);
    const after = must(s, { type: "tick" }, T0 + explainerMs);
    expect(match(after).intro).toMatchObject({ step: "think", deadline: T0 + explainerMs + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "weave", step: "choose" });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain(`en/${THE_WEAVE.explainer.video}`);
  });
});
