import { describe, expect, it } from "vitest";
import { LIBRARY } from "../../src/content/library";
import { MATCH_TYPES } from "../../src/engine/match-type";
import type { GuestId, MatchDef, MatchResult } from "../../src/shared/types";
import { PRELUDE_GUESTS } from "../../src/shared/types";

const words = (t: string) => t.trim().split(/\s+/).length;

/** Plays a match between two guests who never act: the clock alone must bring a win or a tie. */
function runToResult(def: MatchDef, seed: number): MatchResult {
  const type = MATCH_TYPES[def.type] as unknown as import("../../src/engine/match-type").MatchType;
  const guests: [GuestId, GuestId] = ["g0", "g1"];
  let { state } = type.start(def, guests, seed, 0);
  for (let i = 0; i < 10_000; i++) {
    const done = type.result(state);
    if (done) return done;
    const at = type.nextDeadline(state);
    if (at === null) throw new Error(`${def.name} is waiting on no deadline and has no result`);
    state = type.tick(state, at);
  }
  throw new Error(`${def.name} never ended`);
}

describe("library entry checks", () => {
  it("has a unique id for each match", () => {
    expect(new Set(LIBRARY.map((m) => m.id)).size).toBe(LIBRARY.length);
  });

  it("has a match type for every match", () => {
    for (const m of LIBRARY) expect(Object.keys(MATCH_TYPES), m.name).toContain(m.type);
  });

  for (const m of LIBRARY) {
    describe(m.name, () => {
      it("has a rules summary of about 40 words and a worked example", () => {
        expect(words(m.rulesSummary)).toBeGreaterThanOrEqual(25);
        expect(words(m.rulesSummary)).toBeLessThanOrEqual(55);
        expect(m.workedExample.trim().length).toBeGreaterThan(0);
      });

      it("has a Prelude script, played by Ana and Ben alone", () => {
        expect(m.prelude.length).toBeGreaterThan(0);
        const allowed = new Set(PRELUDE_GUESTS.map((g) => g.name));
        for (const beat of m.prelude) for (const n of beat.caption.match(/\b(Ana|Ben|Cy|Dana|Eli)\b/g) ?? []) expect(allowed.has(n)).toBe(true);
      });

      it("sets think time, shorter on later plays", () => {
        expect(m.thinkSeconds.first).toBeGreaterThan(0);
        expect(m.thinkSeconds.later).toBeGreaterThan(0);
        expect(m.thinkSeconds.later).toBeLessThanOrEqual(m.thinkSeconds.first);
      });

      it("plays one simulated two-guest run to a win or a tie", () => {
        const result = runToResult(m, 700);
        expect("winner" in result || "tie" in result).toBe(true);
        if ("winner" in result) expect(["g0", "g1"]).toContain(result.winner);
      });
    });
  }
});
