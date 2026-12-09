import { MATCH_TYPES } from "../../src/engine/match-type";
import type { GuestId, MatchDef } from "../../src/shared/types";

/** A test-only Salon match type: it starts, remembers its guests in the order it was given them, and never ends. It is never in the library. */
const never = (): never => {
  throw new Error("the test Salon match plays nothing");
};

export interface TestSalonState {
  guests: GuestId[];
  /** Set by a test (see `finishWith` in the Soirée tests) to end the match; null while it runs. */
  ranking: GuestId[][] | null;
}

MATCH_TYPES.testSalon = {
  start: (_def: never, guests: readonly GuestId[]) => ({ state: { guests: [...guests], ranking: null }, seed: 0 }),
  apply: () => ({ ok: false, reason: "no such step is running" }),
  tick: (s: unknown) => s,
  nextDeadline: () => null,
  viewFor: () => null,
  unmasking: () => null,
  presence: (s: unknown) => s,
  leave: (s: unknown) => s,
  result: (s: TestSalonState) => s.ranking,
} as unknown as (typeof MATCH_TYPES)[string];
void never;

const entry = (id: string, name: string, guestCounts: number[]): MatchDef =>
  ({
    id,
    name,
    type: "testSalon",
    kind: "salon",
    guestCounts,
    rulesSummary: "A test match.",
    workedExample: "A test match.",
    rulesCard: "A test match.",
    prelude: [{ seconds: 5, caption: "A test match." }],
    thinkSeconds: { first: 30, later: 10 },
  }) as MatchDef;

export const TEST_SALON_ANY = entry("test-salon-any", "Test Salon (any)", [3, 4, 5, 6, 7, 8]);
export const TEST_SALON_MID = entry("test-salon-mid", "Test Salon (four to six)", [4, 5, 6]);
