import { describe, expect, it } from "vitest";
import passwordsJson from "../../src/content/murmur/passwords.json";
import vocabularyJson from "../../src/content/murmur/vocabulary.json";
import { apply, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import { MATCH_TYPES } from "../../src/engine/match-type";
import { createMurmur, type MurmurAction, type MurmurState } from "../../src/engine/murmur/murmur";
import { bundledTable, type MurmurTable } from "../../src/engine/murmur/table";
import { GRACE_MS } from "../../src/engine/turn-order";
import type { Action, GameState, GuestView, MurmurDef, MurmurUnmasking, MurmurView, Rejection } from "../../src/shared/types";
import { intoPlay, must } from "./sim";

const VOCABULARY = [
  "pw0", "pw1", "pw2", "pw3", "pw4", "pw5", "pw6", "pw7", "pw8",
  "pw9", "pw10", "pw11", "pw12", "pw13", "pw14", "pw15", "pw16", "pw17",
  "banned0", "banned1",
  "hot1", "hot2", "barExact", "justUnderBar",
  "warmBest", "warmTieA", "warmTieB", "warmLow", "cool1", "cool2", "cool3", "cool4",
];

const PASSWORD_BANK = VOCABULARY.slice(0, 18);

function makeTable(): MurmurTable {
  const passwords: Record<string, string[]> = {};
  const nearness: Record<string, [string, number][]> = {};
  const fixedScores: Record<string, number> = {
    hot1: 98.2,
    hot2: 96.5,
    barExact: 95.0,
    justUnderBar: 94.9,
    warmBest: 91.0,
    warmTieA: 82.4,
    warmTieB: 82.4,
    warmLow: 70.0,
    cool1: 45.0,
    cool2: 30.0,
    cool3: 20.0,
    cool4: 10.0,
    banned0: 99.1,
    banned1: 60.0,
  };
  for (const pw of PASSWORD_BANK) {
    passwords[pw] = [pw, "banned0", "banned1"];
    const entries: [string, number][] = VOCABULARY
      .filter((w) => w !== pw)
      .map((w, idx) => [w, fixedScores[w] ?? Number((40 - idx * 0.5).toFixed(1))]);
    entries.sort((a, b) => b[1] - a[1]);
    nearness[pw] = entries;
  }
  return { passwords, nearness };
}

function makeDef(overrides: Partial<MurmurDef> = {}): MurmurDef {
  return {
    id: "the-murmur-test",
    name: "The Murmur",
    type: "murmur",
    kind: "salon",
    guestCounts: [3, 4, 5, 6],
    rulesSummary: "Test rules summary for The Murmur match type.",
    rulesCard: { goal: "Goal", play: ["Play"], win: ["Win"], limits: ["Limits"] },
    explainer: {
      video: "murmur",
      durationSeconds: 45,
      script: { en: "Script" },
      captions: { en: [{ startSeconds: 0, endSeconds: 45, text: "Script" }] },
    },
    thinkSeconds: { first: 90, later: 30 },
    dealtCount: 3,
    chooseSeconds: 10,
    veils: 3,
    bar: 95,
    murmursPerVeil: 6,
    searchSeconds: 45,
    guessSeconds: 25,
    revealBeat1Seconds: 2,
    revealBeat2Seconds: 3,
    shownSeconds: 4,
    keeperRoses: [1, 2, 3],
    listenerRoses: [3, 2, 1],
    vocabulary: VOCABULARY,
    passwordBank: PASSWORD_BANK,
    ...overrides,
  };
}

let tableRef = makeTable();
const engine = createMurmur(() => tableRef);
const T0 = 1_000;
const s = (n: number) => n * 1000;
const G3 = ["g0", "g1", "g2"];
const G4 = ["g0", "g1", "g2", "g3"];

const start = (guests = G3, seed = 42, def = makeDef()) => engine.start(def, guests, seed, T0).state;
const act = (st: MurmurState, action: MurmurAction, guest: string, now: number): MurmurState => {
  const r = engine.apply(st, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const refused = (st: MurmurState, action: MurmurAction, guest: string, now: number): Rejection => {
  const r = engine.apply(st, action, guest, now);
  if (r.ok) throw new Error("expected rejection");
  return r.reason;
};
const view = (st: MurmurState, guest: string): MurmurView => engine.viewFor(st, guest) as MurmurView;
const tickTo = (st: MurmurState, untilStep: MurmurState["step"]): MurmurState => {
  let cur = st;
  for (let i = 0; i < 40 && cur.step !== untilStep; i++) {
    const dl = engine.nextDeadline(cur);
    if (dl === null) break;
    cur = engine.tick(cur, dl);
  }
  return cur;
};

describe("The Murmur — MatchType registration, ending and Ranking", () => {
  it("is registered in MATCH_TYPES", () => {
    expect(MATCH_TYPES.murmur).toBeDefined();
  });

  it("returns null while running and ranks by Roses, then right Hunches, with shared places", () => {
    // Keeping 0 (g0): Veil 1 (+1), Veil 2 (+2), Veil 3 misses -> g0 = 3 Roses, 0 right
    // Keeping 1 (g1): g2 names in Veil 1 -> g2 = 3 Roses, 1 right
    // Keeping 2 (g2): g3 names in Veil 1 -> g3 = 3 Roses, 1 right
    // Keeping 3 (g3): misses Veil 1, g1 names in Veil 2 -> g1 = 2 Roses, 1 right
    // Ranking: g2 & g3 share 1st (3 Roses, 1 right), g0 3rd (3 Roses, 0 right), g1 4th (2 Roses, 1 right)
    let st = start(G4, 5);
    expect(engine.result(st)).toBeNull();
    let t = T0 + s(1);

    // Keeping 0 (g0)
    st = act(st, { type: "choose", password: st.dealt.g0![0]! }, "g0", t);
    st = act(st, { type: "murmur", word: "hot1" }, "g0", t + s(1));
    st = tickTo(st, "search"); // Veil 2
    st = act(st, { type: "murmur", word: "hot2" }, "g0", engine.nextDeadline(st)! - s(1));
    st = tickTo(st, "search"); // Veil 3
    st = tickTo(st, "choose"); // Veil 3 timeout -> shown -> g1 choose
    expect(engine.result(st)).toBeNull();

    // Keeping 1 (g1)
    const pw1 = st.dealt.g1![0]!;
    t = engine.nextDeadline(st)! - s(5);
    st = act(st, { type: "choose", password: pw1 }, "g1", t);
    st = act(st, { type: "murmur", word: "hot1" }, "g1", t + s(1));
    st = act(st, { type: "hunch", word: pw1 }, "g2", t + s(2));
    st = tickTo(st, "choose");

    // Keeping 2 (g2)
    const pw2 = st.dealt.g2![0]!;
    t = engine.nextDeadline(st)! - s(5);
    st = act(st, { type: "choose", password: pw2 }, "g2", t);
    st = act(st, { type: "murmur", word: "hot1" }, "g2", t + s(1));
    st = act(st, { type: "hunch", word: pw2 }, "g3", t + s(2));
    st = tickTo(st, "choose");

    // Keeping 3 (g3)
    const pw3 = st.dealt.g3![0]!;
    t = engine.nextDeadline(st)! - s(5);
    st = act(st, { type: "choose", password: pw3 }, "g3", t);
    st = tickTo(st, "guess"); // Veil 1 search timeout
    st = tickTo(st, "search"); // Veil 2 search
    st = act(st, { type: "murmur", word: "hot1" }, "g3", engine.nextDeadline(st)! - s(10));
    st = act(st, { type: "hunch", word: pw3 }, "g1", engine.nextDeadline(st)! - s(5));
    st = tickTo(st, "done");

    expect(st.step).toBe("done");
    expect(st.roses).toEqual({ g0: 3, g1: 2, g2: 3, g3: 3 });
    expect(st.rightHunches).toEqual({ g0: 0, g1: 1, g2: 1, g3: 1 });
    expect(engine.result(st)).toEqual([["g2", "g3"], ["g0"], ["g1"]]);
    expect(view(st, "g0").step).toBe("done");
  });
});

describe("The Murmur — Absent guests and Grace", () => {
  it("gives a Keeper absent when a search opens the 5 s Grace, then ends the search with no Murmur", () => {
    let st = start();
    st = engine.presence(st, "g0", false, T0 + s(1));
    expect(view(st, "g1").absent).toEqual(["g0"]);
    // Absent at choosing: 5 s Grace -> first dealt Password -> search opens
    expect(engine.nextDeadline(st)).toBe(T0 + s(1) + GRACE_MS);
    st = engine.tick(st, T0 + s(1) + GRACE_MS);
    expect(st.step).toBe("search");
    expect(st.password).toBe(st.dealt.g0![0]);

    // Search opened while Keeper is absent -> 5 s Grace
    const searchStart = T0 + s(1) + GRACE_MS;
    expect(engine.nextDeadline(st)).toBe(searchStart + GRACE_MS);
    expect(engine.tick(st, searchStart + GRACE_MS - 1).step).toBe("search");
    st = engine.tick(st, searchStart + GRACE_MS);
    expect(st.step).toBe("guess");
    expect(st.veils[0]!.murmurs).toEqual([]);
    expect(st.veils[0]!.echoIndex).toBeNull();
    expect(st.veils[0]!.clearedBar).toBe(false);
  });

  it("restores the full search deadline if the Keeper returns before Grace expires", () => {
    let st = start();
    st = engine.presence(st, "g0", false, T0 + s(1));
    st = engine.tick(st, T0 + s(1) + GRACE_MS); // search opens at T0 + 6s while g0 absent
    const searchStart = T0 + s(1) + GRACE_MS;
    expect(engine.nextDeadline(st)).toBe(searchStart + GRACE_MS);

    st = engine.presence(st, "g0", true, searchStart + s(2));
    expect(view(st, "g1").absent).toEqual([]);
    expect(engine.nextDeadline(st)).toBe(searchStart + s(45));
    st = act(st, { type: "murmur", word: "hot1" }, "g0", searchStart + s(10));
    expect(st.step).toBe("guess");
  });

  it("gives a Keeper who drops mid-search the 5 s Grace without cutting the deadline past 45 s", () => {
    let st = start();
    st = act(st, { type: "choose", password: st.dealt.g0![0]! }, "g0", T0 + s(1));
    st = act(st, { type: "murmur", word: "cool1" }, "g0", T0 + s(5));
    st = engine.presence(st, "g0", false, T0 + s(10));
    expect(engine.nextDeadline(st)).toBe(T0 + s(10) + GRACE_MS);

    // Returns before Grace -> restores original 45 s search deadline
    st = engine.presence(st, "g0", true, T0 + s(12));
    expect(engine.nextDeadline(st)).toBe(T0 + s(1) + s(45));

    // Drops again near end of search (43 s in -> 3 s left < 5 s Grace) -> original deadline wins
    st = engine.presence(st, "g0", false, T0 + s(43));
    expect(engine.nextDeadline(st)).toBe(T0 + s(1) + s(45));
    st = engine.tick(st, T0 + s(1) + s(45));
    expect(st.step).toBe("guess");
    expect(st.veils[0]!.echoIndex).toBe(0);
  });

  it("waits only for present Listeners in Hunches and gives an absent Listener a wrong Hunch", () => {
    let st = start();
    st = engine.presence(st, "g2", false, T0 + s(1));
    st = act(st, { type: "choose", password: st.dealt.g0![0]! }, "g0", T0 + s(2));
    st = act(st, { type: "murmur", word: "hot1" }, "g0", T0 + s(3));
    expect(view(st, "g0").ready).toEqual({ ready: 0, of: 1 });

    // Only present Listener (g1) seals -> Hunches close immediately
    st = act(st, { type: "hunch", word: "cool1" }, "g1", T0 + s(4));
    expect(st.step).toBe("reveal1");
    expect(view(st, "g0").hunches).toEqual({ g1: "cool1", g2: null });

    // Also if the last remaining present Listener drops during Hunches after others sealed
    let st2 = start();
    st2 = act(st2, { type: "choose", password: st2.dealt.g0![0]! }, "g0", T0 + s(1));
    st2 = act(st2, { type: "murmur", word: "hot1" }, "g0", T0 + s(2));
    st2 = act(st2, { type: "hunch", word: "cool1" }, "g1", T0 + s(3));
    expect(view(st2, "g0").ready).toEqual({ ready: 1, of: 2 });
    st2 = engine.presence(st2, "g2", false, T0 + s(4));
    expect(st2.step).toBe("reveal1");
    expect(view(st2, "g0").hunches).toEqual({ g1: "cool1", g2: null });
  });
});

describe("The Murmur — Leaving", () => {
  it("ends the Keeper's own Keeping immediately with Password shown and nobody scoring for that Keeping", () => {
    let st = start(G4);
    const pw0 = st.dealt.g0![1]!;
    st = act(st, { type: "choose", password: pw0 }, "g0", T0 + s(1));
    // Veil 1: g0 clears bar unnamed -> +1 Rose for g0
    st = act(st, { type: "murmur", word: "hot1" }, "g0", T0 + s(2));
    for (const g of ["g1", "g2", "g3"]) st = act(st, { type: "hunch", word: "cool1" }, g, T0 + s(3));
    st = tickTo(st, "search"); // Veil 2
    expect(st.roses.g0).toBe(1);

    // g0 leaves during Veil 2 search -> Keeping ends immediately, Password shown, g0's +1 reverted!
    st = engine.leave(st, "g0", T0 + s(15));
    expect(st.step).toBe("shown");
    expect(st.roses).toEqual({ g0: 0, g1: 0, g2: 0, g3: 0 });
    expect(view(st, "g1").password).toBe(pw0);
    expect(view(st, "onlooker").password).toBe(pw0);
    expect(view(st, "g1").left).toEqual(["g0"]);
    expect(view(st, "g1").absent).toContain("g0");
    expect(refused(st, { type: "hunch", word: "cool1" }, "g0", T0 + s(16))).toBe("you have left");

    // Returning presence never brings a leaver back
    st = engine.presence(st, "g0", true, T0 + s(16));
    expect(view(st, "g1").absent).toContain("g0");

    // After 4 s shown, next Keeper (g1) starts choosing
    st = engine.tick(st, T0 + s(15) + s(4));
    expect(st.step).toBe("choose");
    expect(view(st, "g1").keeper).toBe("g1");
  });

  it("also shows first dealt Password when Keeper leaves during choosing, and skips leavers as future Keepers and Listeners", () => {
    let st = start(G4);
    const firstDealt = st.dealt.g0![0]!;
    // g2 leaves before their Keeping
    st = engine.leave(st, "g2", T0 + s(1));
    // g0 leaves during choosing -> first dealt Password shown for 4 s
    st = engine.leave(st, "g0", T0 + s(2));
    expect(st.step).toBe("shown");
    expect(view(st, "g1").password).toBe(firstDealt);

    // Moves to g1 choose; g0 & g2 take no Hunches
    st = engine.tick(st, T0 + s(2) + s(4));
    expect(st.step).toBe("choose");
    expect(view(st, "g1").keeper).toBe("g1");
    const pw1 = st.dealt.g1![0]!;
    st = act(st, { type: "choose", password: pw1 }, "g1", T0 + s(7));
    st = act(st, { type: "murmur", word: "hot1" }, "g1", T0 + s(8));
    // Only g3 is an active Listener
    expect(view(st, "g1").ready).toEqual({ ready: 0, of: 1 });
    st = act(st, { type: "hunch", word: pw1 }, "g3", T0 + s(9));
    expect(st.step).toBe("reveal1");
    expect(view(st, "g1").hunches).toEqual({ g3: pw1 });

    // After g1's Keeping ends, g2 (who left) is skipped -> g3 keeps!
    st = tickTo(st, "choose");
    expect(view(st, "g3").keeper).toBe("g3");

    // Finish g3's Keeping -> done; g0 and g2 placed at the bottom (g0 left after g2, so g0 above g2)
    st = tickTo(st, "done");
    expect(engine.result(st)).toEqual([["g3"], ["g1"], ["g0"], ["g2"]]);
  });
});

describe("The Murmur — Views secrecy and Unmasking", () => {
  it("hides choices, Password, Hunches, and Nearness until each reveal, and never reveals unchosen choices", () => {
    let st = start(G3);
    const keeper = "g0";
    const chosen = st.dealt.g0![2]!;
    const unchosen = st.dealt.g0!.slice(0, 2);

    // Choosing: only Keeper sees choices; nobody sees Password
    expect(view(st, keeper).choices).toEqual(st.dealt.g0);
    expect(view(st, "g1").choices).toBeNull();
    expect(view(st, "onlooker").choices).toBeNull();
    expect(view(st, keeper).password).toBeNull();
    expect(view(st, "g1").password).toBeNull();
    expect(view(st, "onlooker").password).toBeNull();
    expect(view(st, "onlooker").stakes).toEqual(["upcoming", "upcoming", "upcoming"]);

    // Search: Keeper sees Password (no choices); Listeners & onlookers see Password null, Murmur + Nearness public
    st = act(st, { type: "choose", password: chosen }, keeper, T0 + s(1));
    expect(view(st, keeper).choices).toBeNull();
    expect(view(st, keeper).password).toBe(chosen);
    expect(view(st, "g1").password).toBeNull();
    expect(view(st, "onlooker").password).toBeNull();
    expect(view(st, "onlooker").stakes).toEqual(["now", "upcoming", "upcoming"]);

    st = act(st, { type: "murmur", word: "cool1" }, keeper, T0 + s(2));
    st = act(st, { type: "murmur", word: "hot1" }, keeper, T0 + s(3));
    expect(view(st, "onlooker").murmurs).toEqual([
      { word: "cool1", nearness: 45.0 },
      { word: "hot1", nearness: 98.2 },
    ]);
    expect(view(st, "onlooker").echoIndex).toBe(1);
    expect(view(st, "onlooker").clearedBar).toBe(true);

    // Guess: Listener sees own myHunch, others see ready count only, never who or what
    st = act(st, { type: "hunch", word: chosen }, "g1", T0 + s(4));
    expect(view(st, "g1")).toMatchObject({ sealed: true, myHunch: chosen, ready: { ready: 1, of: 2 }, hunches: null });
    expect(view(st, "g2")).toMatchObject({ sealed: false, myHunch: null, ready: { ready: 1, of: 2 }, hunches: null });
    expect(view(st, "onlooker")).toMatchObject({ sealed: false, myHunch: null, ready: { ready: 1, of: 2 }, hunches: null, password: null });

    // Beat 1 (reveal1): Hunches shown as words, NO winners, NO Roses moved, Password still hidden from Listeners/onlookers
    st = act(st, { type: "hunch", word: "cool2" }, "g2", T0 + s(5));
    expect(st.step).toBe("reveal1");
    expect(view(st, "onlooker")).toMatchObject({
      hunches: { g1: chosen, g2: "cool2" },
      winners: null,
      veilRoses: null,
      roses: { g0: 0, g1: 0, g2: 0 },
      password: null,
    });
    expect(view(st, keeper).password).toBe(chosen);

    // Beat 2 (reveal2): right Hunches, Password (since named!), and Roses move
    st = engine.tick(st, T0 + s(7));
    expect(st.step).toBe("reveal2");
    expect(view(st, "onlooker")).toMatchObject({
      hunches: { g1: chosen, g2: "cool2" },
      winners: ["g1"],
      veilRoses: { g1: 3 },
      roses: { g0: 0, g1: 3, g2: 0 },
      rightHunches: { g0: 0, g1: 1, g2: 0 },
      password: chosen,
      stakes: ["lost", "upcoming", "upcoming"],
    });

    // Unmasking is null until match ends
    expect(engine.unmasking(st)).toBeNull();

    // Finish match
    st = tickTo(st, "done");
    const u = engine.unmasking(st) as MurmurUnmasking;
    expect(u).not.toBeNull();
    expect(u.type).toBe("murmur");
    expect(u.keepings).toHaveLength(3);
    expect(u.keepings[0]!.password).toBe(chosen);
    expect(u.keepings[0]!.veils[0]!.hunches).toEqual({
      g1: { word: chosen, right: true },
      g2: { word: "cool2", right: false },
    });
    expect(u.keepings[0]!.nearest).toEqual([
      { word: "banned0", nearness: 99.1 },
      { word: "hot1", nearness: 98.2 },
      { word: "hot2", nearness: 96.5 },
      { word: "barExact", nearness: 95.0 },
      { word: "justUnderBar", nearness: 94.9 },
    ]);
    // Unchosen choices never appear in unmasking or views
    const serialized = JSON.stringify(u);
    for (const c of unchosen) expect(serialized).not.toContain(`"${c}"`);
  });

  it("keeps Password hidden in beat 2 when nobody named it, and computes 5 nearest words from copied rows alone", () => {
    let st = start(G3);
    const pw = st.dealt.g0![0]!;
    st = act(st, { type: "choose", password: pw }, "g0", T0 + s(1));
    st = act(st, { type: "murmur", word: "hot1" }, "g0", T0 + s(2));
    st = act(st, { type: "hunch", word: "cool1" }, "g1", T0 + s(3));
    st = act(st, { type: "hunch", word: "cool2" }, "g2", T0 + s(4));
    st = engine.tick(st, T0 + s(6)); // reveal2
    expect(st.step).toBe("reveal2");
    expect(view(st, "g1").password).toBeNull();
    expect(view(st, "onlooker").password).toBeNull();
    expect(view(st, "onlooker").stakes).toEqual(["won", "upcoming", "upcoming"]);
    expect(view(st, "onlooker").roses).toEqual({ g0: 1, g1: 0, g2: 0 });

    // Replace external table after start -> unmasking still uses copied rows in state
    const prevTable = tableRef;
    tableRef = { passwords: {}, nearness: {} };
    try {
      st = tickTo(st, "done");
      const u = engine.unmasking(st) as MurmurUnmasking;
      expect(u.keepings[0]!.nearest).toHaveLength(5);
      expect(u.keepings[0]!.nearest[0]).toEqual({ word: "banned0", nearness: 99.1 });
    } finally {
      tableRef = prevTable;
    }
  });
});

describe("The Murmur — game.ts and pause/resume integration", () => {
  function murmurGame(): GameState {
    const def = makeDef({
      vocabulary: vocabularyJson.map((v) => v.id),
      passwordBank: Object.keys(passwordsJson),
    });
    let s = newGame(9, "salon");
    for (const g of G3) s = must(s, { type: "join", guest: g, name: g }, 0);
    s = must(s, { type: "join", guest: "o0", name: "Onlooker", role: "watch" }, 0);
    s = must(s, { type: "setSoireeLength", guest: "g0", length: "single" }, 0);
    s = intoPlay(must(s, { type: "start", guest: "g0" }, 0), 0);
    const { state } = MATCH_TYPES.murmur!.start(def, s.guests.map((g) => g.id), 7, T0);
    return { ...s, match: { def, state, intro: null }, deadline: MATCH_TYPES.murmur!.nextDeadline(state) };
  }

  it("routes choose, murmur, hunch through game.ts, preserves timers across pause/resume, and builds FinishedMatchView", () => {
    let gs = murmurGame();
    const seats = gs.guests.map((g) => g.id);
    const k0 = seats[0]!;
    const l1 = seats[1]!;

    const mv0 = (viewFor(gs, k0) as Extract<GuestView, { phase: "match" }>).match.view as MurmurView;
    const pw0 = mv0.choices![0]!;
    const table = bundledTable();
    const banned = new Set(table.passwords[pw0]!);
    const hotWord = table.nearness[pw0]!.find(([w, pct]) => pct >= 95 && !banned.has(w))![0];

    gs = must(gs, { type: "choose", guest: k0, password: pw0 } as Action, T0 + s(1));
    const searchEnd = nextDeadline(gs)!; // T0 + 1s + 45s

    // Pause 5 s into search -> resume 20 s later -> deadline shifted by 20 s
    gs = must(gs, { type: "pause", guest: "g0" }, T0 + s(6));
    expect(nextDeadline(gs)).toBeNull();
    gs = must(gs, { type: "resume", guest: "g0" }, T0 + s(26));
    expect(nextDeadline(gs)).toBe(searchEnd + s(20));

    // Murmur + Hunches + pause during Hunches
    gs = must(gs, { type: "murmur", guest: k0, word: hotWord }, T0 + s(27));
    const guessEnd = nextDeadline(gs)!;
    gs = must(gs, { type: "hunch", guest: l1, word: pw0 }, T0 + s(28));
    gs = must(gs, { type: "pause", guest: "g0" }, T0 + s(30));
    // Listener l2 drops while paused -> on resume, l2 is absent so Hunches immediately reveal!
    gs = must(gs, { type: "presence", present: [k0, l1] }, T0 + s(35));
    gs = must(gs, { type: "resume", guest: "g0" }, T0 + s(40));
    const afterResume = viewFor(gs, k0) as Extract<GuestView, { phase: "match" }>;
    expect((afterResume.match.view as MurmurView).step).toBe("reveal1");
    expect(guessEnd).toBeGreaterThan(0);

    // Reconnect l2 and tick match to completion -> ended with FinishedMatchView.murmur
    gs = must(gs, { type: "presence", present: seats }, T0 + s(41));
    for (let i = 0; i < 60 && gs.phase === "match"; i++) {
      const dl = nextDeadline(gs);
      if (dl === null) break;
      gs = must(gs, { type: "tick" }, dl);
    }
    expect(gs.phase).toBe("ended");
    for (const g of [...seats, "o0"]) {
      const fv = viewFor(gs, g) as Extract<GuestView, { phase: "ended" }>;
      expect(fv.match?.murmur?.type).toBe("murmur");
      expect(fv.match?.murmur?.keepings).toHaveLength(3);
    }
  });

  it("handles Keeper dropping while paused by starting a fresh 5 s Grace upon resume", () => {
    let gs = murmurGame();
    const seats = gs.guests.map((g) => g.id);
    const k0 = seats[0]!;
    const others = seats.filter((g) => g !== k0);
    const mv0 = (viewFor(gs, k0) as Extract<GuestView, { phase: "match" }>).match.view as MurmurView;
    gs = must(gs, { type: "choose", guest: k0, password: mv0.choices![0]! } as Action, T0 + s(1));

    gs = must(gs, { type: "pause", guest: "g0" }, T0 + s(5));
    gs = must(gs, { type: "presence", present: others }, T0 + s(15));
    gs = must(gs, { type: "resume", guest: "g0" }, T0 + s(30));
    expect(nextDeadline(gs)).toBe(T0 + s(30) + GRACE_MS);
  });
});
