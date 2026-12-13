import { describe, expect, it } from "vitest";
import { THE_BRIM } from "../../src/content/brim";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import { BRIM_SETTINGS } from "../../src/engine/brim/deal";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const only = (seed = 3) => must(must(foyerWith(2, seed), { type: "setAllowedMatches", guest: "g0", matches: ["the-brim"] }, 0), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;

describe("The Brim in the library", () => {
  it("is in the library and passes the entry checks, with no worked example", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Brim");
    expect(entryProblems(THE_BRIM)).toEqual([]);
    expect(THE_BRIM).not.toHaveProperty("workedExample");
  });

  it("holds the settings of the match library as data", () => {
    expect(THE_BRIM).toMatchObject({ type: "brim", kind: "duel", guestCounts: [2], thinkSeconds: { first: 120, later: 30 }, ...BRIM_SETTINGS });
  });

  it("speaks the Arabic glossary's words", () => {
    const ar = THE_BRIM.translations!.ar!;
    expect(ar.name).toBe("الحافّة");
    const text = [ar.rulesSummary, ...ar.rulesCard.play, ...ar.rulesCard.win].join(" ");
    for (const word of ["كأس", "الاختيار", "اسكب", "اكتفِ", "فيض", "تعبئة"]) expect(text, word).toContain(word);
  });

  it("is drawn by a series among the allowed matches", () => {
    expect(match(only()).name).toBe("The Brim");
    const names = new Set<string>();
    for (let seed = 1; seed < 200; seed++) names.add(match(must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0)).name);
    expect(names).toContain("The Brim");
  });

  it("opens the first play with the explainer video, then 2 minutes of think time", () => {
    const ms = THE_BRIM.explainer.durationSeconds * 1000;
    expect(ms).toBeGreaterThanOrEqual(45_000);
    expect(ms).toBeLessThanOrEqual(60_000);
    const s = only();
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + ms });
    expect(match(must(s, { type: "tick" }, T0 + ms)).intro).toMatchObject({ step: "think", deadline: T0 + ms + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "brim", deal: 1 });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain("en/brim");
    expect(lines).toContain("ar/brim");
  });

  it("opens the break with every Deal's goblets, to both guests", () => {
    const s = playMatch(only(), "g0", 2_000);
    for (const g of ["g0", "g1"]) expect(viewFor(s, g)).toMatchObject({ phase: "break", match: { brim: { type: "brim" } } });
  });
});

describe("The Brim in a series", () => {
  it("takes a guest's Pick, bet and fold through the game's actions", () => {
    const s = intoPlay(only(), 5_000);
    const first = (match(s).view as { first: string }).first;
    const other = first === "g0" ? "g1" : "g0";
    const dealt = must(s, { type: "tick" }, 5_000 + 3_000);
    expect(match(dealt, first).view).toMatchObject({ step: "picking" });
    let picked = must(dealt, { type: "pick", guest: first, card: 0 }, 9_000);
    picked = must(picked, { type: "pick", guest: other, card: 1 }, 9_100);
    expect(match(picked, first).view).toMatchObject({ step: "betting", turn: { guest: first } });
    const bet = must(picked, { type: "bet", guest: first, to: 3 }, 10_000);
    expect(match(bet, other).view).toMatchObject({ turn: { guest: other }, bets: { [first]: 3 } });
    const folded = must(bet, { type: "fold", guest: other }, 11_000);
    expect(match(folded, first).view).toMatchObject({ step: "dealt" });
  });
});

describe("The Brim's view for the table", () => {
  it("counts each goblet's face-down cards and the deck, and says which betting round is open", () => {
    const s = intoPlay(only(), 5_000);
    const first = (match(s).view as { first: string }).first;
    const other = first === "g0" ? "g1" : "g0";
    let p = must(must(s, { type: "tick" }, 8_000), { type: "pick", guest: first, card: 0 }, 9_000);
    expect(match(p, other).view).toMatchObject({ downs: { g0: 3, g1: 3 }, deck: 29, betRound: 1 });
    p = must(p, { type: "pick", guest: other, card: 2 }, 9_100);
    expect(match(p, other).view).toMatchObject({ step: "betting", downs: { g0: 2, g1: 2 }, deck: 29, betRound: 1 });
  });
});
