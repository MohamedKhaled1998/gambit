import { describe, expect, it } from "vitest";
import { LIBRARY } from "../../src/content/library";
import { MATCH_TYPES } from "../../src/engine/match-type";
import type { GuestId, MatchDef, MatchResult } from "../../src/shared/types";
import { PRELUDE_GUESTS } from "../../src/shared/types";
import { entryProblems } from "../../src/content/entry-checks";

const words = (t: string) => t.trim().split(/\s+/).length;

/**
 * Plays a match between two simulated guests. Neither acts until the turns, so the clock sets the secrets;
 * then the first guest guesses the other's secret (read from the state, as a lucky guest would) and the
 * second guesses wrong. A match with no turn limit can't end on the clock alone.
 */
function runToResult(def: MatchDef, seed: number): MatchResult & { unmasking: unknown } {
  const type = MATCH_TYPES[def.type] as unknown as import("../../src/engine/match-type").MatchType;
  const guests: [GuestId, GuestId] = ["g0", "g1"];
  let { state } = type.start(def, guests, seed, 0);
  for (let i = 0; i < 3000; i++) {
    const done = type.result(state);
    if (done) return { ...done, unmasking: type.unmasking(state) };
    const at = type.nextDeadline(state);
    if (at === null) throw new Error(`${def.name} is waiting on no deadline and has no result`);
    state = type.tick(state, at);
    const secrets = (state as { secrets?: Record<GuestId, string[]> }).secrets;
    if (secrets && (state as { step?: string }).step === "turns") {
      const wrong = Array(secrets.g0!.length).fill("0");
      for (const [g, tiles] of [["g0", secrets.g1!], ["g1", wrong]] as const) {
        const r = type.apply(state, { type: "submitGuess", tiles } as never, g, at);
        if (!r.ok) throw new Error(r.reason);
        state = r.state;
      }
    }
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

      it("ends a simulated run with an unmasking view of its type", () => {
        const { unmasking } = runToResult(m, 700);
        expect(unmasking).toMatchObject({ type: m.type });
      });

      it("plays one simulated two-guest run to a win or a tie", () => {
        const result = runToResult(m, 700);
        expect("winner" in result || "tie" in result).toBe(true);
        if ("winner" in result) expect(["g0", "g1"]).toContain(result.winner);
      });
    });
  }
});

describe("library entry checks reject an incomplete match", () => {
  const good = LIBRARY[0]!;
  it("fails a match missing its Prelude, Rules card or think times", () => {
    expect(entryProblems(good)).toEqual([]);
    expect(entryProblems({ ...good, prelude: [] })).toContain("Prelude script");
    const weave = LIBRARY[1]!;
    expect(entryProblems(weave)).toEqual([]);
    expect(entryProblems({ ...weave, prelude: weave.prelude.map((b) => ({ seconds: b.seconds, caption: b.caption })) })).toContain("Prelude pictures");
    expect(entryProblems({ ...good, rulesCard: " " })).toContain("Rules card");
    expect(entryProblems({ ...good, workedExample: "" })).toContain("worked example");
    expect(entryProblems({ ...good, thinkSeconds: { first: 0, later: 30 } })).toContain("think times");
    expect(entryProblems({ ...good, thinkSeconds: { first: 90, later: undefined as never } })).toContain("think times");
  });
});

describe("every match in the library", () => {
  it("passes the entry checks", () => {
    for (const m of LIBRARY) expect(entryProblems(m), m.name).toEqual([]);
  });
});
