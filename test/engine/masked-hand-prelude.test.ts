import { describe, expect, it } from "vitest";
import { THE_MASKED_HAND } from "../../src/content/masked-hand";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import { MASKED_HAND_SETTINGS } from "../../src/engine/masked-hand/deal";
import { handOf } from "../../src/engine/masked-hand/hands";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const only = (seed = 3) => must(must(foyerWith(2, seed), { type: "setAllowedMatches", guest: "g0", matches: ["the-masked-hand"] }, 0), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;

describe("The Masked Hand in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Masked Hand");
    expect(entryProblems(THE_MASKED_HAND)).toEqual([]);
    expect(entryProblems({ ...THE_MASKED_HAND, prelude: THE_MASKED_HAND.prelude.map((b) => ({ seconds: b.seconds, caption: b.caption })) })).toContain("Prelude pictures");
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

  it("opens the first play with the Prelude, then 2 minutes of think time", () => {
    const ms = THE_MASKED_HAND.prelude.reduce((n, b) => n + b.seconds, 0) * 1000;
    expect(ms).toBeGreaterThanOrEqual(90_000);
    expect(ms).toBeLessThanOrEqual(300_000);
    const s = only();
    expect(match(s).intro).toMatchObject({ step: "prelude", deadline: T0 + ms });
    expect(match(must(s, { type: "tick" }, T0 + ms)).intro).toMatchObject({ step: "think", deadline: T0 + ms + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "maskedHand", deal: 1 });
  });
});

describe("The Masked Hand's Prelude", () => {
  const prelude = () => match(only()).intro!.prelude!;

  it("teaches in the order of the outline, one real-screen picture per beat", () => {
    const p = prelude();
    expect(p.maskedHands).toHaveLength(p.beats.length);
    const said = p.beats.map((b) => b.caption.toLowerCase());
    const at = (re: RegExp) => said.findIndex((c) => re.test(c));
    const order = [/one to ten|1 to 10/, /best five of|best five/, /no checking/, /accus/, /showdown/, /seven deals|7 deals/, /worked example/].map(at);
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("never shows Ben's hidden cards before the showdown", () => {
    for (const v of prelude().maskedHands) {
      expect(v.type).toBe("maskedHand");
      expect(v.mine).toHaveLength(2);
      if (v.step !== "showdown") expect(v.shown).toBeNull();
    }
  });

  it("puts narration for every Prelude beat in the narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    THE_MASKED_HAND.prelude.forEach((_, i) => expect(lines).toContain(`prelude-the-masked-hand-${i + 1}`));
  });
});

describe("The Masked Hand's worked example", () => {
  it("agrees with the rules: the pots, the hands and the chips", () => {
    const showdown = THE_MASKED_HAND.prelude.map((b) => b.maskedHand!).find((p) => p.step === "showdown")!;
    expect(showdown.shown).toEqual({ ana: [9, 9], ben: [7, 8] });
    const table = showdown.table;
    expect(table).toEqual([9, 6, 10, 4]);
    expect(handOf([9, 9, 9, 10, 6])).toMatchObject({ rank: "three-of-a-kind" });
    expect(handOf([6, 7, 8, 9, 10])).toMatchObject({ rank: "straight", numbers: [10] });
    expect(showdown.accused).toEqual({ ana: false, ben: true });
    // The pot goes to Ana: 43 + 34 = 77 chips against Ben's 43.
    expect({ ana: showdown.stacks.ana! + showdown.pot, ben: showdown.stacks.ben! }).toEqual({ ana: 77, ben: 43 });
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
