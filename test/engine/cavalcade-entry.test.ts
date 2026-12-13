import { expect, it } from "vitest";
import { entryProblems } from "../../src/content/entry-checks";
import { newGame, viewFor } from "../../src/engine/game";
import type { GameState } from "../../src/shared/types";
import { intoPlay, must } from "./sim";

it.each([3, 4, 5, 6, 7, 8])("draws The Cavalcade and teaches it in both languages for %i guests", (count) => {
  let foyer = newGame(42, "salon");
  for (let i = 0; i < count; i++) foyer = must(foyer, { type: "join", guest: `g${i}`, name: `Guest ${i}` });
  foyer = must(foyer, { type: "setAllowedMatches", guest: "g0", matches: ["the-cavalcade"] });
  const state = must(foyer, { type: "start", guest: "g0" }, 1000);
  expect(viewFor(state, "g0")).toMatchObject({
    phase: "match", match: { matchId: "the-cavalcade", intro: { step: "video" } },
  });
  expect(entryProblems(state.match!.def)).toEqual([]);
  expect(state.match!.def).toMatchObject({
    name: "The Cavalcade",
    thinkSeconds: { first: 90, later: 30 },
    translations: { ar: { name: "استعراض الفرسان" } },
    explainer: { video: "cavalcade" },
  });
});

it("counts only guests who are here when Search opens and when they reconnect", () => {
  let state = newGame(42, "salon");
  for (const guest of ["g0", "g1", "g2", "g3"]) state = must(state, { type: "join", guest, name: guest });
  state = must(state, { type: "setAllowedMatches", guest: "g0", matches: ["the-cavalcade"] });
  state = must(state, { type: "start", guest: "g0" });
  state = must(state, { type: "presence", present: ["g0", "g1", "g2"] }, 100);
  state = intoPlay(state, 200);
  state = must(state, { type: "tick" }, 28_200);
  expect(viewFor(state, "g0")).toMatchObject({ match: { view: { search: { ready: { ready: 0, of: 3 } } } } });
  state = must(state, { type: "seal", guest: "g0" }, 29_200);
  state = must(state, { type: "presence", present: ["g0", "g1", "g2", "g3"] }, 29_300);
  expect(viewFor(state, "g0")).toMatchObject({ match: { view: { search: { ready: { ready: 1, of: 4 } } } } });
});

it("clears a leaver's current marks before revealing when everyone else has sealed", () => {
  let state = newGame(42, "salon");
  for (const guest of ["g0", "g1", "g2", "g3"]) state = must(state, { type: "join", guest, name: guest });
  state = must(state, { type: "setAllowedMatches", guest: "g0", matches: ["the-cavalcade"] });
  state = intoPlay(must(state, { type: "start", guest: "g0" }), 0);
  state = must(state, { type: "tick" }, 28_000);
  state = must(state, { type: "mark", guest: "g3", cell: 0 }, 28_100);
  for (const guest of ["g0", "g1", "g2"]) state = must(state, { type: "seal", guest }, 28_200);
  expect(viewFor(state, "g0")).toMatchObject({ match: { view: { search: { ready: { ready: 3, of: 4 } } } } });
  const seatOrder = viewFor(state, "g0")!.guests.map(({ id }) => id);
  state = must(state, { type: "leave", guest: "g3" }, 28_300);
  expect(viewFor(state, "g0")).toMatchObject({
    match: { view: { step: "reveal", reveal: { guests: seatOrder.map((guest) =>
      guest === "g3" ? { guest, marks: [], sightings: 0, sealTimeMs: 40_000 } : { guest },
    ) } } },
  });
});

function table(state: GameState, guest = "g0") {
  const view = viewFor(state, guest);
  if (view?.phase !== "match" || view.match.view?.type !== "pageant") throw new Error("The Cavalcade is not in play");
  return view.match.view;
}

