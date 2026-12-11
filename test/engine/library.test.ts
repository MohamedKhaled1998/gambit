import { describe, expect, it } from "vitest";
import { LIBRARY } from "../../src/content/library";
import { MATCH_TYPES } from "../../src/engine/match-type";
import type { GuestId, MatchDef, Ranking } from "../../src/shared/types";
import { entryProblems } from "../../src/content/entry-checks";

const words = (t: string) => t.trim().split(/\s+/).length;

/**
 * Plays a match between two simulated guests. Neither acts until the turns, so the clock sets the secrets;
 * then the first guest guesses the other's secret (read from the state, as a lucky guest would) and the
 * second guesses wrong. A match with no turn limit can't end on the clock alone.
 */
function runToResult(def: MatchDef, seed: number, count = 2): { ranking: Ranking; unmasking: unknown } {
  const type = MATCH_TYPES[def.type] as unknown as import("../../src/engine/match-type").MatchType;
  const guests: GuestId[] = Array.from({ length: count }, (_, i) => `g${i}`);
  let { state } = type.start(def, guests, seed, 0);
  for (let i = 0; i < 3000; i++) {
    const done = type.result(state);
    if (done) return { ranking: done, unmasking: type.unmasking(state) };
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
      it("has a concise 1–2 sentence rules summary and structured Rules card without example play", () => {
        expect(words(m.rulesSummary)).toBeGreaterThanOrEqual(8);
        expect(words(m.rulesSummary)).toBeLessThanOrEqual(30);
        const sentences = m.rulesSummary.trim().split(/[.!?]+(?:\s|$)/).filter(Boolean);
        expect(sentences.length).toBeGreaterThanOrEqual(1);
        expect(sentences.length).toBeLessThanOrEqual(2);
        expect("workedExample" in m).toBe(false);
        expect("example" in m).toBe(false);

        const card = m.rulesCard;
        expect(typeof card).toBe("object");
        expect(card.goal.trim().length).toBeGreaterThan(0);
        expect(card.play.length).toBeGreaterThan(0);
        expect(card.win.length).toBeGreaterThan(0);
        expect(card.limits.length).toBeGreaterThan(0);
        for (const line of [card.goal, ...card.play, ...card.win, ...card.limits]) {
          expect(line.trim().length).toBeGreaterThan(0);
          expect(words(line)).toBeLessThanOrEqual(40);
        }

        const allText = [m.rulesSummary, card.goal, ...card.play, ...card.win, ...card.limits].join(" ");
        expect(allText).not.toMatch(/\b(Ana|Ben|Cleo|Dev|player|players|opponent|opponents|worked example)\b/i);
        expect(allText).not.toMatch(/\bexample:/i);
        if (m.type === "cipher") {
          expect(allText).not.toMatch(/\bround\b/i);
          expect(m.rulesSummary).not.toMatch(/\bequation\b/i);
        }
        if (m.type === "weave") expect(allText).not.toMatch(/\bturn\b/i);
        if (m.type === "quadrille") expect(allText).not.toMatch(/\b(card|cards|turn|turns)\b/i);
        if (m.type === "maskedHand") expect(allText).not.toMatch(/\b(surplus|betting round)\b/i);
      });

      it("has valid explainer metadata without worked examples or demo guests", () => {
        const ex = m.explainer;
        expect(ex.video.trim().length).toBeGreaterThan(0);
        expect(ex.durationSeconds).toBeGreaterThanOrEqual(30);
        expect(ex.durationSeconds).toBeLessThanOrEqual(90);
        expect(ex.script.en.trim().length).toBeGreaterThan(0);
        expect(ex.captions.en.length).toBeGreaterThan(0);
        expect(ex.captions.en[0]!.startSeconds).toBe(0);
        expect(ex.captions.en.at(-1)!.endSeconds).toBe(ex.durationSeconds);
        for (const cue of ex.captions.en) {
          expect(cue.startSeconds).toBeGreaterThanOrEqual(0);
          expect(cue.startSeconds).toBeLessThan(cue.endSeconds);
          expect(cue.endSeconds).toBeLessThanOrEqual(ex.durationSeconds);
          expect(cue.text.trim().length).toBeGreaterThan(0);
        }
        const explainerText = [ex.script.en, ...ex.captions.en.map((c) => c.text)].join(" ");
        expect(explainerText).not.toMatch(/\b(Ana|Ben|Cleo|Dev|Cy|Dana|Eli|player|players|opponent|opponents|worked example)\b/i);
      });

      it("sets think time, shorter on later plays", () => {
        expect(m.thinkSeconds.first).toBeGreaterThan(0);
        expect(m.thinkSeconds.later).toBeGreaterThan(0);
        expect(m.thinkSeconds.later).toBeLessThanOrEqual(m.thinkSeconds.first);
      });

      it("ends a simulated run with an unmasking view of its type", () => {
        const { unmasking } = runToResult(m, 700, m.guestCounts[0]);
        expect(unmasking).toMatchObject({ type: m.type });
      });

      it("names its kind and the guest counts it allows, two for a Duel match", () => {
        expect(["duel", "salon"]).toContain(m.kind);
        if (m.kind === "duel") expect(m.guestCounts).toEqual([2]);
      });

      for (const count of m.guestCounts) {
        it(`plays one simulated run with ${count} guests to a Ranking of them all`, () => {
          const { ranking } = runToResult(m, 700, count);
          expect(ranking.flat().sort()).toEqual(Array.from({ length: count }, (_, i) => `g${i}`).sort());
          if (m.kind === "duel") expect([1, 2]).toContain(ranking.length);
        });
      }
    });
  }
});

