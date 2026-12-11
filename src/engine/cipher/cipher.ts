import type { CipherDef, CipherUnmasking, CipherView, ClueRow, GuestId, MatchResult, Ranking, UnmaskedGuess } from "../../shared/types";
import { duelGuests, duelRanking } from "../ranking";
import type { MatchType } from "../match-type";
import { clues } from "./clues";
import { checkSecret, drawSecret } from "./secret";

/** What a Cipher match holds. */
export interface CipherState {
  def: CipherDef;
  guests: [GuestId, GuestId];
  seed: number;
  step: "secret" | "turns" | "done";
  /** Private: each guest's secret, null until submitted or drawn. */
  secrets: Record<GuestId, string[] | null>;
  /** Who submitted a secret of their own; the rest are drawn at the deadline. */
  submitted: GuestId[];
  deadline: number | null;
  /** Private until the turn's reveal: each guest's guess this turn, null until made. */
  current: Record<GuestId, string[] | null>;
  /** Revealed turns, oldest first; an empty array is a guest who didn't guess. */
  turns: Record<GuestId, string[]>[];
  outcome: MatchResult | null;
}

export type CipherAction = { type: "submitSecret"; tiles: string[] } | { type: "submitGuess"; tiles: string[] };

export const cipher: MatchType<CipherDef, CipherState, CipherAction> = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    return {
      state: {
        def: structuredClone(def),
        guests: [...guests],
        seed,
        step: "secret",
        secrets: { [guests[0]]: null, [guests[1]]: null },
        submitted: [],
        deadline: at + def.secretSeconds * 1000,
        current: { [guests[0]]: null, [guests[1]]: null },
        turns: [],
        outcome: null,
      },
      seed,
    };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return { ok: false, reason: "no such step is running" };
    if (action.type === "submitSecret") return submitSecret(state, action.tiles, guest, now);
    if (action.type === "submitGuess") return submitGuess(state, action.tiles, guest, now);
    return { ok: false, reason: "no such step is running" };
  },

  tick(state, now) {
    if (state.step === "done" || state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    if (state.step === "secret") {
      // A guest who never submitted gets a random valid secret, drawn from the seed.
      for (const g of next.guests) {
        if (next.secrets[g] === null) [next.secrets[g], next.seed] = drawSecret(next.seed);
      }
      beginTurn(next, now);
    } else {
      endTurn(next, now);
    }
    return next;
  },

  nextDeadline: (state) => state.deadline,

  viewFor(state, guest): CipherView {
    const def = state.def;
    // An onlooker is no guest: they see the public view, from the first guest's side, with no secret before the match ends.
    const watching = !state.guests.includes(guest);
    if (watching) guest = state.guests[0]!;
    const other = state.guests.find((g) => g !== guest)!;
    const done = state.step === "done";
    const secret = watching && !done ? null : state.secrets[guest];
    const row = (tiles: string[], against: string[]): ClueRow => ({ tiles: [...tiles], clues: tiles.length ? clues(tiles, against) : [] });
    const turning = state.step === "turns";
    return {
      type: "cipher",
      step: state.step,
      secret: secret ? [...secret] : null,
      opponentSecret: done && state.secrets[other] ? [...state.secrets[other]!] : null,
      submitted: !watching && (turning ? state.current[guest] !== null : state.submitted.includes(guest)),
      ready: turning ? state.guests.filter((g) => state.current[g] !== null).length : state.submitted.length,
      deadline: state.deadline,
      tiles: [...def.tiles],
      secretLength: def.secretLength,
      turns: state.turns.map((t) => ({ mine: row(t[guest]!, state.secrets[other]!), theirs: row(t[other]!, state.secrets[guest]!) })),
      guess: !watching && turning && state.current[guest] ? [...state.current[guest]!] : null,
      opponentGuessed: !watching && turning && state.current[other] !== null,
    };
  },

  unmasking(state): CipherUnmasking | null {
    if (!state.outcome) return null;
    const [a, b] = state.guests;
    const secretOf = (g: GuestId) => state.secrets[g]!;
    const against = (g: GuestId) => secretOf(state.guests.find((x) => x !== g)!);
    const guesses = (g: GuestId): UnmaskedGuess[] =>
      state.turns.flatMap((t, i) => (t[g]!.length ? [{ guest: g, turn: i + 1, row: { tiles: [...t[g]!], clues: clues(t[g]!, against(g)) } }] : []));
    const count = (row: ClueRow, clue: string) => row.clues.filter((c) => c === clue).length;
    const closest = (g: GuestId): UnmaskedGuess | null =>
      guesses(g).reduce<UnmaskedGuess | null>((best, x) => {
        if (!best) return x;
        const better = count(x.row, "green") - count(best.row, "green") || count(x.row, "yellow") - count(best.row, "yellow");
        return better > 0 ? x : best;
      }, null);
    const last = state.turns.length;
    const winning = state.guests.flatMap((g) => guesses(g).filter((x) => x.turn === last && x.row.tiles.join("") === against(g).join("")));
    return {
      type: "cipher",
      secrets: { [a]: [...secretOf(a)], [b]: [...secretOf(b)] },
      winning,
      closest: { [a]: closest(a), [b]: closest(b) },
    };
  },

  presence: (state) => state,
  leave: (state) => state,
  pause: (state) => state,
  resume: (state, _now, pausedForMs) => (state.step === "done" || state.deadline === null ? state : { ...state, deadline: state.deadline + pausedForMs }),

  result: (state): Ranking | null => duelRanking(state.guests, state.outcome),
};

