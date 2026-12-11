import fc from "fast-check";
import { expect } from "vitest";
import { apply, newGame, viewFor } from "../../src/engine/game";
import type { GameState, GuestId, GuestRecord } from "../../src/shared/types";

/**
 * Leak-test harness. Each case names one piece of a guest's private data and
 * how to overwrite it. The property: changing only guest B's private data
 * never changes guest A's view, and changing any guest's private data never changes an onlooker's. Each match type adds its cases to `CASES`
 * (a secret before the match ends, a guess before its reveal), through `setState`.
 */
export interface LeakCase {
  name: string;
  /** Returns the guest record with the private datum replaced by `value`. */
  set?: (guest: GuestRecord, value: number) => GuestRecord;
  /** Or changes the whole state, for private data that lives in a match. */
  setState?: (state: GameState, guest: GuestId, value: number, observer: GuestId) => GameState;
  /** Only the states in these phases are tried; all by default. */
  phases?: GameState["phase"][];
}

/** Tiles made from a number, to overwrite a secret with something else. */
const tilesFrom = (v: number): string[] => [...String(Math.abs(v)).padStart(9, "7").slice(-9)];

export const CASES: LeakCase[] = [
  { name: "joinedAt", set: (g, v) => ({ ...g, joinedAt: v }) },
  {
    name: "the Cipher secret before the match ends",
    phases: ["match"],
    setState: (s, guest, v) => {
      const m = structuredClone(s.match!);
      if (!m.state || m.def.type !== "cipher") return s;
      (m.state as { secrets: Record<string, string[]> }).secrets[guest] = tilesFrom(v);
      return { ...s, match: m };
    },
  },
  {
    name: "a Cipher guess before the turn's reveal",
    phases: ["match"],
    setState: (s, guest, v) => {
      const m = structuredClone(s.match!);
      if (!m.state || m.def.type !== "cipher") return s;
      const cur = (m.state as { current?: Record<string, string[] | null> }).current;
      // Only a guess already made can change; whether one was made is public.
      if (cur && cur[guest]) cur[guest] = tilesFrom(v);
      return { ...s, match: m };
    },
  },
];

/** Foyers of 2 to 8 guests and an onlooker, started or not, ended early or not. */
export function arbState(): fc.Arbitrary<GameState> {
  return fc
    .record({ seed: fc.integer(), n: fc.integer({ min: 2, max: 8 }), stage: fc.constantFrom("foyer", "started", "guessing", "paused", "ended", "cancelled") })
    .map(({ seed, n, stage }) => {
      let s = newGame(seed);
      for (let i = 0; i < n; i++) {
        const r = apply(s, { type: "join", guest: `g${i}`, name: `G${i}` }, i);
        if (r.ok) s = r.state;
      }
      const w = apply(s, { type: "join", guest: "onlooker", name: "Onlooker", role: "watch" }, n);
      if (!w.ok) throw new Error(`the onlooker couldn't join: ${w.reason}`);
      s = w.state;
      if (stage === "started") {
        const r = apply(s, { type: "start", guest: "g0" }, 0);
        if (r.ok) s = r.state;
      }
      if (stage === "guessing" || stage === "paused") {
        for (const [step, id, tiles] of [["start", "g0"], ["skipPrelude", "g0"], ["skipPrelude", "g1"], ["ready", "g0"], ["ready", "g1"], ["submitSecret", "g0", [..."18+63=9^2"]], ["submitSecret", "g1", [..."2×3^2=9×2"]], ["submitGuess", "g0", [..."123456789"]]] as const) {
          const r = apply(s, { type: step, guest: id, ...(tiles ? { tiles: [...tiles] } : {}) } as never, 0);
          if (r.ok) s = r.state;
        }
        if (stage === "paused") {
          const p = apply(s, { type: "pause", guest: "g0" }, 10);
          if (p.ok) s = p.state;
        }
      }
      if (stage === "ended") {
        const r = apply(s, { type: "start", guest: "g0" }, 0);
        if (r.ok) s = r.state;
        const e = apply(s, { type: "endGame", guest: "g0" }, 0);
        if (e.ok) s = e.state;
      }
      if (stage === "cancelled") {
        const c = apply(s, { type: "cancelGame", guest: "g0" }, 0);
        if (c.ok) s = c.state;
      }
      // A game seats two, so the guests past the second are put straight into the state.
      const seated = s.guests.length;
      const extra = Array.from({ length: Math.max(0, n - seated) }, (_, k): GuestRecord => ({ ...s.guests[0]!, id: `g${seated + k}`, name: `G${seated + k}`, joinedAt: seated + k }));
      return { ...s, guests: [...s.guests, ...extra] };
    });
}

export function expectNoLeak(opts: { extra?: LeakCase[] } = {}): void {
  // The property is only worth anything if games of more than two guests really occur.
  const sizes = fc.sample(arbState(), 50).map((s) => s.guests.length);
  expect(Math.max(...sizes), "the harness generates games of more than two guests").toBeGreaterThan(2);
  for (const c of [...CASES, ...(opts.extra ?? [])]) {
    fc.assert(
      fc.property(arbState(), fc.integer(), fc.nat(), fc.nat(), (state, value, ai, bi) => {
        fc.pre(state.guests.length >= 2 && (!c.phases || c.phases.includes(state.phase)));
        const a = state.guests[ai % state.guests.length]!;
        const b = state.guests[(ai + 1 + (bi % (state.guests.length - 1))) % state.guests.length]!;
        const change = (who: GuestId, observer: GuestId): GameState =>
          c.setState ? c.setState(state, who, value, observer) : { ...state, guests: state.guests.map((g) => (g.id === who ? c.set!(g, value) : g)) };
        expect(viewFor(change(b.id, a.id), a.id), c.name).toEqual(viewFor(state, a.id));
        // And no guest's private data reaches an onlooker.
        expect(state.onlookers.length).toBeGreaterThan(0);
        const watcher = state.onlookers[0]!;
        const seen = viewFor(state, watcher.id);
        for (const g of state.guests) expect(viewFor(change(g.id, watcher.id), watcher.id), `${c.name} (onlooker, ${g.id})`).toEqual(seen);
      }),
      { numRuns: 40 },
    );
  }
}
