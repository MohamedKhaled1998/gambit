import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageant, type PageantState } from "../../src/engine/pageant/pageant";
import { THE_CAVALCADE } from "../../src/content/pageant";
import { PAGEANT_PROCESSIONS } from "../../src/engine/pageant/data";
import type { PageantAction, PageantDef } from "../../src/shared/types";

const def: PageantDef = {
  id: "pageant",
  type: "pageant",
  name: "The Pageant",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "", durationSeconds: 0, script: { en: "" }, captions: { en: [] } },
  thinkSeconds: { first: 90, later: 30 },
  processions: PAGEANT_PROCESSIONS,
};

const seed = 42;
const searchAt = 28_000;
const deadline = 68_000;
function start() {
  return pageant.start(def, ["ana", "ben"], seed, 0).state;
}

function view(state: PageantState, guest = "ana") {
  return pageant.viewFor(state, guest);
}

function act(state: PageantState, action: PageantAction, guest = "ana", now = searchAt): PageantState {
  const applied = pageant.apply(state, action, guest, now);
  if (!applied.ok) throw new Error(applied.reason);
  return applied.state;
}

describe("The Pageant's Parades and Search", () => {
  it("keeps each Procession's configured columns through Search, reveal and unmasking", () => {
    const gridColumns = [3, 8, 5];
    const processions = def.processions.map((settings, index) => ({ ...settings, gridColumns: gridColumns[index]! }));
    let { state } = pageant.start({ ...def, processions }, ["ana", "ben"], seed, 0);
    for (const [index, columns] of gridColumns.entries()) {
      while (view(state).step !== "search") state = pageant.tick(state, pageant.nextDeadline(state)!);
      const search = view(state, "onlooker").search!;
      expect(search.gridColumns).toBe(columns);
      state = pageant.tick(state, pageant.nextDeadline(state)!);
      expect(view(state, "onlooker")).toMatchObject({
        step: "reveal", procession: index, reveal: { grid: search.grid, gridColumns: columns },
      });
      state = pageant.tick(state, pageant.nextDeadline(state)!);
    }
    expect(pageant.unmasking(state)?.processions.map((reveal) => reveal.gridColumns)).toEqual(gridColumns);
  });

  it("shows one flag at a time, with exact pauses and a gap before the Search", () => {
    const first = start();
    const flag = view(first).flag;
    expect(flag).toMatchObject({ parade: 0, index: 0, startsAt: 0, durationMs: 1_200 });
    expect(pageant.nextDeadline(first)).toBe(1_200);
    expect(view(pageant.tick(first, 1_199)).flag).toEqual(flag);
    expect(view(pageant.tick(first, 1_200)).flag).toMatchObject({ parade: 0, index: 1, startsAt: 1_200 });
    expect(view(pageant.tick(first, 9_600))).toMatchObject({ step: "pause", flag: null });
    expect(view(pageant.tick(first, 10_100)).flag).toEqual({ ...flag, parade: 1, startsAt: 10_100, durationMs: 1_000 });
    expect(view(pageant.tick(first, 25_000))).toMatchObject({ step: "gap", flag: null, search: null });
    expect(view(pageant.tick(first, searchAt - 1)).step).toBe("gap");
    const search = pageant.tick(first, searchAt);
    expect(view(search)).toMatchObject({ step: "search", flag: null, search: { trueCount: 3 } });
    expect(pageant.nextDeadline(search)).toBe(deadline);
  });

  it("keeps marks private and changeable within the tray's limit", () => {
    const first = start();
    expect(pageant.apply(first, { type: "mark", cell: 0 }, "ana", 0).ok).toBe(false);
    let search = pageant.tick(first, searchAt);
    const before = view(search, "ben");
    for (const cell of [0, 1, 2]) search = act(search, { type: "mark", cell });
    expect(view(search).search?.marks).toEqual([0, 1, 2]);
    expect(view(search, "ben")).toEqual(before);
    expect(view(search, "onlooker")).toEqual(before);
    expect(pageant.apply(search, { type: "mark", cell: 3 }, "ana", searchAt)).toMatchObject({ ok: false, reason: "all slots are filled" });
    expect(pageant.apply(search, { type: "unmark", cell: 12 }, "ana", searchAt)).toMatchObject({ ok: false, reason: "no such flag" });
    search = act(search, { type: "unmark", cell: 1 });
    search = act(search, { type: "mark", cell: 3 });
    expect(view(search).search?.marks).toEqual([0, 2, 3]);
  });

  it("makes Seal final and reveals immediately when both guests seal", () => {
    let search = pageant.tick(start(), searchAt);
    search = act(search, { type: "mark", cell: 0 });
    search = act(search, { type: "seal" }, "ana", searchAt + 1_200);
    expect(view(search).search).toMatchObject({ sealed: true, ready: { ready: 1, of: 2 } });
    expect(view(search, "ben").search).toMatchObject({ marks: [], sealed: false, ready: { ready: 1, of: 2 } });
    expect(pageant.apply(search, { type: "mark", cell: 1 }, "ana", searchAt + 1_200)).toMatchObject({ ok: false, reason: "you have already submitted" });
    expect(pageant.apply(search, { type: "unmark", cell: 0 }, "ana", searchAt + 1_200).ok).toBe(false);
    const reveal = act(search, { type: "seal" }, "ben", searchAt + 2_500);
    expect(view(reveal)).toMatchObject({
      step: "reveal",
      search: null,
      reveal: { guests: [{ guest: "ana", marks: [0], sealTimeMs: 1_200 }, { guest: "ben", marks: [], sightings: 0, sealTimeMs: 2_500 }] },
    });
    expect(pageant.nextDeadline(reveal)).toBe(40_500);
    expect(view(pageant.tick(reveal, 40_499)).step).toBe("reveal");
    expect(view(pageant.tick(reveal, 40_500))).toMatchObject({ step: "parade", procession: 1, reveal: null });
  });

  it("counts standing marks and gives a guest who never acted the full Search time", () => {
    const search = pageant.tick(start(), searchAt);
    const answer = view(pageant.tick(search, deadline)).reveal!.trueFlags[0]!;
    const marked = act(search, { type: "mark", cell: answer.cell }, "ana", deadline - 1);
    expect(pageant.apply(marked, { type: "unmark", cell: answer.cell }, "ana", deadline)).toMatchObject({ ok: false, reason: "time is up" });
    expect(view(pageant.tick(marked, deadline - 1)).step).toBe("search");
    const reveal = pageant.tick(marked, deadline);
    expect(view(reveal).reveal?.guests).toEqual([
      { guest: "ana", marks: [answer.cell], sightings: 1, sealTimeMs: 40_000 },
      { guest: "ben", marks: [], sightings: 0, sealTimeMs: 40_000 },
    ]);
  });

  it("keeps the Duel clock running for a guest away for the whole Search", () => {
    const first = start();
    const away = pageant.presence(first, "ben", false, 1_000);
    expect(view(pageant.tick(away, 1_200), "ben").flag).toMatchObject({ index: 1, startsAt: 1_200 });
    const search = pageant.tick(away, searchAt);
    const anaSealed = act(search, { type: "seal" }, "ana", searchAt + 500);
    expect(view(anaSealed).step).toBe("search");
    const reveal = pageant.tick(anaSealed, deadline);
    expect(view(reveal).reveal?.guests[1]).toEqual({ guest: "ben", marks: [], sightings: 0, sealTimeMs: 40_000 });
  });
});