function submitSecret(state: CipherState, tiles: string[], guest: GuestId, now: number): ReturnType<CipherType["apply"]> {
  if (state.step !== "secret") return { ok: false, reason: "no such step is running" };
  if (state.submitted.includes(guest)) return { ok: false, reason: "you have already submitted" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  if (!Array.isArray(tiles) || tiles.some((t) => typeof t !== "string") || !checkSecret(tiles).ok) return { ok: false, reason: "that secret isn't valid" };
  const next = structuredClone(state);
  next.secrets[guest] = [...tiles];
  next.submitted.push(guest);
  if (next.submitted.length === next.guests.length) beginTurn(next, now);
  return { ok: true, state: next };
}

function submitGuess(state: CipherState, tiles: string[], guest: GuestId, now: number): ReturnType<CipherType["apply"]> {
  if (state.step !== "turns") return { ok: false, reason: "no such step is running" };
  if (state.current[guest] !== null) return { ok: false, reason: "you have already submitted" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  if (!Array.isArray(tiles) || tiles.length !== state.def.secretLength || tiles.some((t) => !state.def.tiles.includes(t))) return { ok: false, reason: "that guess isn't 9 tiles" };
  const next = structuredClone(state);
  next.current[guest] = [...tiles];
  if (next.guests.every((g) => next.current[g] !== null)) endTurn(next, now);
  return { ok: true, state: next };
}

type CipherType = MatchType<CipherDef, CipherState, CipherAction>;

/** The secrets are set: the first turn opens. */
function beginTurn(state: CipherState, now: number): void {
  state.step = "turns";
  state.deadline = now + state.def.turnSeconds * 1000;
  state.current = { [state.guests[0]]: null, [state.guests[1]]: null };
}

/** Reveals both guesses (an empty row for a missing one) and either ends the match or opens the next turn. */
function endTurn(state: CipherState, now: number): void {
  const turn: Record<GuestId, string[]> = {};
  for (const g of state.guests) turn[g] = state.current[g] ?? [];
  state.turns.push(turn);
  const [a, b] = state.guests;
  const exact = (guest: GuestId, other: GuestId) => turn[guest]!.join("") === state.secrets[other]!.join("");
  // Each guest guesses the other's secret.
  const aWins = exact(a, b);
  const bWins = exact(b, a);
  if (aWins || bWins) {
    state.outcome = aWins && bWins ? { tie: true } : { winner: aWins ? a : b };
    state.step = "done";
    state.deadline = null;
    return;
  }
  beginTurn(state, now);
}
