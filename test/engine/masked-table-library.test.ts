import { describe, expect, it } from "vitest";
import { THE_MASKED_TABLE } from "../../src/content/masked-hand";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { apply, viewFor } from "../../src/engine/game";
import { MASKED_TABLE_SETTINGS, targetFor } from "../../src/engine/masked-hand/deal";
import { handOf } from "../../src/engine/masked-hand/hands";
import type { GameState, GuestView } from "../../src/shared/types";
import { must } from "./sim";
import { newGame } from "../../src/engine/game";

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
    expect(entryProblems({ ...THE_MASKED_TABLE, prelude: THE_MASKED_TABLE.prelude.map((b) => ({ seconds: b.seconds, caption: b.caption })) })).toContain("Prelude pictures");
  });

  it("passes the entry check at 3, 4, 5 and 6 guests", () => {
    for (const n of [3, 4, 5, 6]) expect(entryProblems({ ...THE_MASKED_TABLE, guestCounts: [n] }), `${n}`).toEqual([]);
  });

  it("is drawn by a Soirée of 3 to 6 guests and never by one of 7 or 8", () => {
    for (const n of [3, 4, 5, 6]) expect(drawn(n)).toContain("The Masked Table");
    for (const n of [7, 8]) {
      expect(apply(salon(n), { type: "start", guest: "g0" }, T0)).toMatchObject({ ok: false, reason: "no allowed match fits these guests" });
    }
  });

  it("is not drawn by a Duel", () => {
    expect(LIBRARY.filter((m) => m.kind === "duel")).not.toContain(THE_MASKED_TABLE);
  });

  it("holds the Rules card with targets, ranks, Accusation, tie-breaks, Ranking, timings and raise limit", () => {
    const c = THE_MASKED_TABLE.rulesCard as unknown as { goal: string; play: string[]; win: string[]; limits: string[] };
    const card = [c.goal, ...c.play, ...c.win, ...c.limits].join("\n");
    for (const t of [90, 80, 75, 72].map(String)) expect(card).toContain(t);
    for (const w of ["Four of a kind", "Accusation", "Ranking", "20 s", "4 raises", "safe", "out", "Gift", "last"]) expect(card.toLowerCase(), w).toContain(w.toLowerCase());
    expect(THE_MASKED_TABLE.rulesSummary).toContain("Reach the Target to become Safe");
    expect([3, 4, 5, 6].map((n) => targetFor(THE_MASKED_TABLE, n))).toEqual([90, 80, 75, 72]);
  });
});

describe("The Masked Table's Prelude", () => {
  it("is played by Ana, Ben, Cleo and Dev, in the order of the outline, one picture per beat", () => {
    const said = THE_MASKED_TABLE.prelude.map((b) => b.caption.toLowerCase());
    const at = (re: RegExp) => said.findIndex((c) => re.test(c));
    const order = [/one to ten|1 to 10/, /best five of|best five/, /no checking/, /accus/, /showdown/, /target/, /out of chips|runs? dry|you're out|is out/, /worked example/].map(at);
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const n of ["Ana", "Ben", "Cleo", "Dev"]) expect(said.join(" ")).toContain(n.toLowerCase());
    for (const b of THE_MASKED_TABLE.prelude) expect(b.maskedHand).toBeTruthy();
  });

  it("plays about two minutes", () => {
    const ms = THE_MASKED_TABLE.prelude.reduce((n, b) => n + b.seconds, 0) * 1000;
    expect(ms).toBeGreaterThanOrEqual(90_000);
    expect(ms).toBeLessThanOrEqual(300_000);
  });

  it("builds a four-seat picture of the engine's view, with Dev's hidden cards shown only at the showdown", () => {
    let s = must(salon(4), { type: "setAllowedMatches", guest: "g0", matches: ["the-masked-table"] }, 0);
    s = must(s, { type: "start", guest: "g0" }, T0);
    const p = match(s).intro!.prelude!;
    expect(p.maskedHands).toHaveLength(p.beats.length);
    for (const v of p.maskedHands) {
      expect(Object.keys(v.stacks)).toEqual(["ana", "ben", "cleo", "dev"]);
      expect(v.target).toBe(80);
      if (v.step !== "showdown") expect(v.shown).toBeNull();
    }
  });

  it("puts narration for every beat in the narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    THE_MASKED_TABLE.prelude.forEach((_, i) => expect(lines).toContain(`prelude-the-masked-table-${i + 1}`));
  });
});

describe("The Masked Table's worked example", () => {
  it("agrees with the rules: hands, pot, Gift and chips", () => {
    const show = THE_MASKED_TABLE.prelude.map((b) => b.maskedHand!).find((p) => p.step === "showdown")!;
    expect(show.shown).toEqual({ ana: [9, 9], ben: [7, 8], cleo: [10, 2] });
    expect(handOf([9, 9, 9, 10, 6])).toMatchObject({ rank: "three-of-a-kind" });
    expect(handOf([6, 7, 8, 9, 10])).toMatchObject({ rank: "straight", numbers: [10] });
    expect(handOf([10, 10, 2, 9, 6])).toMatchObject({ rank: "pair" });
    expect(show.accused).toEqual({ ana: false, ben: true, cleo: true, dev: false });
    // 22 + 8×3 = 46 in the pot; Ana's 91 = 46 + her 45 left, safe at 80, Gift 11.
    expect(show.pot).toBe(46);
    expect(show.stacks.ana! + show.pot).toBe(91);
    expect("workedExample" in THE_MASKED_TABLE).toBe(false);
  });
});
