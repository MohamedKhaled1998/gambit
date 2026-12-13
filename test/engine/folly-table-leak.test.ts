import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FOLLIES_SETTINGS } from "../../src/engine/folly/boards";
import { legalNonTrivialMoves } from "../../src/engine/folly/commission";
import { folly, type FollyState } from "../../src/engine/folly/folly";
import type { FollyDef, FollyMove, FollyStep } from "../../src/shared/types";

const NAMES = ["ana", "ben", "cy", "dee", "eli", "fay"];
const T0 = 1_000_000;

const DEF: FollyDef = {
  id: "the-follies",
  name: "The Follies",
  type: "folly",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: "Pledge against the whole table how few moves you need to build the Commission's tower.",
  rulesCard: {
    goal: "Reach 5 Laurels.",
    play: ["Pledge 1 to 9 moves."],
    win: ["More Laurels wins."],
    limits: ["10 Commissions with a Mason at most."],
  },
  explainer: {
    video: "follies",
    durationSeconds: 60,
    script: { en: "Follies explainer." },
    captions: { en: [{ startSeconds: 0, endSeconds: 60, text: "Follies." }] },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLIES_SETTINGS,
};

type Kind = "tick" | "pledge" | "move" | "undo" | "reset" | "done" | "drop" | "back" | "leave";
type Step = {
  guest: number;
  kind: Kind;
  n: number;
  wait: number;
};

const stepArb: fc.Arbitrary<Step> = fc.record({
  guest: fc.integer({ min: 0, max: 5 }),
  kind: fc.constantFrom<Kind>("tick", "tick", "pledge", "pledge", "move", "undo", "reset", "done", "drop", "back", "leave"),
  n: fc.integer({ min: 0, max: 50 }),
  wait: fc.integer({ min: 0, max: 5_000 }),
});

/** Drives a Follies table through arbitrary acts, clock jumps, drops, returns, and leaves; rejected acts are ignored. */
function reach(n: number, seed: number, steps: Step[]): FollyState {
  const guests = NAMES.slice(0, n);
  let s = folly.start(DEF, guests, seed, T0).state;
  let now = T0;
  for (const step of steps) {
    now += step.wait;
    const g = guests[step.guest % n]!;
    if (step.kind === "drop" || step.kind === "back") {
      s = folly.presence(s, g, step.kind === "back", now);
    } else if (step.kind === "leave") {
      s = folly.leave(s, g, now);
    } else if (step.kind === "tick") {
      const due = folly.nextDeadline(s);
      if (due !== null) now = Math.max(now, due);
      s = folly.tick(s, now);
    } else if (step.kind === "pledge") {
      const moves = s.step === "undercut" && s.lowest && s.lowest.moves > 1 ? 1 + (step.n % (s.lowest.moves - 1)) : 1 + (step.n % 9);
      const r = folly.apply(s, { type: "pledge", moves }, g, now);
      if (r.ok) s = r.state;
    } else if (step.kind === "move") {
      const legal = legalNonTrivialMoves(s.board);
      if (legal.length === 0) continue;
      const move = legal[step.n % legal.length]!;
      const r = folly.apply(s, move, s.mason ?? g, now);
      if (r.ok) s = r.state;
    } else {
      const r = folly.apply(s, { type: step.kind }, s.mason ?? g, now);
      if (r.ok) s = r.state;
    }
  }
  return s;
}

const mutateHouse = (house: readonly FollyMove[]): FollyMove[] => [
  ...house.slice().reverse(),
  { type: "flip", plinth: 0, count: 2 },
  { type: "lift", from: 1, to: 2, count: 1 },
];

const allViews = (s: FollyState, n: number): string[] =>
  [...NAMES.slice(0, n), "onlooker"].map((viewer) => JSON.stringify(folly.viewFor(s, viewer)));

const SIZES = fc.integer({ min: 3, max: 6 });

describe("The Follies' views never leak the house's way before the unmasking, at 3, 4, 5 and 6 guests", () => {
  it("never changes any guest's or onlooker's view when only a Commission's house's way changes across arbitrary play", () => {
    fc.assert(
      fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.array(stepArb, { maxLength: 60 }), (n, seed, steps) => {
        const s = reach(n, seed, steps);
        if (s.step !== "done") {
          expect(folly.unmasking(s)).toBeNull();
        }
        const mutated = structuredClone(s);
        mutated.house = mutateHouse(mutated.house);
        for (const entry of mutated.history) {
          entry.house = mutateHouse(entry.house);
        }
        expect(allViews(mutated, n)).toEqual(allViews(s, n));
      }),
      { numRuns: 150 },
    );
  });

  it("holds at opening, undercut, build after moves/undos, and result steps across 3 to 6 guests", () => {
    const steps: FollyStep[] = ["opening", "undercut", "build", "result"];
    for (const targetStep of steps) {
      fc.assert(
        fc.property(SIZES, fc.integer({ min: 1, max: 1e6 }), fc.integer({ min: 0, max: 5 }), (n, seed, openerIdx) => {
          const guests = NAMES.slice(0, n);
          const opener = guests[openerIdx % n]!;
          const rival = guests[(openerIdx + 1) % n]!;
          let s = folly.start(DEF, guests, seed, T0).state;
          let now = T0;

          if (targetStep !== "opening") {
            const p1 = folly.apply(s, { type: "pledge", moves: 6 }, opener, now + 1_000);
            if (!p1.ok) throw new Error(p1.reason);
            s = p1.state;
            now += 1_000;
          }
          if (targetStep === "build" || targetStep === "result") {
            const p2 = folly.apply(s, { type: "pledge", moves: 1 }, rival, now + 1_000);
            if (!p2.ok) throw new Error(p2.reason);
            s = p2.state;
            now += 1_000;

            const legal = legalNonTrivialMoves(s.board);
            const m1 = folly.apply(s, legal[0]!, rival, now + 500);
            if (!m1.ok) throw new Error(m1.reason);
            const undone = folly.apply(m1.state, { type: "undo" }, rival, now + 1_000);
            if (!undone.ok) throw new Error(undone.reason);
            s = undone.state;
            now += 1_000;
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

          expect(allViews(mutated, n)).toEqual(allViews(s, n));
        }),
        { numRuns: 40 },
      );
    }
  });
});

it("is a real check: changing the house's way changes the unmasking once done, and changing public state changes views", () => {
  const guests = NAMES.slice(0, 5);
  let { state } = folly.start(DEF, guests, 42, T0);
  const mutatedOpen = structuredClone(state);
  mutatedOpen.commission = { number: mutatedOpen.commission!.number + 1, height: mutatedOpen.commission!.height };
  expect(allViews(mutatedOpen, 5)).not.toEqual(allViews(state, 5));

  state = folly.tick(state, T0 + 270_000);
  expect(state.step).toBe("done");
  const mutatedDone = structuredClone(state);
  mutatedDone.history[0]!.house = mutateHouse(mutatedDone.history[0]!.house);
  expect(folly.unmasking(mutatedDone)).not.toEqual(folly.unmasking(state));
});
