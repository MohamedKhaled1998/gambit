import { describe, expect, it } from "vitest";
import { MATCH_TYPES } from "../../src/engine/match-type";
import { LIBRARY } from "../../src/content/library";
import type { MatchType } from "../../src/engine/match-type";

describe("every match type listens for presence and leaving", () => {
  for (const def of LIBRARY) {
    it(`${def.name}: accepts presence and leave without error, leaving Duel views unchanged`, () => {
      const type = MATCH_TYPES[def.type] as unknown as MatchType;
      const { state } = type.start(def, ["g0", "g1", "g2"].slice(0, def.guestCounts[0]), 3, 0);
      const seen = (s: unknown) => JSON.stringify(type.viewFor(s as never, "g0"));
      if (def.kind === "duel") {
        expect(seen(type.presence(state, "g0", false, 5))).toBe(seen(state));
        expect(seen(type.presence(state, "g0", true, 6))).toBe(seen(state));
        // A Duel match ignores leaving (the game forfeits the series); a Salon match settles the leaver, tested with the match.
        expect(type.leave(state, "g1", 7)).toBe(state);
      } else {
        const away = type.presence(state, "g0", false, 5);
        expect(seen(away)).toBeTruthy();
        expect(seen(type.presence(away, "g0", true, 6))).toBeTruthy();
        expect(seen(type.leave(state, "g1", 7))).toBeTruthy();
      }
    });
  }
});