describe("library entry checks reject an incomplete match", () => {
  const good = LIBRARY[0]!;
  it("fails a match missing its explainer, Rules card or think times", () => {
    expect(entryProblems(good)).toEqual([]);
    expect(entryProblems({ ...good, explainer: { ...good.explainer, video: " " } })).toContain("explainer");
    expect(entryProblems({ ...good, explainer: { ...good.explainer, durationSeconds: 0 } })).toContain("explainer");
    expect(entryProblems({ ...good, explainer: { ...good.explainer, script: { en: " " } } })).toContain("explainer");
    expect(entryProblems({ ...good, explainer: { ...good.explainer, captions: { en: [] } } })).toContain("explainer");
    expect(entryProblems({ ...good, explainer: { ...good.explainer, captions: { en: [{ startSeconds: 5, endSeconds: 5, text: "bad" }] } } })).toContain("explainer");
    expect(entryProblems({ ...good, explainer: { ...good.explainer, captions: { en: [{ startSeconds: 0, endSeconds: good.explainer.durationSeconds + 1, text: "over" }] } } })).toContain("explainer");
    expect(entryProblems({ ...good, rulesSummary: " " })).toContain("rules summary");
    expect(entryProblems({ ...good, rulesCard: { goal: " ", play: ["x"], win: ["y"], limits: ["z"] } })).toContain("Rules card");
    expect(entryProblems({ ...good, rulesCard: { goal: "g", play: [], win: ["y"], limits: ["z"] } })).toContain("Rules card");
    expect(entryProblems({ ...good, rulesCard: { goal: "g", play: ["x"], win: [], limits: ["z"] } })).toContain("Rules card");
    expect(entryProblems({ ...good, rulesCard: { goal: "g", play: ["x"], win: ["y"], limits: [] } })).toContain("Rules card");
    expect(entryProblems({ ...good, translations: {} })).toContain("Arabic translation");
    expect(entryProblems({ ...good, translations: { ar: { ...good.translations!.ar!, name: " " } } })).toContain("Arabic translation");
    expect(entryProblems({ ...good, translations: { ar: { ...good.translations!.ar!, rulesCard: { ...good.translations!.ar!.rulesCard, win: [] } } } })).toContain("Arabic translation");
    expect(entryProblems({ ...good, explainer: { ...good.explainer, captions: { en: good.explainer.captions.en } } })).toContain("Arabic translation");
    expect(entryProblems({ ...good, thinkSeconds: { first: 0, later: 30 } })).toContain("think times");
    expect(entryProblems({ ...good, thinkSeconds: { first: 90, later: undefined as never } })).toContain("think times");
  });

  it("fails a match with no guest counts, or a count outside its kind", () => {
    expect(entryProblems({ ...good, guestCounts: [] })).toContain("guest counts");
    expect(entryProblems({ ...good, guestCounts: [2, 3] })).toContain("guest counts");
    expect(entryProblems({ ...good, kind: "salon", guestCounts: [2, 3] })).toContain("guest counts");
    expect(entryProblems({ ...good, kind: "salon", guestCounts: [9] })).toContain("guest counts");
    expect(entryProblems({ ...good, kind: "salon", guestCounts: [3, 4, 8] })).toEqual([]);
  });
});

describe("every match in the library", () => {
  it("passes the entry checks", () => {
    for (const m of LIBRARY) expect(entryProblems(m), m.name).toEqual([]);
  });
});
