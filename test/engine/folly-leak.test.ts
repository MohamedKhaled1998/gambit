import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FOLLY_SETTINGS } from "../../src/engine/folly/boards";
import { legalNonTrivialMoves } from "../../src/engine/folly/commission";
import { folly, type FollyState } from "../../src/engine/folly/folly";
import type { FollyDef, FollyMove, FollyStep } from "../../src/shared/types";

const G: [string, string] = ["g0", "g1"];
const T0 = 1_000_000;

const TEST_FOLLY_DEF: FollyDef = {
  id: "the-folly",
  name: "The Folly",
  type: "folly",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "Pledge how few moves you need to build the Commission's tower.",
  rulesCard: {
    goal: "Reach 3 Laurels.",
    play: ["Pledge 1 to 9 moves."],
    win: ["More Laurels wins."],
    limits: ["8 Commissions with a Mason at most."],
  },
  explainer: {
    video: "folly",
    durationSeconds: 45,
    script: { en: "Folly explainer." },
    captions: { en: [{ startSeconds: 0, endSeconds: 45, text: "Folly." }] },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLY_SETTINGS,
};

type Step = {
  guest: number;
  kind: "tick" | "pledge" | "move" | "undo" | "reset" | "done";
  n: number;
  wait: number;
};

const stepArb: fc.Arbitrary<Step> = fc.record({
  guest: fc.integer({ min: 0, max: 1 }),
  kind: fc.constantFrom("tick", "pledge", "move", "undo", "reset", "done"),
  n: fc.integer({ min: 0, max: 50 }),
  wait: fc.integer({ min: 0, max: 5_000 }),
});

/** Drives a Folly match through arbitrary actions and clock jumps; rejected actions are ignored. */
function reach(seed: number, steps: Step[]): FollyState {
  let s = folly.start(TEST_FOLLY_DEF, G, seed, T0).state;
  let now = T0;
  for (const step of steps) {
    now += step.wait;
    if (step.kind === "tick") {
      const due = folly.nextDeadline(s);
      if (due !== null) now = Math.max(now, due);
      s = folly.tick(s, now);
      continue;
    }
    const guest = G[step.guest]!;
    if (step.kind === "pledge") {
      const moves = s.step === "undercut" && s.lowest && s.lowest.moves > 1 ? 1 + (step.n % (s.lowest.moves - 1)) : 1 + (step.n % 9);
      const r = folly.apply(s, { type: "pledge", moves }, guest, now);
      if (r.ok) s = r.state;
      continue;
    }
    if (step.kind === "move") {
      const legal = legalNonTrivialMoves(s.board);
      if (legal.length === 0) continue;
      const move = legal[step.n % legal.length]!;
      const r = folly.apply(s, move, s.mason ?? guest, now);
      if (r.ok) s = r.state;
      continue;
    }
    const r = folly.apply(s, { type: step.kind }, s.mason ?? guest, now);
    if (r.ok) s = r.state;
  }
  return s;
}

const mutateHouse = (house: readonly FollyMove[]): FollyMove[] => [
  ...house.slice().reverse(),
  { type: "flip", plinth: 0, count: 2 },
  { type: "lift", from: 1, to: 2, count: 1 },
];

const allViews = (s: FollyState): string[] =>
  [...G, "onlooker"].map((viewer) => JSON.stringify(folly.viewFor(s, viewer)));

describe("The Folly's views never leak the house's way before the unmasking", () => {
  it("never changes any guest's or onlooker's view when only a Commission's house's way changes across arbitrary play", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 60 }), (seed, steps) => {
        const s = reach(seed, steps);
        if (s.step !== "done") {
          expect(folly.unmasking(s)).toBeNull();
        }
        const mutated = structuredClone(s);
        mutated.house = mutateHouse(mutated.house);
        for (const entry of mutated.history) {
          entry.house = mutateHouse(entry.house);
        }
        expect(allViews(mutated)).toEqual(allViews(s));
      }),
    );
  });

  it("holds specifically at opening, undercut, build after moves/undos, and result steps", () => {
    const steps: FollyStep[] = ["opening", "undercut", "build", "result"];
    for (const targetStep of steps) {
      fc.assert(
        fc.property(fc.integer({ min: 1, max: 1e6 }), fc.integer({ min: 0, max: 1 }), (seed, openerIdx) => {
          const opener = G[openerIdx]!;
          const rival = G[1 - openerIdx]!;
          let s = folly.start(TEST_FOLLY_DEF, G, seed, T0).state;
          let now = T0;

          if (targetStep !== "opening") {
            const p1 = folly.apply(s, { type: "pledge", moves: 6 }, opener, now + 1_000);
            if (!p1.ok) throw new Error(p1.reason);
            s = p1.state;
            now += 1_000;
          }
          if (targetStep === "build" || targetStep === "result") {
            const p2 = folly.apply(s, { type: "pledge", moves: 4 }, rival, now + 1_000);
            if (!p2.ok) throw new Error(p2.reason);
            s = p2.state;
            now += 1_000;

            const legal = legalNonTrivialMoves(s.board);
            const m1 = folly.apply(s, legal[0]!, rival, now + 500);
            if (!m1.ok) throw new Error(m1.reason);
            const m2 = folly.apply(m1.state, legalNonTrivialMoves(m1.state.board)[0]!, rival, now + 1_000);
            if (!m2.ok) throw new Error(m2.reason);
            const undone = folly.apply(m2.state, { type: "undo" }, rival, now + 1_500);
            if (!undone.ok) throw new Error(undone.reason);
            s = undone.state;
            now += 1_500;
          }
          if (targetStep === "result") {
            const done = folly.apply(s, { type: "done" }, rival, now + 500);
            if (!done.ok) throw new Error(done.reason);
            s = done.state;
          }

          expect(s.step).toBe(targetStep);
          expect(folly.unmasking(s)).toBeNull();

          const mutated = structuredClone(s);
          mutated.house = mutateHouse(mutated.house);
          for (const entry of mutated.history) entry.house = mutateHouse(entry.house);

          expect(allViews(mutated)).toEqual(allViews(s));
        }),
        { numRuns: 40 },
      );
    }
  });
});

it("is a real check: changing the house's way changes the unmasking once done, and changing public state changes views", () => {
  let { state } = folly.start(TEST_FOLLY_DEF, G, 42, T0);
  const mutatedOpen = structuredClone(state);
  mutatedOpen.commission = { number: mutatedOpen.commission!.number + 1, height: mutatedOpen.commission!.height };
  expect(allViews(mutatedOpen)).not.toEqual(allViews(state));

  state = folly.tick(state, T0 + 270_000);
  expect(state.step).toBe("done");
  const mutatedDone = structuredClone(state);
  mutatedDone.history[0]!.house = mutateHouse(mutatedDone.history[0]!.house);
  expect(folly.unmasking(mutatedDone)).not.toEqual(folly.unmasking(state));
});
