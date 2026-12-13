import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { brim, type BrimAct, type BrimState } from "../../src/engine/brim/brim";
import { BRIM_SETTINGS } from "../../src/engine/brim/deal";
import type { BrimDef, BrimView } from "../../src/shared/types";

const G = ["ana", "ben"];
const T0 = 1_000;
const DEF: BrimDef = {
  id: "the-brim", name: "The Brim", type: "brim", kind: "duel", guestCounts: [2],
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "brim", durationSeconds: 52, script: { en: "Brim." }, captions: { en: [{ startSeconds: 0, endSeconds: 52, text: "Brim." }] } },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIM_SETTINGS,
};

type Step = { guest: number; kind: "tick" | "pick" | "pour" | "settle" | "bet" | "call" | "fold"; n: number; wait: number };
const stepArb: fc.Arbitrary<Step> = fc.record({
  guest: fc.integer({ min: 0, max: 1 }),
  kind: fc.constantFrom("tick", "pick", "pour", "settle", "bet", "call", "fold"),
  n: fc.integer({ min: 0, max: 4 }),
  wait: fc.integer({ min: 0, max: 3_000 }),
});

const actOf = (s: Step): BrimAct | null =>
  s.kind === "pick" ? { type: "pick", card: s.n % 3 }
    : s.kind === "pour" || s.kind === "settle" ? { type: "refill", choice: s.kind }
      : s.kind === "bet" ? { type: "bet", to: 1 + s.n }
        : s.kind === "call" ? { type: "call" }
          : s.kind === "fold" ? { type: "fold" } : null;

/** A match driven by arbitrary acts and clock jumps; rejected acts are ignored. */
function reach(seed: number, steps: Step[]): BrimState {
  let s = brim.start(DEF, G, seed, T0).state;
  let now = T0;
  for (const step of steps) {
    now += step.wait;
    const act = actOf(step);
    if (!act) {
      const due = brim.nextDeadline(s);
      if (due !== null) now = Math.max(now, due);
      s = brim.tick(s, now);
      continue;
    }
    const r = brim.apply(s, act, G[step.guest]!, now);
    if (r.ok) s = r.state;
  }
  return s;
}

const view = (s: BrimState, g: string) => brim.viewFor(s, g) as BrimView;
/** What the rival and an onlooker see. */
const watchers = (s: BrimState, owner: string) => [G.find((g) => g !== owner)!, "watcher"].map((g) => JSON.stringify(view(s, g)));
const flip = (cards: number[]) => cards.map((c) => (c === 7 ? 1 : c === -1 ? 2 : -1));

describe("The Brim's views never leak a guest's private cards or choices", () => {
  it("never change for the rival or an onlooker when only a guest's face-down cards change", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 40 }), fc.integer({ min: 0, max: 1 }), (seed, steps, who) => {
      const s = reach(seed, steps);
      if (s.step === "showdown" || s.step === "ended") return; // the showdown shows every goblet still in
      const owner = G[who]!;
      const t = structuredClone(s);
      t.down[owner] = flip(t.down[owner]!);
      if (t.step === "dealt" || t.step === "picking") t.dealt[owner] = flip(t.dealt[owner]!);
      expect(watchers(t, owner)).toEqual(watchers(s, owner));
    }));
  });

  it("never change for the rival or an onlooker when only a guest's pending Pick changes", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 40 }), fc.integer({ min: 0, max: 1 }), (seed, steps, who) => {
      const s = reach(seed, steps);
      const owner = G[who]!;
      if (s.step !== "picking" || !s.pick || !(owner in s.pick.acts)) return;
      const t = structuredClone(s);
      t.pick!.acts[owner] = (t.pick!.acts[owner]! + 1) % 3;
      expect(watchers(t, owner)).toEqual(watchers(s, owner));
    }));
  });

  it("never change for the rival or an onlooker when only a guest's pending Refill choice changes", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 60 }), fc.integer({ min: 0, max: 1 }), (seed, steps, who) => {
      const s = reach(seed, steps);
      const owner = G[who]!;
      if (s.step !== "refilling" || !s.refill || !(owner in s.refill.acts)) return;
      const t = structuredClone(s);
      t.refill!.acts[owner] = t.refill!.acts[owner] === "pour" ? "settle" : "pour";
      expect(watchers(t, owner)).toEqual(watchers(s, owner));
    }));
  });

  it("never show a folded goblet, nor any Deal's cards once it is over, before the unmasking", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 60 }), (seed, steps) => {
      const s = reach(seed, steps);
      const t = structuredClone(s);
      for (const d of t.past) {
        for (const g of G) {
          d.dealt[g] = flip(d.dealt[g]!);
          d.up[g] = flip(d.up[g]!);
          d.poured[g] = flip(d.poured[g]!);
          d.totals[g] = -99;
        }
      }
      for (const g of [...G, "watcher"]) expect(JSON.stringify(view(t, g))).toEqual(JSON.stringify(view(s, g)));
      // Nothing in a view is another guest's face-down card: a showdown lists only goblets still in.
      for (const g of G) {
        const v = view(s, g);
        if (v.showdown) expect(Object.keys(v.showdown).sort()).toEqual(G.filter((x) => !v.folded.includes(x)).sort());
        expect(v.folded.length === 0 || v.showdown === null || !v.folded.some((f) => f in v.showdown!)).toBe(true);
      }
    }));
  });

  it("show an onlooker no face-down card and no pending choice", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 40 }), (seed, steps) => {
      const v = view(reach(seed, steps), "watcher");
      expect(v.mine).toEqual({ down: [], up: [], total: 0, spilled: false });
      expect(v.sealed).toBe(false);
    }));
  });
});

it("is a real check: a guest's own view does move with their own face-down cards", () => {
  const s = brim.start(DEF, G, 4, T0).state;
  const t = structuredClone(s);
  t.down.ana = flip(t.down.ana!);
  expect(JSON.stringify(view(t, "ana"))).not.toEqual(JSON.stringify(view(s, "ana")));
});