function playProcession(state: PageantState, trueMarks: number, decoys: number, seals: [number, number]) {
  let search = state;
  while (view(search).step !== "search") {
    search = pageant.tick(search, pageant.nextDeadline(search)!);
  }
  const endsAt = pageant.nextDeadline(search)!;
  const answer = view(pageant.tick(search, endsAt)).reveal!;
  const startsAt = endsAt - PAGEANT_PROCESSIONS[view(search).procession]!.searchMs;
  const trueCells = answer.trueFlags.map(({ cell }) => cell);
  const decoyCells = answer.grid.flatMap((_flag, cell) => trueCells.includes(cell) ? [] : [cell]);
  for (const cell of [...trueCells.slice(0, trueMarks), ...decoyCells.slice(0, decoys)]) {
    search = act(search, { type: "mark", cell }, "ana", startsAt);
  }
  const entries: [string, number][] = [["ana", seals[0]], ["ben", seals[1]]];
  entries.sort((a, b) => a[1] - b[1]);
  for (const [guest, ms] of entries) search = act(search, { type: "seal" }, guest, startsAt + ms);
  return search;
}

function firstParade(state: PageantState) {
  const sequence = [];
  for (let flag = view(state).flag; flag?.parade === 0; flag = view(state).flag) {
    sequence.push(flag.code);
    state = pageant.tick(state, pageant.nextDeadline(state)!);
  }
  return sequence;
}

