import type { GuestId, MurmurDef, Rejection } from "../../shared/types";
import { shuffle } from "../random";
import { openSealed, sealedDeadline, sealedResult, submitSealed, tickSealed, type SealedStep } from "../sealed-step";
import { bundledTable, type MurmurTable } from "./table";

/** Compact per-Password data copied into `MurmurState` when the match starts. */
export interface MurmurPasswordRow {
  /** Banned vocabulary word ids for this Password (always includes the Password itself). */
  banned: string[];
  /** Nearness percentage (0–99.9) aligned by index with `def.vocabulary`; null for the Password itself. */
  nearness: (number | null)[];
}

export type MurmurStep = "choose" | "search" | "guess" | "reveal1" | "reveal2" | "shown" | "done";

export type MurmurAction =
  | { type: "choose"; password: string }
  | { type: "murmur"; word: string }
  | { type: "hunch"; word: string };

/** One Murmur made during a Veil's search, with its stored Nearness percentage. */
export interface MurmurEntry {
  word: string;
  nearness: number;
}

/** One Veil of a Keeping: its Murmurs, its Echo, its sealed Hunches once revealed, and any Roses awarded. */
export interface MurmurVeilRecord {
  veil: number;
  murmurs: MurmurEntry[];
  echoIndex: number | null;
  clearedBar: boolean;
  hunches: Record<GuestId, string | null> | null;
  winners: GuestId[];
  roses: Record<GuestId, number>;
}

/** One finished Keeping, kept in seat order. */
export interface MurmurKeepingRecord {
  keeper: GuestId;
  password: string;
  veils: MurmurVeilRecord[];
  named: boolean;
}

/** What a Murmur match holds; copies only its dealt Passwords' Nearness rows and banned lists. */
export interface MurmurState {
  def: MurmurDef;
  /** Seats in seat order; each guest is Keeper once in this order. */
  guests: GuestId[];
  seed: number;
  /** Dealt Password choices per guest, `def.dealtCount` each, unique across the match. */
  dealt: Record<GuestId, string[]>;
  /** Only the dealt Passwords' banned lists and compact Nearness rows; nothing else from the table. */
  rows: Record<string, MurmurPasswordRow>;
  /** Index into `guests` of the active Keeper. */
  keepingIndex: number;
  step: MurmurStep;
  /** Chosen Password for the current Keeping, or null while choosing / done. */
  password: string | null;
  /** Veils played or in play in the current Keeping. */
  veils: MurmurVeilRecord[];
  /** Active sealed step while `step === "guess"`. */
  hunchStep: SealedStep<string | null> | null;
  roses: Record<GuestId, number>;
  rightHunches: Record<GuestId, number>;
  keepings: MurmurKeepingRecord[];
  here: Record<GuestId, boolean>;
  deadline: number | null;
}

export interface MurmurEngine {
  start(def: MurmurDef, seats: readonly GuestId[], seed: number, at: number): { state: MurmurState; seed: number };
  apply(state: MurmurState, action: MurmurAction, guest: GuestId, now: number): { ok: true; state: MurmurState } | { ok: false; reason: Rejection };
  tick(state: MurmurState, now: number): MurmurState;
  nextDeadline(state: MurmurState): number | null;
}

type Applied = ReturnType<MurmurEngine["apply"]>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;
const reject = (reason: Rejection): Applied => ({ ok: false, reason });
const ms = (seconds: number) => Math.round(seconds * 1000);
const currentKeeper = (state: MurmurState): GuestId => state.guests[state.keepingIndex]!;
const currentVeil = (state: MurmurState): MurmurVeilRecord => state.veils[state.veils.length - 1]!;

/** Looks up the Nearness of `wordId` to `passwordId` from the state's copied rows; null for the Password itself or an unknown word. */
export function nearnessOf(state: MurmurState, passwordId: string, wordId: string): number | null {
  const row = state.rows[passwordId];
  if (!row) return null;
  const index = state.def.vocabulary.indexOf(wordId);
  if (index === -1) return null;
  return row.nearness[index] ?? null;
}

/** Whether `wordId` is on `passwordId`'s copied banned list (including the Password itself). */
export function isBanned(state: MurmurState, passwordId: string, wordId: string): boolean {
  const row = state.rows[passwordId];
  return row ? row.banned.includes(wordId) : false;
}

function buildRow(passwordId: string, vocabularyIndex: Map<string, number>, vocabLength: number, table: MurmurTable): MurmurPasswordRow {
  const banned = table.passwords[passwordId];
  const entries = table.nearness[passwordId];
  if (!banned || !entries) {
    throw new Error(`Missing Nearness table row for dealt Password "${passwordId}"`);
  }
  const nearness = new Array<number | null>(vocabLength).fill(null);
  for (const [wordId, pct] of entries) {
    const idx = vocabularyIndex.get(wordId);
    if (idx !== undefined && wordId !== passwordId) nearness[idx] = pct;
  }
  return { banned: [...banned], nearness };
}

