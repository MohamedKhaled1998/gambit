import { describe, expect, it } from "vitest";
import { THE_MASKED_TABLE } from "../../src/content/masked-hand";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { apply, newGame, viewFor } from "../../src/engine/game";
import { MASKED_TABLE_SETTINGS, targetFor } from "../../src/engine/masked-hand/deal";
import type { GameState, GuestView } from "../../src/shared/types";
import { must } from "./sim";

const T0 = 1_000;
const salon = (n: number, seed = 3): GameState => {
  let s = newGame(seed, "salon");
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
};
const match = (s: GameState) => (viewFor(s, "g0") as Extract<GuestView, { phase: "match" }>).match;
const drawn = (n: number) => {
  const names = new Set<string>();
  for (let seed = 1; seed < 150; seed++) names.add(match(must(salon(n, seed), { type: "start", guest: "g0" }, T0)).name);
  return names;
};

describe("The Masked Table in the library", () => {
  it("is a Salon entry for 3 to 6 guests that passes the entry checks", () => {
    expect(LIBRARY).toContain(THE_MASKED_TABLE);
    expect(THE_MASKED_TABLE).toMatchObject({ type: "maskedHand", kind: "salon", guestCounts: [3, 4, 5, 6], thinkSeconds: { first: 120, later: 30 }, ...MASKED_TABLE_SETTINGS });
    expect(entryProblems(THE_MASKED_TABLE)).toEqual([]);
    expect(entryProblems({ ...THE_MASKED_TABLE, explainer: { ...THE_MASKED_TABLE.explainer, durationSeconds: -1 } })).toContain("explainer");
  });

  it("passes the entry check at 3, 4, 5 and 6 guests", () => {
    for (const n of [3, 4, 5, 6]) expect(entryProblems({ ...THE_MASKED_TABLE, guestCounts: [n] }), `${n}`).toEqual([]);
  });

  it("is drawn by a Soirée of 3 to 6 guests and never by one of 7 or 8", () => {
    for (const n of [3, 4, 5, 6]) expect(drawn(n)).toContain("The Masked Table");
    for (const n of [7, 8]) {
      const foyer = must(salon(n), { type: "setAllowedMatches", guest: "g0", matches: ["the-masked-table"] }, 0);
      expect(apply(foyer, { type: "start", guest: "g0" }, T0)).toMatchObject({ ok: false, reason: "no allowed match fits these guests" });
    }
  });

  it("is not drawn by a Duel", () => {
    expect(LIBRARY.filter((m) => m.kind === "duel")).not.toContain(THE_MASKED_TABLE);
  });

  it("holds the Rules card with targets, ranks, Accusation, tie-breaks, Ranking, timings and raise limit", () => {
    const c = THE_MASKED_TABLE.rulesCard;
    const card = [c.goal, ...c.play, ...c.win, ...c.limits].join("\n");
    for (const t of [90, 80, 75, 72].map(String)) expect(card).toContain(t);
    for (const w of ["Four of a kind", "Accusation", "Ranking", "20 s", "4 raises", "safe", "out", "Gift", "last"]) expect(card.toLowerCase(), w).toContain(w.toLowerCase());
    expect(THE_MASKED_TABLE.rulesSummary).toContain("Reach the Target to become Safe");
    expect([3, 4, 5, 6].map((n) => targetFor(THE_MASKED_TABLE, n))).toEqual([90, 80, 75, 72]);
  });
});

describe("The Masked Table's explainer video", () => {
  it("opens a 4-guest match with the explainer video intro and no demo guests", () => {
    let s = must(salon(4), { type: "setAllowedMatches", guest: "g0", matches: ["the-masked-table"] }, 0);
    s = must(s, { type: "start", guest: "g0" }, T0);
    const ms = THE_MASKED_TABLE.explainer.durationSeconds * 1000;
    expect(ms).toBeGreaterThanOrEqual(30_000);
    expect(ms).toBeLessThanOrEqual(90_000);
    expect(match(s).intro).toMatchObject({ step: "video", deadline: T0 + ms });
    expect(THE_MASKED_TABLE.explainer.script.en).not.toMatch(/\b(Ana|Ben|Cleo|Dev)\b/i);
  });

  it("puts narration for its explainer video in the per-locale narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain(`en/${THE_MASKED_TABLE.explainer.video}`);
  });
});
