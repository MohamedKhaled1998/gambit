import { describe, expect, it } from "vitest";
import { createMurmur, type MurmurAction, type MurmurState } from "../../src/engine/murmur/murmur";
import type { MurmurTable } from "../../src/engine/murmur/table";
import { sealedReady } from "../../src/engine/sealed-step";
import type { MurmurDef, Rejection } from "../../src/shared/types";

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

const engine = createMurmur(makeTable());
const G3 = ["g0", "g1", "g2"];
const T0 = 1_000;
const s = (n: number) => n * 1000;

const start = (guests = G3, seed = 42, def = makeDef()) => engine.start(def, guests, seed, T0).state;

const act = (st: MurmurState, action: MurmurAction, guest: string, now: number): MurmurState => {
  const r = engine.apply(st, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};

const refused = (st: MurmurState, action: MurmurAction, guest: string, now: number): Rejection => {
  const r = engine.apply(st, action, guest, now);
  if (r.ok) throw new Error("expected rejection but was accepted");
  return r.reason;
};

/** Helper to choose `choiceIndex` (default 1) for the active Keeper and open Veil 1 search at `at`. */
function choosePw(st: MurmurState, at: number, choiceIndex = 1): { state: MurmurState; keeper: string; pw: string } {
  const keeper = st.guests[st.keepingIndex]!;
  const pw = st.dealt[keeper]![choiceIndex]!;
  const next = act(st, { type: "choose", password: pw }, keeper, at);
  return { state: next, keeper, pw };
}

describe("The Murmur — Choosing a Password", () => {
  it("opens with the first guest in seat order choosing for 10 s", () => {
    const st = start();
    expect(st.keepingIndex).toBe(0);
    expect(st.step).toBe("choose");
    expect(st.password).toBeNull();
    expect(engine.nextDeadline(st)).toBe(T0 + s(10));
    expect(st.roses).toEqual({ g0: 0, g1: 0, g2: 0 });
  });

  it("lets the Keeper choose any of their three dealt Passwords and opens Veil 1 search", () => {
    const st0 = start();
    const chosenPw = st0.dealt.g0![2]!;
    const st1 = act(st0, { type: "choose", password: chosenPw }, "g0", T0 + s(3));
    expect(st1.step).toBe("search");
    expect(st1.password).toBe(chosenPw);
    expect(st1.veils).toHaveLength(1);
    expect(st1.veils[0]!.veil).toBe(1);
    expect(engine.nextDeadline(st1)).toBe(T0 + s(3) + s(45));
  });

  it("defaults to the first dealt Password when the 10 s choosing clock runs out", () => {
    const st0 = start();
    expect(engine.tick(st0, T0 + s(10) - 1).step).toBe("choose");
    expect(refused(st0, { type: "choose", password: st0.dealt.g0![0]! }, "g0", T0 + s(10))).toBe("time is up");

    const st1 = engine.tick(st0, T0 + s(10));
    expect(st1.step).toBe("search");
    expect(st1.password).toBe(st0.dealt.g0![0]);
    expect(engine.nextDeadline(st1)).toBe(T0 + s(10) + s(45));
  });

  it("refuses choosing by a Listener, choosing a Password not dealt to the Keeper, or choosing in another step", () => {
    const st0 = start();
    expect(refused(st0, { type: "choose", password: st0.dealt.g0![0]! }, "g1", T0 + 100)).toBe("only the Keeper can do that");
    expect(refused(st0, { type: "choose", password: st0.dealt.g1![0]! }, "g0", T0 + 100)).toBe("that isn't one of your dealt Passwords");
    expect(refused(st0, { type: "choose", password: "unknown" }, "g0", T0 + 100)).toBe("that isn't one of your dealt Passwords");
    expect(refused(st0, { type: "choose", password: st0.dealt.g0![0]! }, "onlooker", T0 + 100)).toBe("no such step is running");

    const { state: st1 } = choosePw(st0, T0 + s(1));
    expect(refused(st1, { type: "choose", password: st0.dealt.g0![0]! }, "g0", T0 + s(2))).toBe("no such step is running");
  });
});

describe("The Murmur — Search, Murmurs, refusals and Echoes", () => {
  it("refuses invalid Murmurs without using up a Murmur slot", () => {
    const { state: s0, pw } = choosePw(start(), T0 + s(1));
    let st = s0;

    // Non-Keeper murmuring
    expect(refused(st, { type: "murmur", word: "cool1" }, "g1", T0 + s(2))).toBe("only the Keeper can do that");
    // Unknown word
    expect(refused(st, { type: "murmur", word: "not-in-vocab" }, "g0", T0 + s(2))).toBe("that word isn't in the vocabulary");
    // The Password itself
    expect(refused(st, { type: "murmur", word: pw }, "g0", T0 + s(2))).toBe("that's the Password itself");
    // Word on banned list
    expect(refused(st, { type: "murmur", word: "banned0" }, "g0", T0 + s(2))).toBe("that word is on the banned list");

    // Make a valid Murmur under the bar
    st = act(st, { type: "murmur", word: "cool1" }, "g0", T0 + s(3));
    expect(st.veils[0]!.murmurs).toEqual([{ word: "cool1", nearness: 45.0 }]);

    // Already murmured in current Veil
    expect(refused(st, { type: "murmur", word: "cool1" }, "g0", T0 + s(4))).toBe("that word has already been murmured");
    expect(st.veils[0]!.murmurs).toHaveLength(1);

    // Clear bar to advance to Veil 2 and verify cross-Veil duplicate refusal
    st = act(st, { type: "murmur", word: "hot1" }, "g0", T0 + s(5));
    st = act(st, { type: "hunch", word: "cool2" }, "g1", T0 + s(6));
    st = act(st, { type: "hunch", word: "cool3" }, "g2", T0 + s(7));
    // Advance past reveal1 (2 s) + reveal2 (3 s) to Veil 2 search
    st = engine.tick(st, T0 + s(7) + s(2) + s(3));
    expect(st.step).toBe("search");
    expect(st.veils).toHaveLength(2);

    expect(refused(st, { type: "murmur", word: "cool1" }, "g0", T0 + s(13))).toBe("that word has already been murmured");
    expect(refused(st, { type: "murmur", word: "hot1" }, "g0", T0 + s(13))).toBe("that word has already been murmured");
    expect(st.veils[1]!.murmurs).toHaveLength(0);
  });

  it("makes the first Murmur at or over the bar (95.0%) the Echo and ends the search at once", () => {
    const { state: s0 } = choosePw(start(), T0 + s(1));
    const st1 = act(s0, { type: "murmur", word: "barExact" }, "g0", T0 + s(5));
    expect(st1.step).toBe("hunch");
    expect(st1.veils[0]!.murmurs).toEqual([{ word: "barExact", nearness: 95.0 }]);
    expect(st1.veils[0]!.echoIndex).toBe(0);
    expect(st1.veils[0]!.clearedBar).toBe(true);
    expect(engine.nextDeadline(st1)).toBe(T0 + s(5) + s(25));
    expect(refused(st1, { type: "murmur", word: "cool1" }, "g0", T0 + s(6))).toBe("no such step is running");
  });

  it("ends search on the sixth Murmur under the bar, makes the nearest (earliest on tie) the Echo, and gives Keeper nothing", () => {
    const { state: s0 } = choosePw(start(), T0 + s(1));
    let st = s0;
    const words = ["cool1", "warmTieA", "warmBest", "warmTieB", "cool2", "cool3"];
    words.forEach((w, i) => {
      st = act(st, { type: "murmur", word: w }, "g0", T0 + s(2 + i));
    });
    expect(st.step).toBe("hunch");
    expect(st.veils[0]!.murmurs).toHaveLength(6);
    expect(st.veils[0]!.echoIndex).toBe(2); // warmBest at 91.0%
    expect(st.veils[0]!.clearedBar).toBe(false);

    // Also verify earliest wins ties when two Murmurs share the highest Nearness under bar
    const { state: sTie } = choosePw(start(), T0 + s(1));
    let stTie = sTie;
    ["cool1", "warmTieA", "cool2", "warmTieB", "cool3", "cool4"].forEach((w, i) => {
      stTie = act(stTie, { type: "murmur", word: w }, "g0", T0 + s(2 + i));
    });
    expect(stTie.veils[0]!.echoIndex).toBe(1); // warmTieA before warmTieB
    expect(stTie.veils[0]!.clearedBar).toBe(false);

    // Nobody seals a right Hunch -> Keeper scores 0 for missed bar
    st = act(st, { type: "hunch", word: "cool4" }, "g1", T0 + s(10));
    st = act(st, { type: "hunch", word: "cool4" }, "g2", T0 + s(11));
    st = engine.tick(st, T0 + s(11) + s(2)); // beat 2
    expect(st.step).toBe("reveal2");
    expect(st.roses).toEqual({ g0: 0, g1: 0, g2: 0 });
  });

  it("handles 45 s search timeout with Murmurs under the bar vs no Murmur at all", () => {
    // Case A: Murmurs under bar then 45 s timeout
    const { state: s0 } = choosePw(start(), T0 + s(1));
    const searchEnd = T0 + s(1) + s(45);
    let stA = act(s0, { type: "murmur", word: "cool1" }, "g0", T0 + s(10));
    stA = act(stA, { type: "murmur", word: "warmLow" }, "g0", T0 + s(20));
    expect(refused(stA, { type: "murmur", word: "hot1" }, "g0", searchEnd)).toBe("time is up");

    stA = engine.tick(stA, searchEnd);
    expect(stA.step).toBe("hunch");
    expect(stA.veils[0]!.echoIndex).toBe(1);
    expect(stA.veils[0]!.clearedBar).toBe(false);
    expect(engine.nextDeadline(stA)).toBe(searchEnd + s(25));

    // Case B: No Murmur at all -> no Echo, Keeper scores nothing, Hunches still happen
    const { state: sB0 } = choosePw(start(), T0 + s(1));
    let stB = engine.tick(sB0, searchEnd);
    expect(stB.step).toBe("hunch");
    expect(stB.veils[0]!.murmurs).toEqual([]);
    expect(stB.veils[0]!.echoIndex).toBeNull();
    expect(stB.veils[0]!.clearedBar).toBe(false);
    expect(engine.nextDeadline(stB)).toBe(searchEnd + s(25));

    // Listeners can still name it during Hunches after 0-murmur search
    stB = act(stB, { type: "hunch", word: sB0.password! }, "g1", searchEnd + s(5));
    stB = act(stB, { type: "hunch", word: "cool1" }, "g2", searchEnd + s(6));
    stB = engine.tick(stB, searchEnd + s(6) + s(2));
    expect(stB.roses).toEqual({ g0: 0, g1: 3, g2: 0 });
  });
});

describe("The Murmur — Hunches, Two-Beat Reveal, Roses and Multi-Keeping", () => {
  it("refuses Keeper hunching, unknown Hunch, double Hunch, and hunching at/after deadline", () => {
    const { state: s0 } = choosePw(start(), T0 + s(1));
    let st = act(s0, { type: "murmur", word: "hot1" }, "g0", T0 + s(5));
    const hunchEnd = T0 + s(5) + s(25);

    expect(refused(st, { type: "hunch", word: "cool1" }, "g0", T0 + s(6))).toBe("the Keeper can't seal a Hunch");
    expect(refused(st, { type: "hunch", word: "not-a-word" }, "g1", T0 + s(6))).toBe("that word isn't in the vocabulary");
    st = act(st, { type: "hunch", word: "cool1" }, "g1", T0 + s(6));
    expect(sealedReady(st.hunchStep!)).toEqual({ ready: 1, of: 2 });
    expect(refused(st, { type: "hunch", word: "cool2" }, "g1", T0 + s(7))).toBe("you have already submitted");
    expect(refused(st, { type: "hunch", word: "cool2" }, "g2", hunchEnd)).toBe("time is up");
  });

  it("gives a Listener who never seals a wrong Hunch at the 25 s deadline", () => {
    const { state: s0, pw } = choosePw(start(), T0 + s(1));
    let st = act(s0, { type: "murmur", word: "hot1" }, "g0", T0 + s(5));
    const hunchEnd = T0 + s(5) + s(25);

    // g1 seals wrong, g2 never seals
    st = act(st, { type: "hunch", word: "cool1" }, "g1", T0 + s(10));
    expect(st.step).toBe("hunch");
    st = engine.tick(st, hunchEnd);

    expect(st.step).toBe("reveal1");
    expect(st.veils[0]!.hunches).toEqual({ g1: "cool1", g2: null });
    expect(st.roses).toEqual({ g0: 0, g1: 0, g2: 0 });
    expect(engine.nextDeadline(st)).toBe(hunchEnd + s(2));

    // Beat 2: Keeper takes +1 because neither named `pw` and Keeper cleared the bar
    st = engine.tick(st, hunchEnd + s(2));
    expect(st.step).toBe("reveal2");
    expect(st.veils[0]!.winners).toEqual([]);
    expect(st.roses).toEqual({ g0: 1, g1: 0, g2: 0 });
    expect(pw).toBeTruthy();
  });

  it("runs two-beat reveal (2 s words only -> 3 s right Hunches + Roses -> 4 s Password shown -> next Keeper)", () => {
    const { state: s0, pw } = choosePw(start(), T0 + s(1));
    let st = act(s0, { type: "murmur", word: "hot1" }, "g0", T0 + s(5));
    st = act(st, { type: "hunch", word: pw }, "g1", T0 + s(6));
    st = act(st, { type: "hunch", word: "cool1" }, "g2", T0 + s(8));

    // Beat 1 starts immediately when all Listeners seal (at T0 + 8s)
    expect(st.step).toBe("reveal1");
    expect(st.veils[0]!.hunches).toEqual({ g1: pw, g2: "cool1" });
    expect(st.veils[0]!.winners).toEqual([]);
    expect(st.roses).toEqual({ g0: 0, g1: 0, g2: 0 });
    expect(engine.nextDeadline(st)).toBe(T0 + s(10));

    // Just before Beat 2 (at 10 s - 1 ms): still Beat 1, Roses have NOT moved
    expect(engine.tick(st, T0 + s(10) - 1).step).toBe("reveal1");
    expect(engine.tick(st, T0 + s(10) - 1).roses).toEqual({ g0: 0, g1: 0, g2: 0 });

    // Beat 2 at +2 s: g1 marked right, g1 gets 3 Roses
    st = engine.tick(st, T0 + s(10));
    expect(st.step).toBe("reveal2");
    expect(st.veils[0]!.winners).toEqual(["g1"]);
    expect(st.roses).toEqual({ g0: 0, g1: 3, g2: 0 });
    expect(st.rightHunches).toEqual({ g0: 0, g1: 1, g2: 0 });
    expect(engine.nextDeadline(st)).toBe(T0 + s(13));

    // Keeping ends -> "shown" for 4 s
    st = engine.tick(st, T0 + s(13));
    expect(st.step).toBe("shown");
    expect(st.password).toBe(pw);
    expect(engine.nextDeadline(st)).toBe(T0 + s(17));

    // After 4 s, next Keeper (g1 in seat order) starts choosing
    st = engine.tick(st, T0 + s(17));
    expect(st.step).toBe("choose");
    expect(st.keepingIndex).toBe(1);
    expect(st.password).toBeNull();
    expect(st.veils).toEqual([]);
    expect(st.keepings).toHaveLength(1);
    expect(st.keepings[0]!.keeper).toBe("g0");
    expect(st.keepings[0]!.password).toBe(pw);
    expect(st.keepings[0]!.named).toBe(true);
    expect(engine.nextDeadline(st)).toBe(T0 + s(27));
  });

  it("awards 2 Roses in Veil 2 and 1 Rose in Veil 3, ending the Keeping on a right Hunch", () => {
    // Veil 1 wrong -> Veil 2 right (2 Roses)
    const { state: s0, pw } = choosePw(start(), T0 + s(1));
    let st = act(s0, { type: "murmur", word: "hot1" }, "g0", T0 + s(2));
    st = act(st, { type: "hunch", word: "cool1" }, "g1", T0 + s(3));
    st = act(st, { type: "hunch", word: "cool2" }, "g2", T0 + s(4));
    st = engine.tick(st, T0 + s(9)); // +2 reveal1 +3 reveal2 -> Veil 2 search
    expect(st.step).toBe("search");
    expect(st.veils).toHaveLength(2);
    expect(st.roses).toEqual({ g0: 1, g1: 0, g2: 0 });

    // Veil 2: Keeper misses bar, then g2 seals a right Hunch -> g2 takes 2 Roses, Keeper keeps +1!
    st = act(st, { type: "murmur", word: "warmBest" }, "g0", T0 + s(10));
    st = engine.tick(st, T0 + s(9) + s(45)); // search timeout
    st = act(st, { type: "hunch", word: pw }, "g2", T0 + s(55));
    st = act(st, { type: "hunch", word: "cool3" }, "g1", T0 + s(56));
    st = engine.tick(st, T0 + s(56) + s(2)); // beat 2
    expect(st.roses).toEqual({ g0: 1, g1: 0, g2: 2 });
    expect(st.rightHunches).toEqual({ g0: 0, g1: 0, g2: 1 });
    st = engine.tick(st, T0 + s(56) + s(5)); // shown
    expect(st.step).toBe("shown");

    // Veil 3 right Hunch -> 1 Rose, and Keeper keeps earlier Veil 1 & 2 Roses
    const { state: sV0, pw: pwV } = choosePw(start(), T0 + s(1));
    let st3 = act(sV0, { type: "murmur", word: "hot1" }, "g0", T0 + s(2));
    st3 = act(st3, { type: "hunch", word: "cool1" }, "g1", T0 + s(3));
    st3 = act(st3, { type: "hunch", word: "cool2" }, "g2", T0 + s(4));
    st3 = engine.tick(st3, T0 + s(9)); // Veil 2 (+1 for g0)
    st3 = act(st3, { type: "murmur", word: "hot2" }, "g0", T0 + s(10));
    st3 = act(st3, { type: "hunch", word: "cool3" }, "g1", T0 + s(11));
    st3 = act(st3, { type: "hunch", word: "cool4" }, "g2", T0 + s(12));
    st3 = engine.tick(st3, T0 + s(17)); // Veil 3 (+2 for g0 -> total 3)
    expect(st3.roses).toEqual({ g0: 3, g1: 0, g2: 0 });

    st3 = act(st3, { type: "murmur", word: "barExact" }, "g0", T0 + s(18));
    st3 = act(st3, { type: "hunch", word: pwV }, "g1", T0 + s(19));
    st3 = act(st3, { type: "hunch", word: "warmLow" }, "g2", T0 + s(20));
    st3 = engine.tick(st3, T0 + s(22));
    expect(st3.roses).toEqual({ g0: 3, g1: 1, g2: 0 });
    st3 = engine.tick(st3, T0 + s(25));
    expect(st3.step).toBe("shown");
  });

  it("awards the Veil's Roses to every Listener who named the Password at once", () => {
    const { state: s0, pw } = choosePw(start(), T0 + s(1));
    let st = act(s0, { type: "murmur", word: "hot1" }, "g0", T0 + s(2));
    st = act(st, { type: "hunch", word: pw }, "g1", T0 + s(3));
    st = act(st, { type: "hunch", word: pw }, "g2", T0 + s(4));
    st = engine.tick(st, T0 + s(6));
    expect(st.step).toBe("reveal2");
    expect(st.veils[0]!.winners).toEqual(["g1", "g2"]);
    expect(st.roses).toEqual({ g0: 0, g1: 3, g2: 3 });
    expect(st.rightHunches).toEqual({ g0: 0, g1: 1, g2: 1 });
  });

  it("plays all Keepings in seat order through to 'done' and reads settings from MurmurDef", () => {
    const customDef = makeDef({
      chooseSeconds: 5,
      veils: 2,
      bar: 90,
      murmursPerVeil: 2,
      searchSeconds: 10,
      hunchSeconds: 8,
      revealBeat1Seconds: 1,
      revealBeat2Seconds: 1,
      shownSeconds: 2,
      keeperRoses: [2, 5],
      listenerRoses: [4, 2],
    });
    let st = start(G3, 7, customDef);

    // Keeper 0 (g0): clears custom bar (90%) with warmBest (91.0%) in Veil 1, unnamed; Veil 2 unnamed miss -> shown -> g1
    st = act(st, { type: "choose", password: st.dealt.g0![0]! }, "g0", T0 + s(1));
    expect(engine.nextDeadline(st)).toBe(T0 + s(1) + s(10));
    st = act(st, { type: "murmur", word: "warmBest" }, "g0", T0 + s(2));
    expect(st.step).toBe("hunch"); // cleared 90% bar
    expect(engine.nextDeadline(st)).toBe(T0 + s(2) + s(8));

    // Tick straight through hunch(8) + reveal1(1) + reveal2(1) -> Veil 2 search
    st = engine.tick(st, T0 + s(2) + s(8) + s(1) + s(1));
    expect(st.step).toBe("search");
    expect(st.veils).toHaveLength(2);
    expect(st.roses).toEqual({ g0: 2, g1: 0, g2: 0 });

    // Veil 2: 2 murmurs under bar (murmursPerVeil = 2) -> hunch -> reveal1 -> reveal2 -> shown -> Keeper 1
    st = act(st, { type: "murmur", word: "cool1" }, "g0", T0 + s(13));
    st = act(st, { type: "murmur", word: "cool2" }, "g0", T0 + s(14));
    expect(st.step).toBe("hunch");
    st = engine.tick(st, T0 + s(14) + s(8) + s(1) + s(1) + s(2));
    expect(st.step).toBe("choose");
    expect(st.keepingIndex).toBe(1);
    expect(st.keepings).toHaveLength(1);
    expect(st.keepings[0]!.named).toBe(false);

    // Keeper 1 (g1): g2 seals a right Hunch in Veil 1 (+4 Roses)
    const pw1 = st.dealt.g1![1]!;
    st = act(st, { type: "choose", password: pw1 }, "g1", T0 + s(27));
    st = act(st, { type: "murmur", word: "hot1" }, "g1", T0 + s(28));
    st = act(st, { type: "hunch", word: pw1 }, "g2", T0 + s(29));
    st = act(st, { type: "hunch", word: "cool1" }, "g0", T0 + s(30));
    st = engine.tick(st, T0 + s(30) + s(1) + s(1) + s(2));
    expect(st.step).toBe("choose");
    expect(st.keepingIndex).toBe(2);
    expect(st.roses).toEqual({ g0: 2, g1: 0, g2: 4 });

    // Keeper 2 (g2): let all deadlines run out via a single far-future tick -> done!
    const farFuture = T0 + s(1000);
    st = engine.tick(st, farFuture);
    expect(st.step).toBe("done");
    expect(engine.nextDeadline(st)).toBeNull();
    expect(st.keepings).toHaveLength(3);
    expect(st.keepings.map((k) => k.keeper)).toEqual(G3);
    expect(refused(st, { type: "choose", password: "pw0" }, "g0", farFuture)).toBe("no such step is running");
  });

  it("treats 94.9% as under the bar, awards +1/+2/+3 across all 3 Veils unnamed, and cycles through 6 guests in seat order", () => {
    const G6 = ["g0", "g1", "g2", "g3", "g4", "g5"];
    let st = start(G6, 11);

    // g0's Keeping: Veil 1 uses 94.9% (justUnderBar) -> search stays open until 6th murmur or timeout -> Keeper scores 0
    const pw0 = st.dealt.g0![0]!;
    st = act(st, { type: "choose", password: pw0 }, "g0", T0 + s(1));
    st = act(st, { type: "murmur", word: "justUnderBar" }, "g0", T0 + s(2));
    expect(st.step).toBe("search");
    st = engine.tick(st, T0 + s(1) + s(45));
    expect(st.veils[0]!.echoIndex).toBe(0);
    expect(st.veils[0]!.clearedBar).toBe(false);
    // Tick through hunch(25) + reveal1(2) + reveal2(3) -> Veil 2 search, still 0 Roses
    st = engine.tick(st, T0 + s(46) + s(25) + s(2) + s(3));
    expect(st.step).toBe("search");
    expect(st.veils).toHaveLength(2);
    expect(st.roses.g0).toBe(0);

    // g0 clears bar in Veil 2 (+2) and Veil 3 (+3) unnamed -> +5 Roses total, then shown -> g1
    st = act(st, { type: "murmur", word: "hot1" }, "g0", T0 + s(77));
    st = engine.tick(st, T0 + s(77) + s(25) + s(2) + s(3));
    expect(st.roses.g0).toBe(2);
    expect(st.veils).toHaveLength(3);

    st = act(st, { type: "murmur", word: "hot2" }, "g0", T0 + s(108));
    st = engine.tick(st, T0 + s(108) + s(25) + s(2) + s(3));
    expect(st.step).toBe("shown");
    expect(st.roses.g0).toBe(5);
    expect(refused(st, { type: "murmur", word: "cool1" }, "g0", T0 + s(139))).toBe("no such step is running");
    expect(refused(st, { type: "hunch", word: "cool1" }, "g1", T0 + s(139))).toBe("no such step is running");

    // Verify all 6 Keepers play in seat order through to "done"
    st = engine.tick(st, T0 + s(138) + s(4));
    expect(st.step).toBe("choose");
    expect(st.keepingIndex).toBe(1);
    st = engine.tick(st, T0 + s(2000));
    expect(st.step).toBe("done");
    expect(st.keepings.map((k) => k.keeper)).toEqual(G6);
    expect(engine.nextDeadline(st)).toBeNull();
  });

  it("awards +1/+2/+3 = 6 Roses when a Keeper clears the bar unnamed in all 3 Veils", () => {
    const { state: s0 } = choosePw(start(), T0 + s(1));
    let st = s0;
    const hotWords = ["hot1", "hot2", "barExact"];
    let t = T0 + s(2);
    for (let v = 0; v < 3; v++) {
      st = act(st, { type: "murmur", word: hotWords[v]! }, "g0", t);
      st = act(st, { type: "hunch", word: "cool1" }, "g1", t + s(1));
      st = act(st, { type: "hunch", word: "cool2" }, "g2", t + s(2));
      t = t + s(2) + s(2) + s(3);
      st = engine.tick(st, t);
    }
    expect(st.step).toBe("shown");
    expect(st.roses).toEqual({ g0: 6, g1: 0, g2: 0 });
  });
});
