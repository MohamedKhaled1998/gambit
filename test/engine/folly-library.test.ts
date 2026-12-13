import { describe, expect, it } from "vitest";
import { THE_FOLLY } from "../../src/content/folly";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { FOLLY_SETTINGS } from "../../src/engine/folly/boards";
import { viewFor } from "../../src/engine/game";
import { ar } from "../../src/i18n/ar";
import { en } from "../../src/i18n/en";
import { CUES, cuesBetween } from "../../src/shared/sound";
import type { FollyMove, GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const only = (seed = 3) =>
  must(must(foyerWith(2, seed), { type: "setAllowedMatches", guest: "g0", matches: ["the-folly"] }, 0), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;

describe("The Folly in the library", () => {
  it("is in the library and passes the entry checks, with no worked example in the Rules card", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Folly");
    expect(entryProblems(THE_FOLLY)).toEqual([]);
    expect(THE_FOLLY).not.toHaveProperty("workedExample");
    expect(THE_FOLLY.rulesCard.play.join(" ")).not.toMatch(/25/);
  });

  it("holds the settings of the match library as data", () => {
    expect(THE_FOLLY).toMatchObject({
      id: "the-folly",
      type: "folly",
      kind: "duel",
      guestCounts: [2],
      thinkSeconds: { first: 120, later: 30 },
      ...FOLLY_SETTINGS,
    });
  });

  it("speaks the Arabic glossary's words, uses Western digits, and wraps math in isolates", () => {
    const ar = THE_FOLLY.translations!.ar!;
    expect(ar.name).toBe("النزوة");
    const text = [ar.rulesSummary, ar.rulesCard.goal, ...ar.rulesCard.play, ...ar.rulesCard.win, ...ar.rulesCard.limits, ar.name].join(" ");
    for (const word of ["النزوة", "التكليف", "تعهّد", "المناقصة", "البنّاء", "حجر الذروة", "طوبة", "القاعدة", "أوراق الغار"]) {
      expect(text, word).toContain(word);
    }
    const arExplainer = THE_FOLLY.explainer.script.ar ?? "";
    expect(arExplainer).toContain("طريقة الدار");
    expect(text + " " + arExplainer).toMatch(/\u2066[^\u2069]+\u2069/);
    expect(text + " " + arExplainer).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("teaches the 25 / height-4 tower demonstration anonymously in a 45–75 s explainer", () => {
    const dur = THE_FOLLY.explainer.durationSeconds;
    expect(dur).toBeGreaterThanOrEqual(45);
    expect(dur).toBeLessThanOrEqual(75);
    expect(THE_FOLLY.explainer.video).toBe("folly");
    expect(THE_FOLLY.explainer.script.en).toContain("twenty-five");
    expect(THE_FOLLY.explainer.script.en).toContain("times three");
    expect(THE_FOLLY.explainer.script.en).toContain("plus seven");
    expect(THE_FOLLY.explainer.script.en).not.toMatch(/\b(Ana|Ben|Cleo|Dev|player|opponent|worked example)\b/i);
  });

  it("orders Explainer beats 1–4 as board, reading top-down (× before + and −), valid tower, then lift and flip", () => {
    const cues = THE_FOLLY.explainer.captions.en;
    expect(cues.length).toBeGreaterThanOrEqual(4);
    expect(cues[0]!.text).toMatch(/four Plinths.*Capstones.*Bricks/i);
    expect(cues[1]!.text).toMatch(/from the top down.*multiplying before adding or subtracting/i);
    expect(cues[2]!.text).toMatch(/valid tower.*Capstone on top.*Bricks below/i);
    expect(cues[3]!.text).toMatch(/lifts.*flips/i);
  });

  it("is drawn by a series among the allowed matches", () => {
    expect(match(only()).name).toBe("The Folly");
    const names = new Set<string>();
    for (let seed = 1; seed < 250; seed++) names.add(match(must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0)).name);
    expect(names).toContain("The Folly");
  });

  it("opens the first play with the explainer video, then 2 minutes of think time", () => {
    const ms = THE_FOLLY.explainer.durationSeconds * 1000;
    const s = only();
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + ms });
    expect(match(must(s, { type: "tick" }, T0 + ms)).intro).toMatchObject({ step: "think", deadline: T0 + ms + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "folly", commissionNumber: 1 });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain("en/folly");
    expect(lines).toContain("ar/folly");
  });

  it("opens the break with every Commission and its house's way in the unmasking", () => {
    const s = playMatch(only(), "g0", 2_000);
    for (const g of ["g0", "g1"]) {
      const v = viewFor(s, g) as Extract<GuestView, { phase: "break" }>;
      expect(v.phase).toBe("break");
      expect(v.match.folly?.type).toBe("folly");
      expect(v.match.folly?.commissions.length).toBeGreaterThan(0);
    }
  });
});