it("plays all three Processions, shares level places and ranks leavers below the table", () => {
  let state = newGame(42, "salon");
  for (let i = 0; i < 6; i++) state = must(state, { type: "join", guest: `g${i}`, name: `Guest ${i}` });
  state = must(state, { type: "join", guest: "watcher", name: "Watcher", role: "watch" });
  state = must(state, { type: "setAllowedMatches", guest: "g0", matches: ["the-cavalcade"] });
  state = must(state, { type: "setSoireeLength", guest: "g0", length: "single" });
  state = intoPlay(must(state, { type: "start", guest: "g0" }), 0);
  state = must(state, { type: "leave", guest: "g4" }, 100);
  state = must(state, { type: "leave", guest: "g5" }, 200);
  const seats = viewFor(state, "watcher")!.guests.map(({ id }) => id);

  for (let i = 0; i < 3; i++) {
    const seen = new Set<string>();
    let now = 0;
    expect(table(state)).toMatchObject({ step: "parade", procession: i });
    while (table(state).step !== "search") {
      const stage = table(state);
      if (stage.flag) seen.add(stage.flag.code);
      now = stage.deadline!;
      state = must(state, { type: "tick" }, now);
    }
    const search = table(state).search!;
    expect(search.ready).toEqual({ ready: 0, of: 4 });
    const trueCells = search.grid.flatMap((code, cell) => seen.has(code) ? [cell] : []);
    for (const cell of trueCells) state = must(state, { type: "mark", guest: "g0", cell }, now);
    if (i === 2) {
      for (const guest of ["g1", "g2", "g3"]) state = must(state, { type: "mark", guest, cell: trueCells[0]! }, now);
    }
    expect(table(state, "watcher").search).toEqual({ ...search, marks: [], sealed: false });
    for (const guest of ["g0", "g1", "g2"]) state = must(state, { type: "seal", guest }, now + 500);
    state = must(state, { type: "seal", guest: "g3" }, now + 800);
    const reveal = table(state, "watcher");
    expect(reveal.reveal?.guests.map(({ guest }) => guest)).toEqual(seats);
    expect(reveal.totals.map(({ guest }) => guest)).toEqual(seats);
    state = must(state, { type: "tick" }, reveal.deadline!);
  }

  const finished = viewFor(state, "watcher");
  const sharedPlace = seats.filter((guest) => guest === "g1" || guest === "g2");
  expect(finished).toMatchObject({
    phase: "ended",
    match: { ranking: [["g0"], sharedPlace, ["g3"], ["g5"], ["g4"]] },
  });
  if (finished?.phase !== "ended") throw new Error("The Cavalcade did not end");
  expect(finished.series?.soiree?.rankings).toHaveLength(1);
  expect(finished.match?.pageant?.processions.map(({ guests }) => guests.map(({ guest }) => guest))).toEqual([seats, seats, seats]);
});

it("carries prior leavers into the next Cavalcade as absent and last", () => {
  let state = newGame(42, "salon");
  for (const guest of ["g0", "g1", "g2", "g3"]) state = must(state, { type: "join", guest, name: guest });
  state = must(state, { type: "setAllowedMatches", guest: "g0", matches: ["the-cavalcade"] });
  state = intoPlay(must(state, { type: "start", guest: "g0" }), 0);
  state = must(state, { type: "leave", guest: "g3" }, 200);
  state = must(state, { type: "tick" }, 300_000);
  expect(viewFor(state, "g0")).toMatchObject({ phase: "break" });
  for (const guest of ["g0", "g1", "g2"]) state = must(state, { type: "ready", guest }, 300_100);
  state = intoPlay(state, 300_200);
  state = must(state, { type: "leave", guest: "g2" }, 300_300);
  state = must(state, { type: "leave", guest: "g1" }, 300_400);
  state = must(state, { type: "presence", present: ["g0", "g1", "g2", "g3"] }, 300_500);
  state = must(state, { type: "tick" }, 328_200);
  expect(table(state).search?.ready).toEqual({ ready: 0, of: 1 });
  state = must(state, { type: "tick" }, 600_000);
  expect(viewFor(state, "g0")).toMatchObject({
    phase: "ended",
    match: { ranking: [["g0"], ["g1"], ["g2"], ["g3"]], pageant: { decidedBy: "sightings" } },
  });
});

it("waits for a returning guest when another guest drops in the same presence update", () => {
  let state = newGame(42, "salon");
  for (const guest of ["g0", "g1", "g2"]) state = must(state, { type: "join", guest, name: guest });
  state = must(state, { type: "setAllowedMatches", guest: "g0", matches: ["the-cavalcade"] });
  state = must(state, { type: "start", guest: "g0" });
  const [dropping, returning] = viewFor(state, "g0")!.guests.map(({ id }) => id).filter((guest) => guest !== "g0");
  state = must(state, { type: "presence", present: ["g0", dropping!] }, 100);
  state = intoPlay(state, 200);
  state = must(state, { type: "tick" }, 28_200);
  state = must(state, { type: "seal", guest: "g0" }, 29_200);
  state = must(state, { type: "presence", present: ["g0", returning!] }, 29_300);
  expect(table(state).search?.ready).toEqual({ ready: 1, of: 2 });
});
