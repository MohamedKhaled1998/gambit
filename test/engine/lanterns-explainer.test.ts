import { describe, expect, it } from "vitest";
import { THE_LANTERNS } from "../../src/content/lanterns";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { nextDeadline, viewFor } from "../../src/engine/game";
import { checkGarland } from "../../src/engine/lanterns/garland";
import { CUES, cuesBetween } from "../../src/shared/sound";
import type { GameState, GuestView, LanternsView } from "../../src/shared/types";
import { foyerWith, intoPlay, must } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const lanternsSeed = () => {
  for (let seed = 1; seed < 400; seed++) if (match(started(seed)).name === "The Lanterns") return seed;
  throw new Error("no seed draws The Lanterns first");
};
const onlyLanterns = (length: "single" | "bestOfThree" = "bestOfThree") => {
  let s = must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-lanterns"] }, 0);
  if (length === "single") s = must(s, { type: "setSeriesLength", guest: "g0", length }, 0);
  return must(s, { type: "start", guest: "g0" }, T0);
};
const lanternsView = (s: GameState, g: string): LanternsView => {
  const v = match(s, g).view;
  if (v?.type !== "lanterns") throw new Error("not at a Lanterns Showing");
  return v;
};

/**
 * Plays the Lanterns match now running with scripted guests from `now`: both seal the given Garlands, then at every
 * play the guest to play shows their leftmost unshown Lantern, and the clock carries each result into the next
 * Showing. Returns the state once the match has ended, and the time.
 */
function playLanterns(state: GameState, garlands: Record<"g0" | "g1", number[]>, now: number): [GameState, number] {
  let s = intoPlay(state, now);
  let at = now;
  for (const g of ["g0", "g1"] as const) s = must(s, { type: "sealGarland", guest: g, fortunes: garlands[g] }, at);
  for (let i = 0; i < 100 && s.phase === "match" && s.match?.def.id === THE_LANTERNS.id && !s.match.intro; i++) {
    const v = lanternsView(s, "g0");
    if (v.play === "result") {
      at = nextDeadline(s)!;
      s = must(s, { type: "tick" }, at);
      continue;
    }
    const guest = v.play === "lead" ? v.leader! : v.leader === "g0" ? "g1" : "g0";
    const shown = lanternsView(s, guest).shown;
    const leftmost = THE_LANTERNS.glows.findIndex((_, i) => !shown.includes(i));
    s = must(s, { type: "show", guest, lantern: leftmost }, ++at);
  }
  return [s, at];
}

describe("The Lanterns in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Lanterns");
    expect(entryProblems(THE_LANTERNS)).toEqual([]);
  });

  it("holds the settings of the match library as data", () => {
    expect(THE_LANTERNS).toMatchObject({
      id: "the-lanterns",
      type: "lanterns",
      kind: "duel",
      guestCounts: [2],
      glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
      fortunes: { min: 0, max: 9 },
      copies: 2,
      total: 30,
      buildSeconds: 180,
      playSeconds: 20,
      resultSeconds: 3,
      showings: 7,
      thinkSeconds: { first: 90, later: 30 },
    });
  });

  it("speaks Arabic with the Arabic glossary's words", () => {
    const ar = THE_LANTERNS.translations!.ar!;
    expect(ar.name).toBe("الفوانيس");
    const text = [ar.rulesSummary, ar.rulesCard.goal, ...ar.rulesCard.play, ...ar.rulesCard.win, ...ar.rulesCard.limits, THE_LANTERNS.explainer.script.ar!].join(" ");
    for (const word of ["فانوس", "إكليل", "نصيب", "عرض", "وهج"]) expect(text).toContain(word);
  });

  it("is drawn by a series among the allowed matches, and only when allowed", () => {
    expect(lanternsSeed()).toBeGreaterThan(0);
    expect(match(onlyLanterns()).name).toBe("The Lanterns");
  });
});

