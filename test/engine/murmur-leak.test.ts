import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { newGame, viewFor as gameViewFor } from "../../src/engine/game";
import { createMurmur, type MurmurAction, type MurmurState } from "../../src/engine/murmur/murmur";
import type { MurmurTable } from "../../src/engine/murmur/table";
import type { GuestId, MurmurDef, MurmurView } from "../../src/shared/types";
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

const DEF: MurmurDef = {
  id: "the-murmur-leak-test",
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
};

const engine = createMurmur(makeTable());
const SEATS = ["g0", "g1", "g2", "g3", "g4", "g5"];
const MURMUR_CANDIDATES = ["cool1", "cool2", "warmLow", "warmBest", "hot1", "hot2"];
const HUNCH_CANDIDATES = ["cool3", "cool4", "warmTieA", "warmTieB"];

/** Drives a Murmur match through `steps` generated actions/ticks so every phase is reachable. */
function driveMatch(n: number, seed: number, actions: readonly number[]): MurmurState {
  const guests = SEATS.slice(0, n);
  let st = engine.start(DEF, guests, seed, 1_000).state;
  let now = 1_500;
  for (const op of actions) {
    if (st.step === "done") break;
    const keeper = st.guests[st.keepingIndex]!;
    if (st.step === "choose") {
      if (op % 4 === 0) {
        st = engine.tick(st, engine.nextDeadline(st)!);
        now = (engine.nextDeadline(st) ?? now) - 100;
      } else {
        const pw = st.dealt[keeper]![op % DEF.dealtCount]!;
        const r = engine.apply(st, { type: "choose", password: pw }, keeper, now);
        if (r.ok) st = r.state;
      }
      now += 100;
      continue;
    }
    if (st.step === "search") {
      const word = MURMUR_CANDIDATES[op % MURMUR_CANDIDATES.length]!;
      if (op % 5 === 0) {
        st = engine.tick(st, engine.nextDeadline(st)!);
      } else {
        const r = engine.apply(st, { type: "murmur", word }, keeper, now);
        if (r.ok) st = r.state;
        else st = engine.tick(st, engine.nextDeadline(st)!);
      }
      now += 100;
      continue;
    }
    if (st.step === "hunch" && st.hunchStep) {
      const pending = st.hunchStep.guests.filter((g) => !(g in st.hunchStep!.acts));
      if (pending.length === 0 || op % 7 === 0) {
        st = engine.tick(st, engine.nextDeadline(st)!);
      } else {
        const listener = pending[op % pending.length]!;
        const word = op % 3 === 0 && st.password ? st.password : HUNCH_CANDIDATES[op % HUNCH_CANDIDATES.length]!;
        const r = engine.apply(st, { type: "hunch", word }, listener, now);
        if (r.ok) st = r.state;
      }
      now += 100;
      continue;
    }
    const dl = engine.nextDeadline(st);
    if (dl !== null) {
      st = engine.tick(st, dl);
      now = dl + 50;
    }
  }
  return st;
}

const arbRun = fc.record({
  n: fc.integer({ min: 3, max: 6 }),
  seed: fc.integer(),
  ops: fc.array(fc.nat({ max: 100 }), { minLength: 0, maxLength: 50 }),
  alt: fc.nat({ max: 100 }),
});

