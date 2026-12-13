import { describe, expect, it } from "vitest";
import { THE_BRIMMING_TABLE } from "../../src/content/brim";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { apply, newGame, viewFor } from "../../src/engine/game";
import { BRIMMING_TABLE_SETTINGS } from "../../src/engine/brim/deal";
import type { GameState, GuestView } from "../../src/shared/types";
import { intoPlay, must } from "./sim";

const T0 = 1_000;
const salon = (n: number, seed = 3): GameState => {
  let s = newGame(seed, "salon");
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
};
const match = (s: GameState) => (viewFor(s, "g0") as Extract<GuestView, { phase: "match" }>).match;
const only = (n: number, seed = 3) => must(must(salon(n, seed), { type: "setAllowedMatches", guest: "g0", matches: ["the-brimming-table"] }, 0), { type: "start", guest: "g0" }, T0);

describe("The Brimming Table in the library", () => {
  it("is a Salon entry for 3 to 6 guests on the Brim match type, with the settings of the match library", () => {
    expect(LIBRARY).toContain(THE_BRIMMING_TABLE);
    expect(THE_BRIMMING_TABLE).toMatchObject({ type: "brim", kind: "salon", guestCounts: [3, 4, 5, 6], thinkSeconds: { first: 120, later: 30 }, ...BRIMMING_TABLE_SETTINGS });
    expect(THE_BRIMMING_TABLE).toMatchObject({ deals: 8, outShownSeconds: 3, startingChips: 60, ante: 1, raises: 4, pickSeconds: 15, turnSeconds: 20, refillSeconds: 10 });
    expect(THE_BRIMMING_TABLE).not.toHaveProperty("workedExample");
  });

  it("passes the entry checks at 3, 4, 5 and 6 guests", () => {
    expect(entryProblems(THE_BRIMMING_TABLE)).toEqual([]);
    for (const n of [3, 4, 5, 6]) expect(entryProblems({ ...THE_BRIMMING_TABLE, guestCounts: [n] }), `${n}`).toEqual([]);
  });

  it("is drawn by a Soirée of 3 to 6 guests and never by one of 7 or 8", () => {
    for (const n of [3, 4, 5, 6]) {
      const names = new Set<string>();
      for (let seed = 1; seed < 150; seed++) names.add(match(must(salon(n, seed), { type: "start", guest: "g0" }, T0)).name);
      expect(names, `${n}`).toContain("The Brimming Table");
    }
    for (const n of [7, 8]) {
      const foyer = must(salon(n), { type: "setAllowedMatches", guest: "g0", matches: ["the-brimming-table"] }, 0);
      expect(apply(foyer, { type: "start", guest: "g0" }, T0)).toMatchObject({ ok: false, reason: "no allowed match fits these guests" });
    }
  });

  it("is not drawn by a Duel", () => {
    expect(LIBRARY.filter((m) => m.kind === "duel")).not.toContain(THE_BRIMMING_TABLE);
  });

  it("holds on its Rules card the seats, the cap, going out, the Ranking and the Grace", () => {
    const c = THE_BRIMMING_TABLE.rulesCard;
    const card = [c.goal, ...c.play, ...c.win, ...c.limits].join("\n").toLowerCase();
    for (const w of ["3 to 6", "8 deals", "seat order", "smallest stack", "out", "last", "grace", "4 raises", "15 s", "20 s", "10 s", "left", "ranking"]) expect(card, w).toContain(w);
    expect(THE_BRIMMING_TABLE.rulesSummary.split(/\s+/).length).toBeLessThanOrEqual(30);
  });

  it("speaks the Arabic glossary's words", () => {
    const ar = THE_BRIMMING_TABLE.translations!.ar!;
    expect(ar.name).toBe("الطاولة الطافحة");
    const text = [ar.rulesSummary, ...ar.rulesCard.play, ...ar.rulesCard.win].join(" ");
    for (const word of ["كأس", "الاختيار", "اسكب", "اكتفِ", "فاض", "تعبئة", "خارج"]) expect(text, word).toContain(word);
  });

  it("opens the first play with its explainer video, then 2 minutes of think time, then play with every guest dealt in", () => {
    const ms = THE_BRIMMING_TABLE.explainer.durationSeconds * 1000;
    expect(ms).toBeGreaterThanOrEqual(30_000);
    expect(ms).toBeLessThanOrEqual(90_000);
    const s = only(5);
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + ms });
    expect(match(must(s, { type: "tick" }, T0 + ms)).intro).toMatchObject({ step: "think", deadline: T0 + ms + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "brim", deal: 1, deals: 8 });
    expect(THE_BRIMMING_TABLE.explainer.script.en).not.toMatch(/\b(Ana|Ben|Cleo|Dev|worked example)\b/i);
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain("en/brimming-table");
    expect(lines).toContain("ar/brimming-table");
  });
});
