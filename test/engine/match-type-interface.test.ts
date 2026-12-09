import { describe, expect, it } from "vitest";
import { MATCH_TYPES } from "../../src/engine/match-type";
import { LIBRARY } from "../../src/content/library";
import type { MatchType } from "../../src/engine/match-type";

describe("every match type listens for presence and leaving", () => {
  for (const def of LIBRARY) {
    it(`${def.name}: presence and leave leave what a guest sees as it was`, () => {
      const type = MATCH_TYPES[def.type] as unknown as MatchType;
      const { state } = type.start(def, ["g0", "g1"], 3, 0);
      const seen = (s: unknown) => JSON.stringify(type.viewFor(s as never, "g0"));
      expect(seen(type.presence(state, "g0", false, 5))).toBe(seen(state));
      expect(seen(type.presence(state, "g0", true, 6))).toBe(seen(state));
      expect(type.leave(state, "g1", 7)).toBe(state);
    });
  }
});
