import { expect, it } from "vitest";
import { entryProblems } from "../../src/content/entry-checks";
import { viewFor } from "../../src/engine/game";
import { foyerWith, must } from "./sim";

it("draws The Pageant from the allowed matches and teaches it in both languages", () => {
  const foyer = must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-pageant"] }, 0);
  const state = must(foyer, { type: "start", guest: "g0" }, 1000);
  const view = viewFor(state, "g0");
  expect(view).toMatchObject({ phase: "match", match: { matchId: "the-pageant", intro: { step: "video", deadline: 57000 } } });
  expect(entryProblems(state.match!.def)).toEqual([]);
  expect(state.match!.def).toMatchObject({
    thinkSeconds: { first: 90, later: 30 },
    translations: { ar: { name: "الاستعراض" } },
  });
});