describe("The Murmur — leak properties (fast-check, 3 to 6 guests)", () => {
  it("never leaks the Password or unchosen dealt Passwords to Listeners or onlookers before reveal", () => {
    fc.assert(
      fc.property(arbRun, ({ n, seed, ops, alt }) => {
        const st = driveMatch(n, seed, ops);
        const seats = SEATS.slice(0, n);
        const keeper = st.step === "done" ? null : st.guests[st.keepingIndex]!;
        const currentVeil = st.veils[st.veils.length - 1];
        const passwordRevealed =
          st.step === "shown" || (st.step === "reveal2" && !!currentVeil && currentVeil.winners.length > 0);

        // Mutate every unchosen dealt Password across all Keepers.
        const changedChoices = structuredClone(st);
        for (const g of seats) {
          changedChoices.dealt[g] = changedChoices.dealt[g]!.map((pw, idx) =>
            g === keeper && pw === st.password ? pw : PASSWORD_BANK[(idx + 1 + (alt % 10)) % PASSWORD_BANK.length]!,
          );
        }
        // Outside `choose`, even the active Keeper and unmasking must never change when unchosen choices change.
        const choiceObservers: GuestId[] =
          st.step === "choose" && keeper ? [...seats.filter((g) => g !== keeper), "watcher"] : [...seats, "watcher"];
        for (const observer of choiceObservers) {
          expect(engine.viewFor(changedChoices, observer), `unchosen choices leaked to ${observer} in ${st.step}`).toEqual(
            engine.viewFor(st, observer),
          );
        }
        if (st.step === "done") {
          expect(engine.unmasking(changedChoices)).toEqual(engine.unmasking(st));
        }

        // Before the Password is revealed, changing `state.password` never changes any Listener's or onlooker's view.
        if (keeper && st.password && !passwordRevealed) {
          const changedPw = structuredClone(st);
          const choices = st.dealt[keeper]!;
          const otherPw = choices.find((c) => c !== st.password) ?? PASSWORD_BANK.find((p) => p !== st.password)!;
          changedPw.password = otherPw;
          for (const observer of [...seats.filter((g) => g !== keeper), "watcher"]) {
            expect(engine.viewFor(changedPw, observer), `Password leaked to ${observer} in ${st.step}`).toEqual(
              engine.viewFor(st, observer),
            );
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it("never leaks one Listener's sealed Hunch to another guest or an onlooker before beat 1", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 6 }),
        fc.integer(),
        fc.array(fc.nat({ max: 100 }), { minLength: 1, maxLength: 30 }),
        fc.nat({ max: 100 }),
        (n, seed, ops, alt) => {
          let st = driveMatch(n, seed, ops);
          // If not in `hunch` with at least one sealed Hunch, step or seal one Hunch to reach that state.
          if (st.step !== "hunch") {
            const seats = SEATS.slice(0, n);
            st = engine.start(DEF, seats, seed, 1_000).state;
            const k0 = st.guests[0]!;
            st = (engine.apply(st, { type: "choose", password: st.dealt[k0]![0]! }, k0, 1_100) as { state: MurmurState }).state;
            st = (engine.apply(st, { type: "murmur", word: "hot1" }, k0, 1_200) as { state: MurmurState }).state;
            st = (engine.apply(st, { type: "hunch", word: "cool1" }, st.guests[1]!, 1_300) as { state: MurmurState }).state;
          }
          fc.pre(st.step === "hunch" && !!st.hunchStep);
          const sealedListeners = Object.keys(st.hunchStep!.acts);
          if (sealedListeners.length === 0) {
            const g = st.hunchStep!.guests[0]!;
            st = (engine.apply(st, { type: "hunch", word: "cool1" }, g, (engine.nextDeadline(st) ?? 2_000) - 500) as { state: MurmurState }).state;
          }
          fc.pre(st.step === "hunch" && !!st.hunchStep);
          for (const actor of Object.keys(st.hunchStep!.acts)) {
            const changed = structuredClone(st);
            const currentWord = changed.hunchStep!.acts[actor]!;
            const replacement = HUNCH_CANDIDATES.find((w) => w !== currentWord) ?? VOCABULARY[(alt % 10) + 20]!;
            changed.hunchStep!.acts[actor] = replacement;
            for (const observer of [...SEATS.slice(0, n).filter((g) => g !== actor), "watcher"]) {
              expect(engine.viewFor(changed, observer), `${actor}'s Hunch leaked to ${observer}`).toEqual(
                engine.viewFor(st, observer),
              );
            }
          }
        },
      ),
      { numRuns: 80 },
    );
  });

  it("never holds a Nearness for any word that has not been murmured in any guest or onlooker view", () => {
    fc.assert(
      fc.property(arbRun, ({ n, seed, ops, alt }) => {
        const st = driveMatch(n, seed, ops);
        const seats = SEATS.slice(0, n);
        const murmuredWords = new Set(st.veils.flatMap((v) => v.murmurs.map((m) => m.word)));

        // Overwrite Nearness in every row for all unmurmured words; no view may change.
        const mutatedRows = structuredClone(st);
        const bogusPct = Number(((alt % 900) / 10).toFixed(1));
        for (const row of Object.values(mutatedRows.rows)) {
          for (let i = 0; i < DEF.vocabulary.length; i++) {
            const word = DEF.vocabulary[i]!;
            if (!murmuredWords.has(word) && row.nearness[i] !== null) {
              row.nearness[i] = bogusPct;
            }
          }
        }
        for (const observer of [...seats, "watcher"]) {
          const v = engine.viewFor(st, observer) as MurmurView;
          expect(engine.viewFor(mutatedRows, observer), `unmurmured Nearness leaked to ${observer}`).toEqual(v);
          for (const m of v.murmurs) expect(murmuredWords.has(m.word)).toBe(true);
          for (const t of v.trail) if (t.echo) expect(murmuredWords.has(t.echo.word)).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });

  it("enforces the same secrecy through game.ts viewFor for 3 to 6 guests and an onlooker", () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 6 }), fc.integer(), (n, seed) => {
        const seats = SEATS.slice(0, n);
        let gs = newGame(seed, "salon");
        for (const g of seats) gs = must(gs, { type: "join", guest: g, name: g }, 0);
        gs = must(gs, { type: "join", guest: "watcher", name: "Watcher", role: "watch" }, 0);
        gs = intoPlay(must(gs, { type: "start", guest: "g0" }, 0), 0);
        const { state } = engine.start(DEF, gs.guests.map((g) => g.id), seed, 1_000);
        gs = { ...gs, match: { def: DEF, state, intro: null }, deadline: engine.nextDeadline(state) };

        const k0 = gs.guests[0]!.id;
        const l1 = gs.guests[1]!.id;
        const pw = (state.dealt[k0]![0])!;

        // Replace unchosen choices and password on underlying match state -> Listeners & onlooker unchanged
        const altGs = structuredClone(gs);
        (altGs.match!.state as MurmurState).dealt[k0] = ["pw15", "pw16", "pw17"];
        for (const observer of [...gs.guests.map((g) => g.id).filter((g) => g !== k0), "watcher"]) {
          expect(gameViewFor(altGs, observer)).toEqual(gameViewFor(gs, observer));
        }

        // Advance to hunch and seal l1's Hunch -> l1's Hunch stays hidden from k0, other guests, and watcher
        gs = {
          ...gs,
          match: {
            ...gs.match!,
            state: (engine.apply(
              (engine.apply(state, { type: "choose", password: pw }, k0, 1_100) as { state: MurmurState }).state,
              { type: "murmur", word: "hot1" },
              k0,
              1_200,
            ) as { state: MurmurState }).state,
          },
        };
        const sealedGs = must(gs, { type: "hunch", guest: l1, word: "cool1" } as never, 1_300);
        const altHunchGs = structuredClone(sealedGs);
        (altHunchGs.match!.state as MurmurState).hunchStep!.acts[l1] = "cool2";
        for (const observer of [...gs.guests.map((g) => g.id).filter((g) => g !== l1), "watcher"]) {
          expect(gameViewFor(altHunchGs, observer)).toEqual(gameViewFor(sealedGs, observer));
        }
      }),
      { numRuns: 40 },
    );
  });
});
