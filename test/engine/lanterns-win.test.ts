import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import { drawGarland } from "../../src/engine/lanterns/garland";
import type { LanternsAction, LanternsState } from "../../src/engine/lanterns/lanterns";
import type { LanternsDef, LanternsUnmasking, LanternsView } from "../../src/shared/types";

const lanterns = MATCH_TYPES.lanterns as unknown as MatchType<LanternsDef, LanternsState, LanternsAction>;
const G: [string, string] = ["g0", "g1"];
const T0 = 1_000;
const OPEN = 3_000;
const PLAY = 20_000;
const RESULT = 3_000;
/** When the nth Showing's result has held, for guests who miss every play. */
const after = (n: number) => OPEN + n * (2 * PLAY + RESULT);

const DEF: LanternsDef = {
  id: "test-lanterns",
  name: "Test Lanterns",
  type: "lanterns",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "lanterns", durationSeconds: 50, script: { en: "Lanterns." }, captions: { en: [{ startSeconds: 0, endSeconds: 50, text: "Lanterns." }] } },
  thinkSeconds: { first: 90, later: 30 },
  glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
  fortunes: { min: 0, max: 9 },
  copies: 2,
  total: 30,
  buildSeconds: 180,
  playSeconds: 20,
  resultSeconds: 3,
  showings: 7,
};

// Played on the clock alone (each guest's leftmost Lantern every Showing), A against B goes g1 g1 g1 Even Even:
// 3–0 after four Showings with three left, then 3–0 after five with two left.
const A = [0, 1, 3, 4, 5, 8, 9];
const B = [2, 2, 4, 4, 5, 6, 7];
// A against A2 is Even six times, then A's 9 beats A2's 8 in the seventh.
const A2 = [0, 1, 3, 4, 5, 8, 8];

