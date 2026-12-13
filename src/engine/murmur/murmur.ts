import type { GuestId, MurmurDef } from "../../shared/types";
import { shuffle } from "../random";
import { bundledTable, type MurmurTable } from "./table";

/** Compact per-Password data copied into `MurmurState` when the match starts. */
export interface MurmurPasswordRow {
  /** Banned vocabulary word ids for this Password (always includes the Password itself). */
  banned: string[];
  /** Nearness percentage (0–99.9) aligned by index with `def.vocabulary`; null for the Password itself. */
  nearness: (number | null)[];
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
  deadline: number | null;
}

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

export interface MurmurEngine {
  start(def: MurmurDef, seats: readonly GuestId[], seed: number, at: number): { state: MurmurState; seed: number };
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
          deadline: at + Math.round(def.chooseSeconds * 1000),
        },
        seed: nextSeed,
      };
    },
  };
}

/** Default Murmur engine backed by the bundled Nearness table. */
export const murmur = createMurmur();