describe("The Lanterns' explainer video and think time", () => {
  const explainerMs = THE_LANTERNS.explainer.durationSeconds * 1000;

  it("lasts 45 to 60 s", () => {
    expect(explainerMs).toBeGreaterThanOrEqual(45_000);
    expect(explainerMs).toBeLessThanOrEqual(60_000);
  });

  it("opens the first play with the explainer video, then 90 s of think time, then the building step", () => {
    const s = onlyLanterns();
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + explainerMs });
    expect(match(must(s, { type: "tick" }, T0 + explainerMs)).intro).toMatchObject({ step: "think", deadline: T0 + explainerMs + 90_000 });
    expect(lanternsView(intoPlay(s, 5_000), "g0")).toMatchObject({ step: "building", deadline: 5_000 + 180_000 });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain(`en/${THE_LANTERNS.explainer.video}`);
    expect(lines).toContain(`ar/${THE_LANTERNS.explainer.video}`);
  });
});

describe("The Lanterns in a best of three", () => {
  const RISING = [0, 1, 3, 4, 5, 8, 9];
  const LOW = [0, 0, 1, 1, 2, 2, 3];

  it("plays to a win, replays a tie with fresh Garlands and 30 s of think time, and never teaches it twice", () => {
    for (const g of [RISING, LOW]) expect(checkGarland(THE_LANTERNS, g)).toEqual({ ok: true });
    let s = onlyLanterns();
    // Equal Garlands shown in the same order: every Showing is Even, and the match is a tie.
    let at: number;
    [s, at] = playLanterns(s, { g0: RISING, g1: RISING }, 5_000);
    expect(s.phase).toBe("match");
    expect(match(s).tied).toMatchObject({ matchId: "the-lanterns", result: { tie: true } });
    expect(s.match!.intro).toMatchObject({ step: "think", later: true });
    expect(s.deadline).toBe(at + 30_000);
    expect(match(s).view).toBeNull();
    s = intoPlay(s, at + 1);
    expect(lanternsView(s, "g0")).toMatchObject({ step: "building", garland: [null, null, null, null, null, null, null], sealed: false });
    // g0's higher Garland wins the replay, which counts.
    [s, at] = playLanterns(s, { g0: RISING, g1: LOW }, at + 2);
    expect(s.phase).toBe("break");
    const v = viewFor(s, "g1") as Extract<GuestView, { phase: "break" }>;
    expect(v.series!.wins).toEqual({ g0: 1, g1: 0 });
    expect(v.match.lanterns).toMatchObject({ type: "lanterns", winner: "g0" });
    // The next match is The Lanterns again, taught with think time only.
    at = nextDeadline(s)!;
    s = must(s, { type: "tick" }, at);
    expect(s.match!.intro).toMatchObject({ step: "think", later: true });
    [s] = playLanterns(s, { g0: RISING, g1: LOW }, at + 1);
    expect(s.phase).toBe("ended");
    expect((viewFor(s, "g0") as Extract<GuestView, { phase: "ended" }>).series).toMatchObject({ winner: "g0", wins: { g0: 2, g1: 0 } });
  });
});

describe("The Lanterns' shared cues", () => {
  it("plays one public cue when a Lantern is shown and one when both Fortunes are revealed, the same for both guests", () => {
    let s = intoPlay(onlyLanterns(), 5_000);
    for (const g of ["g0", "g1"]) s = must(s, { type: "sealGarland", guest: g, fortunes: [0, 1, 3, 4, 5, 8, 9] }, 5_001);
    const leader = lanternsView(s, "g0").leader!;
    const follower = leader === "g0" ? "g1" : "g0";
    const led = must(s, { type: "show", guest: leader, lantern: 0 }, 5_002);
    const answered = must(led, { type: "show", guest: follower, lantern: 6 }, 5_003);
    for (const g of ["g0", "g1"]) {
      expect(cuesBetween(viewFor(s, g), viewFor(led, g)!)).toEqual(["lanterns-show"]);
      expect(cuesBetween(viewFor(led, g), viewFor(answered, g)!)).toEqual(["lanterns-show", "lanterns-reveal"]);
      expect(cuesBetween(viewFor(answered, g), viewFor(answered, g)!)).toEqual([]);
    }
    expect(CUES["lanterns-show"]).toMatchObject({ kind: "public" });
    expect(CUES["lanterns-reveal"]).toMatchObject({ kind: "public" });
  });
});
