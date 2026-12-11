import { describe, expect, it } from "vitest";
import { THE_MASKED_HAND } from "../../src/content/masked-hand";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import { MASKED_HAND_SETTINGS } from "../../src/engine/masked-hand/deal";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const only = (seed = 3) => must(must(foyerWith(2, seed), { type: "setAllowedMatches", guest: "g0", matches: ["the-masked-hand"] }, 0), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;

describe("The Masked Hand in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Masked Hand");
    expect(entryProblems(THE_MASKED_HAND)).toEqual([]);
    expect(entryProblems({ ...THE_MASKED_HAND, explainer: { ...THE_MASKED_HAND.explainer, script: { en: "" } } })).toContain("explainer");
  });

  it("holds the settings of the match library as data", () => {
    expect(THE_MASKED_HAND).toMatchObject({ type: "maskedHand", kind: "duel", guestCounts: [2], thinkSeconds: { first: 120, later: 30 }, ...MASKED_HAND_SETTINGS });
  });

  it("is drawn by a series among the allowed matches", () => {
    expect(match(only()).name).toBe("The Masked Hand");
    const names = new Set<string>();
    for (let seed = 1; seed < 200; seed++) names.add(match(must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0)).name);
    expect(names).toContain("The Masked Hand");
  });

  it("opens the first play with the explainer video, then 2 minutes of think time", () => {
    const ms = THE_MASKED_HAND.explainer.durationSeconds * 1000;
    expect(ms).toBeGreaterThanOrEqual(30_000);
    expect(ms).toBeLessThanOrEqual(90_000);
    const s = only();
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + ms });
    expect(match(must(s, { type: "tick" }, T0 + ms)).intro).toMatchObject({ step: "think", deadline: T0 + ms + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "maskedHand", deal: 1 });
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain(`en/${THE_MASKED_HAND.explainer.video}`);
  });
});

describe("The Masked Hand's unmasking", () => {
  it("opens the break with every Deal's cards, to both guests", () => {
    const s = playMatch(only(), "g0", 2_000);
    for (const g of ["g0", "g1"]) expect(viewFor(s, g)).toMatchObject({ phase: "break", match: { maskedHand: { type: "maskedHand", why: "chips" } } });
  });
});

describe("The Masked Hand in a series", () => {
  it("takes a guest's bet, fold and Accusation through the game's actions", () => {
    const s = intoPlay(only(), 5_000);
    const first = (match(s).view as { first: string }).first;
    const other = first === "g0" ? "g1" : "g0";
    const dealt = must(s, { type: "tick" }, 5_000 + 3_000);
    expect(match(dealt, first).view).toMatchObject({ step: "betting", turn: { guest: first } });
    const bet = must(dealt, { type: "bet", guest: first, to: 3 }, 9_000);
    expect(match(bet, other).view).toMatchObject({ turn: { guest: other }, bets: { [first]: 3 } });
    const folded = must(bet, { type: "fold", guest: other }, 10_000);
    expect(match(folded, first).view).toMatchObject({ past: [{ winners: [first] }] });
  });
});