describe("The Pageant's Ranking", () => {
  it("ends after the reveal when the lead exceeds the Sightings still available", () => {
    const first = playProcession(start(), 3, 0, [2_000, 1_000]);
    const second = playProcession(pageant.tick(first, pageant.nextDeadline(first)!), 3, 1, [2_000, 1_000]);
    expect(view(second).totals).toEqual([
      { guest: "ana", sightings: 6, sealTimeMs: 4_000 },
      { guest: "ben", sightings: 0, sealTimeMs: 2_000 },
    ]);
    expect(pageant.result(second)).toBeNull();
    expect(pageant.unmasking(second)).toBeNull();
    const done = pageant.tick(second, pageant.nextDeadline(second)!);
    expect(pageant.result(done)).toEqual([["ana"], ["ben"]]);
    expect(pageant.unmasking(done)).toEqual({
      type: "pageant",
      processions: [
        { ...view(first).reveal, sequence: firstParade(start()) },
        { ...view(second).reveal, sequence: firstParade(pageant.tick(first, pageant.nextDeadline(first)!)) },
      ],
      totals: view(done).totals,
      decidedBy: "sightings",
    });
  });

  it("continues when the lead is exactly the Sightings still available", () => {
    const first = playProcession(start(), 3, 0, [2_000, 1_000]);
    const second = playProcession(pageant.tick(first, pageant.nextDeadline(first)!), 2, 0, [2_000, 1_000]);
    const third = pageant.tick(second, pageant.nextDeadline(second)!);
    expect(view(third)).toMatchObject({ procession: 2, step: "parade" });
    expect(pageant.result(third)).toBeNull();
  });

  it("orders equal Sightings by the sum of the server-rounded seal times", () => {
    const first = playProcession(start(), 0, 1, [800, 1_049]);
    const second = playProcession(pageant.tick(first, pageant.nextDeadline(first)!), 0, 0, [1_049, 900]);
    const third = playProcession(pageant.tick(second, pageant.nextDeadline(second)!), 0, 0, [1_051, 900]);
    const done = pageant.tick(third, pageant.nextDeadline(third)!);
    expect(view(done).totals).toEqual([
      { guest: "ana", sightings: 0, sealTimeMs: 2_900 },
      { guest: "ben", sightings: 0, sealTimeMs: 2_800 },
    ]);
    expect(pageant.result(done)).toEqual([["ben"], ["ana"]]);
    expect(pageant.unmasking(done)).toMatchObject({ decidedBy: "sealTime" });
  });
});

describe.each([2, 3, 4, 5, 6, 7, 8])("Pageant hidden information with %i guests", (count) => {
  const guests = Array.from({ length: count }, (_, i) => `g${i}`);
  const entry = count === 2 ? def : THE_CAVALCADE;
  it("keeps a guest's marks and seal time hidden and publishes only the anonymous sealed count", () => {
    fc.assert(fc.property(
      fc.integer(),
      fc.uniqueArray(fc.integer({ min: 0, max: 11 }), { minLength: 1, maxLength: 3 }),
      fc.integer({ min: 100, max: 39_800 }),
      fc.integer({ min: 0, max: count - 1 }),
      (seed, marks, time, seat) => {
        const guest = guests[seat]!;
        const rival = guests[(seat + 1) % count]!;
        const search = pageant.tick(pageant.start(entry, guests, seed, 0).state, searchAt);
        const marked = marks.reduce((state, cell) => act(state, { type: "mark", cell }, guest), search);
        const sealed = act(marked, { type: "seal" }, guest, searchAt + time);
        const laterSeal = act(search, { type: "seal" }, guest, searchAt + time + 100);
        const otherSeal = act(search, { type: "seal" }, rival, searchAt + time);
        for (const observer of [...guests.filter((g) => g !== guest), "onlooker"]) {
          const before = view(search, observer);
          expect(view(marked, observer)).toEqual(before);
          expect(view(sealed, observer)).toEqual({
            ...before,
            search: { ...before.search, ready: { ready: 1, of: count } },
          });
          expect(view(laterSeal, observer)).toEqual(view(sealed, observer));
        }
        expect(view(otherSeal, "onlooker")).toEqual(view(sealed, "onlooker"));
      },
    ));
  });

  it("keeps the true flags and unshown sequence out of every view before the reveal", () => {
    fc.assert(fc.property(fc.integer(), fc.integer({ min: 0, max: 5 }), (seed, shown) => {
      const first = pageant.start(entry, guests, seed, 0).state;
      const parade = pageant.tick(first, shown * 1_200);
      const original = first.processions[0]!;
      const sequence = [...original.sequence];
      [sequence[6], sequence[7]] = [sequence[7]!, sequence[6]!];
      const decoy = original.grid.find((code) => !original.trueFlags.includes(code))!;
      const hiddenChanges = [
        { ...original, sequence },
        { ...original, trueFlags: [decoy, ...original.trueFlags.slice(1)] },
      ];
      for (const changed of hiddenChanges) {
        const variant = { ...parade, processions: [changed, ...first.processions.slice(1)] };
        for (const observer of [...guests, "onlooker"]) {
          expect(view(variant, observer)).toEqual(view(parade, observer));
          expect(view(pageant.tick(variant, searchAt), observer)).toEqual(view(pageant.tick(parade, searchAt), observer));
        }
      }
    }));
  });
});
