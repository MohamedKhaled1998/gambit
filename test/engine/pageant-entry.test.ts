import { expect, it } from "vitest";
import { entryProblems } from "../../src/content/entry-checks";
import { viewFor } from "../../src/engine/game";
import { foyerWith, intoPlay, must } from "./sim";

it("draws The Pageant from the allowed matches and teaches it in both languages", () => {
  const foyer = must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-pageant"] }, 0);
  const state = must(foyer, { type: "start", guest: "g0" }, 1000);
  const view = viewFor(state, "g0");
  expect(view).toMatchObject({ phase: "match", match: { matchId: "the-pageant", intro: { step: "video", deadline: 58000 } } });
  expect(entryProblems(state.match!.def)).toEqual([]);
  expect(state.match!.def).toMatchObject({
    thinkSeconds: { first: 90, later: 30 },
    translations: { ar: { name: "الاستعراض" } },
  });
});

it("unmasks a tied Pageant for the guests and Gallery and replays fresh Processions without scoring the tie", () => {
  let state = must(foyerWith(2, 3), { type: "join", guest: "o0", name: "Onlooker", role: "watch" }, 0);
  state = must(state, { type: "setAllowedMatches", guest: "g0", matches: ["the-pageant"] }, 0);
  state = intoPlay(must(state, { type: "start", guest: "g0" }, 1000), 1000);

  const sequences: string[][] = [[], [], []];
  let now = 1000;
  for (let audience = viewFor(state, "o0"); audience?.phase === "match" && !audience.match.intro; audience = viewFor(state, "o0")) {
    const view = audience.match.view;
    if (view?.type !== "pageant") throw new Error("expected a Pageant");
    if (view.flag?.parade === 0) sequences[view.procession]!.push(view.flag.code);
    now = state.deadline!;
    state = must(state, { type: "tick" }, now);
  }

  for (const guest of ["g0", "g1", "o0"]) {
    const view = viewFor(state, guest);
    expect(view?.series).toMatchObject({ results: [], wins: { g0: 0, g1: 0 } });
    if (view?.phase !== "match") throw new Error("expected a replay");
    expect(view.match.intro).toMatchObject({ step: "think", deadline: now + 30_000 });
    expect(view.match.tied).toMatchObject({
      ranking: [["g0", "g1"]],
      pageant: { type: "pageant", decidedBy: "tie", processions: sequences.map((sequence) => ({ sequence })) },
    });
  }

  state = intoPlay(state, now);
  const fresh: string[] = [];
  for (let audience = viewFor(state, "o0"); audience?.phase === "match" && audience.match.view?.type === "pageant"; audience = viewFor(state, "o0")) {
    const view = audience.match.view;
    if (view.step === "search") break;
    if (view.flag?.parade === 0) fresh.push(view.flag.code);
    now = state.deadline!;
    state = must(state, { type: "tick" }, now);
  }
  expect(fresh).toHaveLength(8);
  expect(fresh).not.toEqual(sequences[0]);

  for (let audience = viewFor(state, "o0"); audience?.phase === "match" && audience.match.view?.type === "pageant"; audience = viewFor(state, "o0")) {
    if (audience.match.view.step === "search") {
      state = must(state, { type: "seal", guest: "g0" }, now + 100);
      state = must(state, { type: "seal", guest: "g1" }, now + 200);
    }
    now = state.deadline!;
    state = must(state, { type: "tick" }, now);
  }
  expect(viewFor(state, "o0")).toMatchObject({
    phase: "break",
    series: { wins: { g0: 1, g1: 0 }, results: [{ matchId: "the-pageant", winner: "g0" }] },
    match: { ranking: [["g0"], ["g1"]], pageant: { type: "pageant", decidedBy: "sealTime" } },
  });
});
