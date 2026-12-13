import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { brim, type BrimAct, type BrimState } from "../../src/engine/brim/brim";
import { BRIMMING_TABLE_SETTINGS } from "../../src/engine/brim/deal";
import type { BrimDef, BrimView } from "../../src/shared/types";

const NAMES = ["ana", "ben", "cy", "dee", "eli", "fay"];
const T0 = 1_000;
const DEF: BrimDef = {
  id: "the-brimming-table", name: "The Brimming Table", type: "brim", kind: "salon", guestCounts: [3, 4, 5, 6],
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "brimming-table", durationSeconds: 58, script: { en: "Brim." }, captions: { en: [{ startSeconds: 0, endSeconds: 58, text: "Brim." }] } },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIMMING_TABLE_SETTINGS,
};

type Kind = "tick" | "pick" | "pour" | "settle" | "bet" | "call" | "fold" | "drop" | "back" | "leave";
type Step = { guest: number; kind: Kind; n: number; wait: number };
const stepArb: fc.Arbitrary<Step> = fc.record({
  guest: fc.integer({ min: 0, max: 5 }),
  kind: fc.constantFrom<Kind>("tick", "tick", "pick", "pick", "pour", "settle", "bet", "call", "fold", "drop", "back", "leave"),
  n: fc.integer({ min: 0, max: 4 }),
  wait: fc.integer({ min: 0, max: 3_000 }),
});

const actOf = (s: Step): BrimAct | null =>
  s.kind === "pick" ? { type: "pick", card: s.n % 3 }
    : s.kind === "pour" || s.kind === "settle" ? { type: "refill", choice: s.kind }
      : s.kind === "bet" ? { type: "bet", to: 1 + s.n }
        : s.kind === "call" ? { type: "call" }
          : s.kind === "fold" ? { type: "fold" } : null;

/** A table driven by arbitrary acts, clock jumps, guests dropping, returning and leaving; rejected acts are ignored. */
function reach(n: number, seed: number, steps: Step[]): BrimState {
  const guests = NAMES.slice(0, n);
  let s = brim.start(DEF, guests, seed, T0).state;
  let now = T0;
  for (const step of steps) {
    now += step.wait;
    const g = guests[step.guest % n]!;
    if (step.kind === "drop" || step.kind === "back") s = brim.presence(s, g, step.kind === "back", now);
    else if (step.kind === "leave") s = brim.leave(s, g, now);
    else if (step.kind === "tick") {
      const due = brim.nextDeadline(s);
      if (due !== null) now = Math.max(now, due);
      s = brim.tick(s, now);
    } else {
      const r = brim.apply(s, actOf(step)!, g, now);
      if (r.ok) s = r.state;
    }
  }
  return s;
}

const view = (s: BrimState, g: string) => brim.viewFor(s, g) as BrimView;
const others = (n: number, owner: string) => [...NAMES.slice(0, n).filter((g) => g !== owner), "watcher"];
const watchers = (s: BrimState, n: number, owner: string) => others(n, owner).map((g) => JSON.stringify(view(s, g)));
const flip = (cards: number[]) => cards.map((c) => (c === 7 ? 1 : c === -1 ? 2 : -1));
const SIZES = fc.integer({ min: 3, max: 6 });

describe("The Brimming Table's views never leak a guest's private cards or choices, at 3, 4, 5 and 6 guests", () => {
  it("never change for another guest or an onlooker when only a guest's face-down cards change", () => {
    fc.assert(fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 60 }), fc.integer({ min: 0, max: 5 }), (n, seed, steps, who) => {
      const s = reach(n, seed, steps);
      if (s.step === "showdown" || s.step === "ended") return; // the showdown shows every goblet still in
      const owner = NAMES[who % n]!;
      if (!s.down[owner]) return;
      const t = structuredClone(s);
      t.down[owner] = flip(t.down[owner]!);
      if (t.step === "dealt" || t.step === "picking") t.dealt[owner] = flip(t.dealt[owner]!);
      expect(watchers(t, n, owner)).toEqual(watchers(s, n, owner));
    }), { numRuns: 150 });
  });

  it("never change for another guest or an onlooker when only a guest's pending Pick changes", () => {
    fc.assert(fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 60 }), fc.integer({ min: 0, max: 5 }), (n, seed, steps, who) => {
      const s = reach(n, seed, steps);
      const owner = NAMES[who % n]!;
      if (s.step !== "picking" || !s.pick || !(owner in s.pick.acts)) return;
      const t = structuredClone(s);
      t.pick!.acts[owner] = (t.pick!.acts[owner]! + 1) % 3;
      expect(watchers(t, n, owner)).toEqual(watchers(s, n, owner));
    }), { numRuns: 150 });
  });

  it("never change for another guest or an onlooker when only a guest's pending Refill choice changes", () => {
    fc.assert(fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 80 }), fc.integer({ min: 0, max: 5 }), (n, seed, steps, who) => {
      const s = reach(n, seed, steps);
      const owner = NAMES[who % n]!;
      if (s.step !== "refilling" || !s.refill || !(owner in s.refill.acts)) return;
      const t = structuredClone(s);
      t.refill!.acts[owner] = t.refill!.acts[owner] === "pour" ? "settle" : "pour";
      expect(watchers(t, n, owner)).toEqual(watchers(s, n, owner));
    }), { numRuns: 150 });
  });

  it("never show a folded goblet, nor any finished Deal's cards, before the unmasking", () => {
    fc.assert(fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 100 }), (n, seed, steps) => {
      const s = reach(n, seed, steps);
      const t = structuredClone(s);
      for (const d of t.past) {
        for (const g of Object.keys(d.dealt)) {
          d.dealt[g] = flip(d.dealt[g]!);
          d.up[g] = flip(d.up[g]!);
          d.poured[g] = flip(d.poured[g]!);
          d.totals[g] = -99;
        }
      }
      for (const g of [...NAMES.slice(0, n), "watcher"]) expect(JSON.stringify(view(t, g))).toEqual(JSON.stringify(view(s, g)));
      for (const g of NAMES.slice(0, n)) {
        const v = view(s, g);
        if (v.showdown) {
          expect(Object.keys(v.showdown).sort()).toEqual(Object.keys(s.dealt).filter((x) => !v.folded.includes(x)).sort());
          expect(v.folded.some((f) => f in v.showdown!)).toBe(false);
        }
      }
    }), { numRuns: 150 });
  });

  it("show an onlooker no face-down card and no pending choice, and an out guest nothing more than an onlooker", () => {
    fc.assert(fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 80 }), (n, seed, steps) => {
      const s = reach(n, seed, steps);
      const v = view(s, "watcher");
      expect(v.mine).toEqual({ down: [], up: [], total: 0, spilled: false });
      expect(v.sealed).toBe(false);
      for (const out of s.out) {
        const o = view(s, out.guest);
        expect(o.mine).toEqual({ down: [], up: [], total: 0, spilled: false });
        expect(o.sealed).toBe(false);
      }
    }), { numRuns: 100 });
  });
});

it("is a real check: a guest's own view does move with their own face-down cards, at a table of 5", () => {
  const s = brim.start(DEF, NAMES.slice(0, 5), 4, T0).state;
  const t = structuredClone(s);
  t.down.ana = flip(t.down.ana!);
  expect(JSON.stringify(view(t, "ana"))).not.toEqual(JSON.stringify(view(s, "ana")));
  expect(JSON.stringify(view(t, "ben"))).toEqual(JSON.stringify(view(s, "ben")));
});
