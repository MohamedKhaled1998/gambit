import { describe, expect, it } from "vitest";
import pace from "../../content/narration/pace.json";
import { entryProblems } from "../../src/content/entry-checks";
import { THE_FOLLIES } from "../../src/content/folly";
import { LIBRARY } from "../../src/content/library";
import { narrationScript } from "../../src/content/narration-script";
import { FOLLIES_SETTINGS } from "../../src/engine/folly/boards";
import { apply, newGame, viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const salon = (n: number, seed = 3): GameState => {
  let s = newGame(seed, "salon");
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
};
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const only = (n: number, seed = 3) =>
  must(must(salon(n, seed), { type: "setAllowedMatches", guest: "g0", matches: ["the-follies"] }, 0), { type: "start", guest: "g0" }, T0);

describe("The Follies in the library", () => {
  it("is a Salon entry for 3 to 6 guests on the Folly match type, with the settings of the match library", () => {
    expect(LIBRARY).toContain(THE_FOLLIES);
    expect(THE_FOLLIES).toMatchObject({
      id: "the-follies",
      name: "The Follies",
      type: "folly",
      kind: "salon",
      guestCounts: [3, 4, 5, 6],
      thinkSeconds: { first: 120, later: 30 },
      ...FOLLIES_SETTINGS,
    });
    expect(THE_FOLLIES.laurelsToWin).toBe(5);
    expect(THE_FOLLIES.maxBuiltCommissions).toBe(10);
    expect(THE_FOLLIES).not.toHaveProperty("workedExample");
    expect(THE_FOLLIES.rulesCard.play.join(" ")).not.toMatch(/25/);
  });

  it("passes the entry checks at 3, 4, 5 and 6 guests", () => {
    expect(entryProblems(THE_FOLLIES)).toEqual([]);
    for (const n of [3, 4, 5, 6]) expect(entryProblems({ ...THE_FOLLIES, guestCounts: [n] }), `${n}`).toEqual([]);
  });

  it("is drawn by a Soirée of 3 to 6 guests and never by one of 7 or 8 or a Duel", () => {
    for (const n of [3, 4, 5, 6]) {
      const names = new Set<string>();
      for (let seed = 1; seed < 150; seed++) names.add(match(must(salon(n, seed), { type: "start", guest: "g0" }, T0)).name);
      expect(names, `${n}`).toContain("The Follies");
    }
    for (const n of [7, 8]) {
      const foyer = must(salon(n), { type: "setAllowedMatches", guest: "g0", matches: ["the-follies"] }, 0);
      expect(apply(foyer, { type: "start", guest: "g0" }, T0)).toMatchObject({ ok: false, reason: "no allowed match fits these guests" });
    }
    expect(LIBRARY.filter((m) => m.kind === "duel")).not.toContain(THE_FOLLIES);
  });

  it("holds on its Rules card the seats, Ranking, 5 Laurels, 10 builds, and 5 s Grace", () => {
    const c = THE_FOLLIES.rulesCard;
    const card = [c.goal, ...c.play, ...c.win, ...c.limits].join("\n").toLowerCase();
    for (const w of ["3 to 6", "5 laurels", "10 commissions", "ranking", "5 s grace", "left", "undercut", "90 s", "30 s"]) {
      expect(card, w).toContain(w);
    }
    expect(THE_FOLLIES.rulesSummary.split(/\s+/).length).toBeLessThanOrEqual(30);
    expect(card).not.toMatch(/\b(ana|ben|cleo|dev|player|opponent|worked example)\b/i);
  });

  it("speaks the Arabic glossary's words, uses Western digits, and wraps math in isolates", () => {
    const ar = THE_FOLLIES.translations!.ar!;
    expect(ar.name).toBe("النزوات");
    const text = [ar.rulesSummary, ar.rulesCard.goal, ...ar.rulesCard.play, ...ar.rulesCard.win, ...ar.rulesCard.limits, ar.name].join(" ");
    for (const word of ["النزوات", "التكليف", "تعهّد", "المناقصة", "البنّاء", "حجر الذروة", "طوبة", "القاعدة", "أوراق الغار", "الترتيب"]) {
      expect(text, word).toContain(word);
    }
    const arExplainer = THE_FOLLIES.explainer.script.ar ?? "";
    expect(arExplainer).toContain("طريقة الدار");
    expect(text + " " + arExplainer).toMatch(/\u2066[^\u2069]+\u2069/);
    expect(text + " " + arExplainer).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("teaches the anonymous 4-guest table demonstration, Grace, 5 Laurels / 10 builds, and Ranking in a 45–75 s explainer", () => {
    const dur = THE_FOLLIES.explainer.durationSeconds;
    expect(dur).toBeGreaterThanOrEqual(45);
    expect(dur).toBeLessThanOrEqual(75);
    expect(THE_FOLLIES.explainer.video).toBe("follies");
    expect(THE_FOLLIES.explainer.script.en).toContain("twenty-five");
    expect(THE_FOLLIES.explainer.script.en).toContain("Grace");
    expect(THE_FOLLIES.explainer.script.en).toContain("five Laurels");
    expect(THE_FOLLIES.explainer.script.en).not.toMatch(/\b(Ana|Ben|Cleo|Dev|player|opponent|worked example)\b/i);
    const cues = THE_FOLLIES.explainer.captions.en;
    expect(cues[0]!.text).toMatch(/four Plinths.*Capstones.*Bricks/i);
    expect(cues[1]!.text).toMatch(/from the top down.*multiplying before adding or subtracting/i);
    expect(cues[2]!.text).toMatch(/valid tower.*Capstone on top.*Bricks below/i);
    expect(cues[3]!.text).toMatch(/lifts.*flips/i);
  });

  it("opens the first play with its explainer video, then 2 minutes of think time, and plays cleanly through sim's playMatch", () => {
    const ms = THE_FOLLIES.explainer.durationSeconds * 1000;
    const s = only(5);
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + ms });
    expect(match(must(s, { type: "tick" }, T0 + ms)).intro).toMatchObject({ step: "think", deadline: T0 + ms + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "folly", commissionNumber: 1 });

    const done = playMatch(only(4), "g0", 5_000);
    expect(done.phase).toBe("break");
    const v = viewFor(done, "g0") as Extract<GuestView, { phase: "break" }>;
    expect(v.match.folly?.type).toBe("folly");
    expect(v.match.folly?.laurels.g0).toBeGreaterThanOrEqual(5);
  });

  it("registers narration ids and pace entries for both locales", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain("en/follies");
    expect(lines).toContain("ar/follies");
    for (const id of ["en/follies", "ar/follies"]) {
      expect((pace as Record<string, number>)[id]).toBeGreaterThanOrEqual(0.8);
      expect((pace as Record<string, number>)[id]).toBeLessThanOrEqual(1.2);
    }
  });
});
