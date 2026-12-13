import { describe, expect, it } from "vitest";
import { pageant, type PageantState } from "../../src/engine/pageant/pageant";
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