const act = (st: LanternsState, action: LanternsAction, guest: string, now: number): LanternsState => {
  const r = lanterns.apply(st, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const view = (st: LanternsState, guest: string) => lanterns.viewFor(st, guest) as LanternsView;
const other = (g: string) => (g === "g0" ? "g1" : "g0");

/** Both guests seal (g0 `a`, g1 `b`), so the Showings open at OPEN. */
function showings(a = A, b = B, seed = 7): LanternsState {
  let st = lanterns.start(DEF, G, seed, T0).state;
  st = act(st, { type: "sealGarland", fortunes: a }, "g0", 2_000);
  return act(st, { type: "sealGarland", fortunes: b }, "g1", OPEN);
}
/** Runs the clock to `at`, one tick per deadline as the server's alarm would. */
function clockTo(st: LanternsState, at: number): LanternsState {
  let s = st;
  while (lanterns.nextDeadline(s) !== null && lanterns.nextDeadline(s)! <= at) s = lanterns.tick(s, lanterns.nextDeadline(s)!);
  return s;
}

describe("Winning The Lanterns", () => {
  it("ends once a lead is greater than the Showings left, after that Showing's result has shown", () => {
    const st = showings();
    const shown = clockTo(st, after(5) - 1);
    expect(view(shown, "g0")).toMatchObject({ step: "showings", showing: 5, play: "result" });
    expect(lanterns.result(shown)).toBeNull();
    const ended = clockTo(st, after(5));
    expect(view(ended, "g0")).toMatchObject({ step: "done", showing: 5, play: null, deadline: null, showingsWon: { g0: 0, g1: 3 } });
    expect(lanterns.nextDeadline(ended)).toBeNull();
    expect(lanterns.result(ended)).toEqual([["g1"], ["g0"]]);
  });

  it("plays on when a lead only equals the Showings left", () => {
    const st = clockTo(showings(), after(4));
    expect(view(st, "g0")).toMatchObject({ step: "showings", showing: 5, play: "lead", showingsWon: { g0: 0, g1: 3 } });
    expect(lanterns.result(st)).toBeNull();
  });

  it("wins on more Showings won after the seventh", () => {
    const st = clockTo(showings(A, A2), after(7));
    expect(view(st, "g1")).toMatchObject({ step: "done", showing: 7, showingsWon: { g0: 1, g1: 0 } });
    expect(lanterns.result(st)).toEqual([["g0"], ["g1"]]);
  });

  it("is a tie when the Showings won are level after the seventh", () => {
    const st = clockTo(showings(A, A), after(7));
    expect(view(st, "g0")).toMatchObject({ step: "done", showing: 7, showingsWon: { g0: 0, g1: 0 } });
    expect(lanterns.result(st)).toEqual([["g0", "g1"]]);
  });

  it("has no result while the Garlands are built", () => {
    expect(lanterns.result(lanterns.start(DEF, G, 7, T0).state)).toBeNull();
  });
});

describe("What a guest sees", () => {
  it("sees both guests' Showings won, who leads, the rival's shown Lanterns in order and their unshown Lanterns as counts per glow", () => {
    // Two Showings on the clock: each guest has shown their dim then their low Lantern, and g1 won both.
    const st = clockTo(showings(), after(2));
    const v = view(st, "g0");
    expect(v).toMatchObject({ showing: 3, play: "lead", leader: "g1", showingsWon: { g0: 0, g1: 2 }, garland: A, shown: [0, 1] });
    expect(v.record.slice(0, 2)).toEqual([
      { leader: v.record[0]!.leader, glows: { g0: "dim", g1: "dim" }, fortunes: { g0: 0, g1: 2 }, result: "g1" },
      { leader: "g1", glows: { g0: "low", g1: "low" }, fortunes: { g0: 1, g1: 2 }, result: "g1" },
    ]);
    expect(v.unshown).toEqual({ g0: { dim: 1, low: 1, bright: 2, brightest: 1 }, g1: { dim: 1, low: 1, bright: 2, brightest: 1 } });
  });

  it("takes a Lantern out of its glow cluster as soon as it is shown, before its Fortune is revealed", () => {
    let st = clockTo(showings(), after(2));
    st = act(st, { type: "show", lantern: 3 }, "g1", after(2) + 1_000);
    const v = view(st, "g0");
    expect(v.record[2]).toEqual({ leader: "g1", glows: { g1: "brightest" }, fortunes: null, result: null });
    expect(v.unshown.g1).toEqual({ dim: 1, low: 1, bright: 2, brightest: 0 });
    expect(v.unshown.g0).toEqual({ dim: 1, low: 1, bright: 2, brightest: 1 });
  });

  it("gives onlookers who leads, the Showings won, every glow and revealed Fortune and both glow clusters, but no Garland or choice", () => {
    let st = clockTo(showings(), after(2));
    st = act(st, { type: "choose", lantern: 6 }, "g0", after(2) + 500);
    st = act(st, { type: "show", lantern: 3 }, "g1", after(2) + 1_000);
    const v = view(st, "onlooker");
    expect(v).toMatchObject({ leader: "g1", play: "answer", showingsWon: { g0: 0, g1: 2 }, garland: null, choice: null, shown: [] });
    expect(v.record).toEqual(view(st, "g0").record);
    expect(v.unshown).toEqual({ g0: { dim: 1, low: 1, bright: 2, brightest: 1 }, g1: { dim: 1, low: 1, bright: 2, brightest: 0 } });
  });
});

describe("The unmasking", () => {
  it("shows both Garlands in order with every Fortune and its Showing, every Showing's Fortunes and winner, and the settling Showing", () => {
    const st = clockTo(showings(), after(5));
    const first = view(st, "g0").record[0]!.leader;
    const u = lanterns.unmasking(st) as LanternsUnmasking;
    expect(u).toEqual({
      type: "lanterns",
      garlands: {
        g0: [0, 1, 3, 4, 5, 8, 9].map((fortune, at) => ({ fortune, showing: at < 5 ? at + 1 : null })),
        g1: [2, 2, 4, 4, 5, 6, 7].map((fortune, at) => ({ fortune, showing: at < 5 ? at + 1 : null })),
      },
      showings: [
        { showing: 1, leader: first, fortunes: { g0: 0, g1: 2 }, winner: "g1" },
        { showing: 2, leader: "g1", fortunes: { g0: 1, g1: 2 }, winner: "g1" },
        { showing: 3, leader: "g1", fortunes: { g0: 3, g1: 4 }, winner: "g1" },
        { showing: 4, leader: "g1", fortunes: { g0: 4, g1: 4 }, winner: null },
        { showing: 5, leader: "g0", fortunes: { g0: 5, g1: 5 }, winner: null },
      ],
      settling: 5,
      winner: "g1",
    });
  });

  it("tags each Lantern with the Showing it was shown in, whatever order they were shown", () => {
    let st = showings(A, A2, 2);
    let now = OPEN;
    // Each guest shows from the right: their highest Fortune left.
    while (view(st, "g0").step === "showings") {
      const v = view(st, "g0");
      if (v.play === "lead" || v.play === "answer") {
        const guest = v.play === "lead" ? v.leader! : other(v.leader!);
        const lantern = [6, 5, 4, 3, 2, 1, 0].find((l) => !view(st, guest).shown.includes(l))!;
        st = act(st, { type: "show", lantern }, guest, now + 100);
        now += 100;
      } else st = lanterns.tick(st, (now = lanterns.nextDeadline(st)!));
    }
    const u = lanterns.unmasking(st) as LanternsUnmasking;
    // 9 beats 8 in the first Showing; then Even every Showing. g0 leads 1–0 after the seventh.
    expect(u.garlands.g0!.map((l) => l.showing)).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(u.garlands.g1!.map((l) => l.showing)).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(u).toMatchObject({ settling: 7, winner: "g0" });
  });

  it("has a tie's winner as null and its seventh Showing as the settling one", () => {
    const u = lanterns.unmasking(clockTo(showings(A, A), after(7))) as LanternsUnmasking;
    expect(u).toMatchObject({ settling: 7, winner: null });
    expect(u.showings.every((s) => s.winner === null)).toBe(true);
  });

  it("is not drawn before the match ends", () => {
    expect(lanterns.unmasking(clockTo(showings(), after(4)))).toBeNull();
  });
});

describe("Hidden Garlands", () => {
  const garland = fc.integer().map((seed) => drawGarland(DEF, seed)[0]);
  const fortune = fc.integer({ min: 0, max: 9 });
  const plays = fc.array(fc.record({ miss: fc.boolean(), pick: fc.nat(6), at: fc.integer({ min: 0, max: PLAY - 1 }) }), { maxLength: 16 });
  /** The twin of `st` that differs only in what `rival` keeps hidden. */
  const twin = fc.record({
    fortunes: fc.array(fortune, { minLength: 7, maxLength: 7 }),
    pending: fc.array(fc.option(fortune), { minLength: 7, maxLength: 7 }),
    choice: fc.option(fc.nat(6)),
    // Swap each pair of Lanterns that share a glow: positions 0 and 6, 1 and 5, 2 and 4.
    swaps: fc.array(fc.boolean(), { minLength: 3, maxLength: 3 }),
  });

  /** A match after both seal (or not, still building) and the scripted plays, each made or missed. */
  function play(seed: number, a: number[], b: number[], seal: boolean, script: { miss: boolean; pick: number; at: number }[]): LanternsState {
    let st = lanterns.start(DEF, G, seed, T0).state;
    if (!seal) return st;
    st = act(act(st, { type: "sealGarland", fortunes: a }, "g0", 2_000), { type: "sealGarland", fortunes: b }, "g1", OPEN);
    for (const { miss, pick, at } of script) {
      const v = view(st, "g0");
      if (v.step !== "showings") break;
      const from = st.deadline! - (v.play === "result" ? RESULT : PLAY);
      if (v.play === "result" || miss) {
        st = lanterns.tick(st, st.deadline!);
        continue;
      }
      const guest = v.play === "lead" ? v.leader! : other(v.leader!);
      const left = [0, 1, 2, 3, 4, 5, 6].filter((l) => !view(st, guest).shown.includes(l));
      st = act(st, { type: "show", lantern: left[pick % left.length]! }, guest, from + at);
    }
    return st;
  }

  /** `rival`'s unrevealed Fortunes, pending Garland and pending choice replaced, and their same-glow Lanterns swapped along with whatever was shown from them. */
  function hide(st: LanternsState, rival: string, t: { fortunes: number[]; pending: (number | null)[]; choice: number | null; swaps: boolean[] }): LanternsState {
    const y = structuredClone(st);
    const revealed = new Set(y.record.filter((s) => s.result !== null).map((s) => s.lanterns[rival]!));
    const g = y.garlands[rival];
    if (g) for (let at = 0; at < 7; at++) if (!revealed.has(at)) g[at] = t.fortunes[at]!;
    const swap = (at: number) => {
      const pair = Math.min(at, 6 - at);
      return pair < 3 && t.swaps[pair] ? 6 - at : at;
    };
    if (g) y.garlands[rival] = g.map((_, at) => g[swap(at)]!);
    for (const s of y.record) if (rival in s.lanterns) s.lanterns[rival] = swap(s.lanterns[rival]!);
    y.pending[rival] = [...t.pending];
    y.choices[rival] = t.choice;
    return y;
  }

  it("never lets a guest or an onlooker learn the rival's Garland, a Fortune before its reveal, a pending choice or a shown Lantern's position", () => {
    fc.assert(
      fc.property(fc.integer(), garland, garland, fc.boolean(), plays, fc.constantFrom("g0", "g1"), twin, (seed, a, b, seal, script, rival, t) => {
        const x = play(seed, a, b, seal, script);
        fc.pre(x.step !== "done");
        const y = hide(x, rival, t);
        expect(view(y, other(rival))).toEqual(view(x, other(rival)));
        expect(view(y, "onlooker")).toEqual(view(x, "onlooker"));
      }),
      { numRuns: 300 },
    );
  });

  it("is checked against a twin that really differs", () => {
    // Guards the property above: the same twin does change the rival's own view.
    const x = clockTo(showings(), after(2));
    const y = hide(x, "g1", { fortunes: [9, 9, 9, 9, 9, 9, 9], pending: [null, null, null, null, null, null, null], choice: 4, swaps: [true, true, true] });
    expect(view(y, "g1")).not.toEqual(view(x, "g1"));
    expect(view(y, "g1").shown).toEqual([6, 5]);
  });
});

describe("Presence", () => {
  it("does nothing when a guest goes or comes back, or leaves", () => {
    const st = clockTo(showings(), after(2));
    expect(lanterns.presence(st, "g0", false, after(2) + 1)).toBe(st);
    expect(lanterns.presence(st, "g0", true, after(2) + 1)).toBe(st);
    expect(lanterns.leave(st, "g1", after(2) + 1)).toBe(st);
  });
});