describe("The Folly's cues", () => {
  const T = 5_000;
  const seeing = (s: GameState) => viewFor(s, "g1") as GuestView;

  it("plays public Undercut, drop clack, and flip turn cues between views", () => {
    for (const id of ["folly-drop", "folly-flip", "folly-undercut"]) {
      expect(CUES[id]).toEqual({ kind: "public", onScreen: false });
    }

    const start = intoPlay(only(), T);
    const pledged = must(start, { type: "pledge", guest: "g0", moves: 5 }, T + 1_000);
    expect(cuesBetween(seeing(start), seeing(pledged))).toEqual(["folly-undercut"]);

    const undercut = must(pledged, { type: "pledge", guest: "g1", moves: 3 }, T + 2_000);
    expect(cuesBetween(seeing(pledged), seeing(undercut))).toEqual(["folly-undercut"]);

    const vBuild = (viewFor(undercut, "g1") as Extract<GuestView, { phase: "match" }>).match.view as Extract<NonNullable<Extract<GuestView, { phase: "match" }>["match"]["view"]>, { type: "folly" }>;
    const plinth = vBuild.board.findIndex((s) => s.length >= 2);
    const liftMove: FollyMove = { type: "lift", from: plinth, to: (plinth + 1) % 4, count: 1 };
    const afterLift = must(undercut, { ...liftMove, guest: "g1" }, T + 3_000);
    expect(cuesBetween(seeing(undercut), seeing(afterLift))).toEqual(["folly-drop"]);

    const vLift = (viewFor(afterLift, "g1") as Extract<GuestView, { phase: "match" }>).match.view as typeof vBuild;
    const flipPlinth = vLift.board.findIndex((s) => s.length >= 2);
    const afterFlip = must(afterLift, { type: "flip", plinth: flipPlinth, count: 2, guest: "g1" }, T + 4_000);
    expect(cuesBetween(seeing(afterLift), seeing(afterFlip))).toEqual(["folly-flip"]);

    const afterUndo = must(afterFlip, { type: "undo", guest: "g1" }, T + 5_000);
    expect(cuesBetween(seeing(afterFlip), seeing(afterUndo))).toEqual([]);
  });
});

describe("The Folly's i18n dictionary", () => {
  it("provides English and Arabic UI keys with Arabic glossary vocabulary", () => {
    const follyKeys = Object.keys(en.ui).filter((k) => k.startsWith("folly."));
    expect(follyKeys.length).toBeGreaterThan(20);
    const arText = follyKeys.map((k) => (ar.ui as Record<string, string>)[k] ?? "").join(" ");
    for (const word of ["التكليف", "تعهّد", "المناقصة", "البنّاء", "القاعدة", "أوراق الغار", "طريقة الدار"]) {
      expect(arText, word).toContain(word);
    }
    expect(en.ui["folly.unmask.masonMovesLabel"]).toBeTruthy();
    expect(en.ui["folly.unmask.noMoves"]).toBeTruthy();
  });
});
