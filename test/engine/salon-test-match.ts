import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { GuestId, MatchDef } from "../../src/shared/types";

/** A test-only Salon match type: it starts, remembers its guests in the order it was given them, and never ends. It is never in the library. */
export interface TestSalonState {
  guests: GuestId[];
  /** Set by a test (see `finishWith` in the Soirée tests) to end the match; null while it runs. */
  ranking: GuestId[][] | null;
}

const testSalon: MatchType<MatchDef, TestSalonState, never> = {
  start: (_def, guests) => ({ state: { guests: [...guests], ranking: null }, seed: 0 }),
  apply: () => ({ ok: false, reason: "no such step is running" }),
  tick: (s) => s,
  nextDeadline: () => null,
  viewFor: () => null,
  unmasking: () => null,
  presence: (s) => s,
  leave: (s) => s,
  result: (s) => s.ranking,
};

MATCH_TYPES.testSalon = testSalon;

const entry = (id: string, name: string, guestCounts: number[]): MatchDef =>
  ({
    id,
    name,
    type: "testSalon",
    kind: "salon",
    guestCounts,
    rulesSummary: "A test match.",
    rulesCard: { goal: "A test match.", play: ["A test match."], win: ["A test match."], limits: ["A test match."] },
    explainer: { video: "test-salon", durationSeconds: 5, script: { en: "A test match." }, captions: { en: [{ startSeconds: 0, endSeconds: 5, text: "A test match." }] } },
    thinkSeconds: { first: 30, later: 10 },
  }) as MatchDef;

export const TEST_SALON_ANY = entry("test-salon-any", "Test Salon (any)", [3, 4, 5, 6, 7, 8]);
export const TEST_SALON_MID = entry("test-salon-mid", "Test Salon (four to six)", [4, 5, 6]);
