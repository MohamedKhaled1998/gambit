import { describe, expect, it } from "vitest";
import vocabularyRaw from "../../src/content/murmur/vocabulary.json?raw";
import passwordsRaw from "../../src/content/murmur/passwords.json?raw";
import nearnessRaw from "../../src/content/murmur/nearness.json?raw";
import { createMurmur, isBanned, murmur, nearnessOf } from "../../src/engine/murmur/murmur";
import { bundledTable } from "../../src/engine/murmur/table";
import type { MurmurDef, MurmurWord } from "../../src/shared/types";

const VOCABULARY = [
  "w0", "w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9",
  "w10", "w11", "w12", "w13", "w14", "w15", "w16", "w17", "w18", "w19",
];

const PASSWORD_BANK = ["w0", "w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", "w10", "w11"];

function makeTable(seedOffset = 0): { passwords: Record<string, string[]>; nearness: Record<string, [string, number][]> } {
  const passwords: Record<string, string[]> = {};
  const nearness: Record<string, [string, number][]> = {};
  for (const pw of PASSWORD_BANK) {
    passwords[pw] = [pw, "w19"];
    const others = VOCABULARY.filter((w) => w !== pw);
    nearness[pw] = others.map((w, idx) => [w, Number((99.9 - idx - seedOffset * 0.1).toFixed(1))]);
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
    hunchSeconds: 25,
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

describe("The Murmur's dealt Nearness state", () => {
  it("deals unique Passwords for every Keeping and stores only their rows in state", () => {
    const table = makeTable();
    const engine = createMurmur(table);
    const def = makeDef();
    const guests = ["g0", "g1", "g2"];

    const { state } = engine.start(def, guests, 42, 1_000);
    const allDealt = guests.flatMap((g) => state.dealt[g] ?? []);

    expect(allDealt).toHaveLength(9);
    expect(new Set(allDealt).size).toBe(9);
    for (const pw of allDealt) {
      expect(PASSWORD_BANK).toContain(pw);
    }

    // State holds rows for the 9 dealt Passwords and nothing else from the 12-word bank.
    expect(Object.keys(state.rows).sort()).toEqual([...allDealt].sort());
    for (const pw of allDealt) {
      const row = state.rows[pw]!;
      expect(row.banned).toEqual([pw, "w19"]);
      expect(row.nearness).toHaveLength(VOCABULARY.length);
      expect(row.nearness[VOCABULARY.indexOf(pw)]).toBeNull();
    }
  });

  it("reads Nearness and banned lists from state so swapping or mutating the table after start changes nothing", () => {
    let activeTable = makeTable(0);
    const engine = createMurmur(() => activeTable);
    const def = makeDef();
    const { state } = engine.start(def, ["g0", "g1", "g2"], 77, 1_000);

    const dealtPw = state.dealt.g0![0]!;
    const probeWord = VOCABULARY.find((w) => w !== dealtPw && w !== "w19")!;
    const initialNearness = nearnessOf(state, dealtPw, probeWord);
    expect(initialNearness).not.toBeNull();
    expect(nearnessOf(state, dealtPw, dealtPw)).toBeNull();
    expect(nearnessOf(state, dealtPw, "not-in-vocab")).toBeNull();
    expect(isBanned(state, dealtPw, dealtPw)).toBe(true);
    expect(isBanned(state, dealtPw, "w19")).toBe(true);
    expect(isBanned(state, dealtPw, probeWord)).toBe(false);

    // Swap the bundled/injected table and mutate the original one.
    activeTable.passwords[dealtPw]!.push(probeWord);
    activeTable.nearness[dealtPw] = [[probeWord, 12.3]];
    activeTable = makeTable(5);

    expect(nearnessOf(state, dealtPw, probeWord)).toBe(initialNearness);
    expect(isBanned(state, dealtPw, probeWord)).toBe(false);
    expect(isBanned(state, dealtPw, "w19")).toBe(true);
  });

  it("deals the exact same choices from the same seed", () => {
    const engine = createMurmur(makeTable());
    const def = makeDef();
    const guests = ["g0", "g1", "g2", "g3"];

    const first = engine.start(def, guests, 12345, 5_000);
    const second = engine.start(def, guests, 12345, 5_000);
    const other = engine.start(def, guests, 54321, 5_000);

    expect(first.state.dealt).toEqual(second.state.dealt);
    expect(first.seed).toBe(second.seed);
    expect(first.state.dealt).not.toEqual(other.state.dealt);
  });

  it("loads the bundled table by default and stores at most 18 compact rows for 6 guests", () => {
    const words = JSON.parse(vocabularyRaw) as MurmurWord[];
    const passwords = JSON.parse(passwordsRaw) as Record<string, string[]>;
    const nearness = JSON.parse(nearnessRaw) as Record<string, [string, number][]>;
    const def = makeDef({
      vocabulary: words.map((w) => w.id),
      passwordBank: Object.keys(passwords),
    });
    const guests = ["g0", "g1", "g2", "g3", "g4", "g5"];

    const { state } = murmur.start(def, guests, 99, 0);
    const allDealt = guests.flatMap((g) => state.dealt[g] ?? []);

    expect(allDealt).toHaveLength(18);
    expect(new Set(allDealt).size).toBe(18);
    expect(Object.keys(state.rows).sort()).toEqual([...allDealt].sort());
    expect(JSON.stringify(state.rows).length).toBeLessThan(200_000);

    const samplePw = allDealt[0]!;
    const [nearestWord, nearestPct] = nearness[samplePw]![0]!;
    expect(nearnessOf(state, samplePw, nearestWord)).toBe(nearestPct);
    expect(nearnessOf(state, samplePw, samplePw)).toBeNull();
    expect(isBanned(state, samplePw, samplePw)).toBe(true);
  });
});

describe("the Nearness table the Worker bundles", () => {
  it("packs exactly the Nearness of nearness.json, for every Password and word (npm run build:nearness)", () => {
    const source = JSON.parse(nearnessRaw) as Record<string, [string, number][]>;
    const table = bundledTable();
    expect(Object.keys(table.nearness)).toEqual(Object.keys(source));
    for (const [password, row] of Object.entries(source)) {
      expect(new Map(table.nearness[password]), password).toEqual(new Map(row));
    }
  });
});