/** Creates a Murmur engine bound to `tableOrGetter` (defaulting to the bundled server/engine-only table). */
export function createMurmur(tableOrGetter: MurmurTable | (() => MurmurTable) = bundledTable): MurmurEngine {
  const resolveTable = typeof tableOrGetter === "function" ? tableOrGetter : () => tableOrGetter;

  return {
    start(def, seats, seed, at) {
      if (!def.guestCounts.includes(seats.length)) {
        throw new Error(`${def.name} doesn't play ${seats.length} guests`);
      }
      const bank = [...new Set(def.passwordBank)];
      const needed = seats.length * def.dealtCount;
      if (bank.length < needed) {
        throw new Error(`${def.name} needs ${needed} unique Passwords, bank has ${bank.length}`);
      }

      const [shuffled, nextSeed] = shuffle(seed, bank);
      const guests = [...seats];
      const dealt: Record<GuestId, string[]> = {};
      const table = resolveTable();
      const vocabularyIndex = new Map(def.vocabulary.map((id, i) => [id, i]));
      const rows: Record<string, MurmurPasswordRow> = {};

      for (let i = 0; i < guests.length; i++) {
        const guest = guests[i]!;
        const choices = shuffled.slice(i * def.dealtCount, (i + 1) * def.dealtCount);
        dealt[guest] = choices;
        for (const passwordId of choices) {
          rows[passwordId] = buildRow(passwordId, vocabularyIndex, def.vocabulary.length, table);
        }
      }

      return {
        state: {
          def: structuredClone(def),
          guests,
          seed: nextSeed,
          dealt,
          rows,
          keepingIndex: 0,
          step: "choose",
          password: null,
          veils: [],
          hunchStep: null,
          roses: Object.fromEntries(guests.map((g) => [g, 0])),
          rightHunches: Object.fromEntries(guests.map((g) => [g, 0])),
          keepings: [],
          here: Object.fromEntries(guests.map((g) => [g, true])),
          deadline: at + ms(def.chooseSeconds),
        },
        seed: nextSeed,
      };
    },

    apply(state, action, guest, now) {
      if (!state.guests.includes(guest) || state.step === "done") return NO_SUCH_STEP;
      if (action.type === "choose") return applyChoose(state, action.password, guest, now);
      if (action.type === "murmur") return applyMurmur(state, action.word, guest, now);
      if (action.type === "hunch") return applyHunch(state, action.word, guest, now);
      return NO_SUCH_STEP;
    },

    tick(state, now) {
      if (state.deadline === null || now < state.deadline) return state;
      const next = structuredClone(state);
      // Advance every elapsed deadline in chronological order so each transition runs at its own timestamp.
      while (next.deadline !== null && now >= next.deadline) onDeadline(next, next.deadline);
      return next;
    },

    nextDeadline: (state) => state.deadline,
  };
}

function applyChoose(state: MurmurState, password: unknown, guest: GuestId, now: number): Applied {
  if (state.step !== "choose") return NO_SUCH_STEP;
  if (guest !== currentKeeper(state)) return reject("only the Keeper can do that");
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  if (typeof password !== "string" || !state.dealt[guest]!.includes(password)) {
    return reject("that isn't one of your dealt Passwords");
  }
  const next = structuredClone(state);
  next.password = password;
  openSearch(next, now);
  return { ok: true, state: next };
}

function applyMurmur(state: MurmurState, word: unknown, guest: GuestId, now: number): Applied {
  if (state.step !== "search") return NO_SUCH_STEP;
  if (guest !== currentKeeper(state)) return reject("only the Keeper can do that");
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  if (typeof word !== "string" || !state.def.vocabulary.includes(word)) {
    return reject("that word isn't in the vocabulary");
  }
  // Check the Password itself before the banned list so it returns its own distinct rejection.
  if (word === state.password) return reject("that's the Password itself");
  if (isBanned(state, state.password!, word)) return reject("that word is on the banned list");
  if (state.veils.some((v) => v.murmurs.some((m) => m.word === word))) {
    return reject("that word has already been murmured");
  }

  const next = structuredClone(state);
  const veil = currentVeil(next);
  const pct = nearnessOf(next, next.password!, word) ?? 0;
  veil.murmurs.push({ word, nearness: pct });

  if (pct >= next.def.bar) {
    veil.echoIndex = veil.murmurs.length - 1;
    veil.clearedBar = true;
    openGuess(next, now);
  } else if (veil.murmurs.length >= next.def.murmursPerVeil) {
    veil.echoIndex = nearestMurmurIndex(veil.murmurs);
    veil.clearedBar = false;
    openGuess(next, now);
  }
  return { ok: true, state: next };
}

function applyHunch(state: MurmurState, word: unknown, guest: GuestId, now: number): Applied {
  if (state.step !== "guess" || !state.hunchStep) return NO_SUCH_STEP;
  if (guest === currentKeeper(state)) return reject("the Keeper can't seal a Hunch");
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  if (guest in state.hunchStep.acts) return reject("you have already submitted");
  if (typeof word !== "string" || !state.def.vocabulary.includes(word)) {
    return reject("that word isn't in the vocabulary");
  }

  const next = structuredClone(state);
  const res = submitSealed(next.hunchStep!, guest, word);
  if (!res.ok) return reject(res.reason === "already acted" ? "you have already submitted" : "no such step is running");
  next.hunchStep = res.state;
  if (next.hunchStep.status === "revealed") openReveal1(next, now);
  return { ok: true, state: next };
}

/** Index of the nearest Murmur; strictly greater replaces so the earliest wins ties deterministically. */
function nearestMurmurIndex(murmurs: readonly MurmurEntry[]): number | null {
  if (murmurs.length === 0) return null;
  let best = 0;
  for (let i = 1; i < murmurs.length; i++) {
    if (murmurs[i]!.nearness > murmurs[best]!.nearness) best = i;
  }
  return best;
}

function openSearch(state: MurmurState, at: number): void {
  state.veils.push({
    veil: state.veils.length + 1,
    murmurs: [],
    echoIndex: null,
    clearedBar: false,
    hunches: null,
    winners: [],
    roses: {},
  });
  state.step = "search";
  state.deadline = at + ms(state.def.searchSeconds);
}

function openGuess(state: MurmurState, at: number): void {
  const keeper = currentKeeper(state);
  const listeners = state.guests.filter((g) => g !== keeper);
  const step = openSealed<string | null>(listeners, (g) => state.here[g] !== false, null, at, ms(state.def.guessSeconds));
  state.hunchStep = step;
  state.step = "guess";
  state.deadline = sealedDeadline(step);
}

function openReveal1(state: MurmurState, at: number): void {
  const veil = currentVeil(state);
  veil.hunches = sealedResult(state.hunchStep!);
  state.hunchStep = null;
  state.step = "reveal1";
  state.deadline = at + ms(state.def.revealBeat1Seconds);
}

function openReveal2(state: MurmurState, at: number): void {
  const veil = currentVeil(state);
  const keeper = currentKeeper(state);
  const password = state.password!;
  const veilIndex = state.veils.length - 1;
  // Listeners who named the Password, in seat order.
  const winners = state.guests.filter((g) => g !== keeper && veil.hunches![g] === password);

  // Roses and right Hunches move at Beat 2 so Beat 1 reveals only the words without giving away who is right.
  if (winners.length > 0) {
    const gain = state.def.listenerRoses[veilIndex] ?? 0;
    veil.winners = winners;
    for (const g of winners) {
      veil.roses[g] = gain;
      state.roses[g] = (state.roses[g] ?? 0) + gain;
      state.rightHunches[g] = (state.rightHunches[g] ?? 0) + 1;
    }
  } else if (veil.clearedBar) {
    const gain = state.def.keeperRoses[veilIndex] ?? 0;
    veil.roses[keeper] = gain;
    state.roses[keeper] = (state.roses[keeper] ?? 0) + gain;
  }

  state.step = "reveal2";
  state.deadline = at + ms(state.def.revealBeat2Seconds);
}

function openShown(state: MurmurState, at: number): void {
  state.step = "shown";
  state.deadline = at + ms(state.def.shownSeconds);
}

function finishKeeping(state: MurmurState, at: number): void {
  const lastVeil = currentVeil(state);
  state.keepings.push({
    keeper: currentKeeper(state),
    password: state.password!,
    veils: state.veils,
    named: lastVeil.winners.length > 0,
  });
  state.password = null;
  state.veils = [];
  state.hunchStep = null;

  if (state.keepingIndex + 1 < state.guests.length) {
    state.keepingIndex += 1;
    state.step = "choose";
    state.deadline = at + ms(state.def.chooseSeconds);
    return;
  }

  state.step = "done";
  state.deadline = null;
}

function onDeadline(state: MurmurState, at: number): void {
  if (state.step === "choose") {
    state.password = state.dealt[currentKeeper(state)]![0]!;
    openSearch(state, at);
    return;
  }
  if (state.step === "search") {
    const veil = currentVeil(state);
    veil.echoIndex = nearestMurmurIndex(veil.murmurs);
    veil.clearedBar = false;
    openGuess(state, at);
    return;
  }
  if (state.step === "guess") {
    state.hunchStep = tickSealed(state.hunchStep!, at);
    openReveal1(state, at);
    return;
  }
  if (state.step === "reveal1") {
    openReveal2(state, at);
    return;
  }
  if (state.step === "reveal2") {
    const veil = currentVeil(state);
    if (veil.winners.length > 0 || state.veils.length >= state.def.veils) {
      openShown(state, at);
    } else {
      openSearch(state, at);
    }
    return;
  }
  if (state.step === "shown") {
    finishKeeping(state, at);
  }
}

/** Default Murmur engine backed by the bundled Nearness table. */
export const murmur = createMurmur();
