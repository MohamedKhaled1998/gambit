import {
  DELETE_AFTER_MS,
  GUESTS_PER_GAME,
  MAX_NAME_LENGTH,
  type Action,
  type ApplyResult,
  type CipherView,
  type GameState,
  type GuestId,
  type GuestView,
} from "../shared/types";
import { LIBRARY } from "../content/library";
import { drawMask } from "./masks";
import { MATCH_TYPES, type MatchType } from "./match-type";
import { drawInt } from "./random";
import { narratorView } from "./narrate";

/** The rules engine: pure, with no clock, no Math.random and no platform imports. */

export function newGame(seed: number): GameState {
  return { phase: "foyer", seed: seed >>> 0, host: null, guests: [], deadline: null, absent: [], match: null, told: [], narration: null };
}

const reject = (reason: Extract<ApplyResult, { ok: false }>["reason"]): ApplyResult => ({ ok: false, reason });

export function apply(state: GameState, action: Action, now: number): ApplyResult {
  // A finished game takes no more play, but its Host can still hand a guest a re-join link.
  const open = action.type === "tick" || action.type === "presence" || action.type === "rejoinLink";
  if (!open && state.phase === "ended") return reject("the game has ended");
  switch (action.type) {
    case "presence":
      return { ok: true, state: { ...state, absent: state.guests.map((g) => g.id).filter((id) => !action.present.includes(id)) } };
    case "tick":
      return { ok: true, state: tick(state, now) };
    case "endGame": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase === "foyer") return reject("the game hasn't started");
      if (action.guest !== state.host) return reject("only the Host can do that");
      return { ok: true, state: end(state, now) };
    }
    case "setInPerson": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      const next = structuredClone(state);
      next.guests.find((g) => g.id === action.guest)!.inPerson = action.inPerson === true;
      return { ok: true, state: next };
    }
    case "rejoinLink": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (!state.guests.some((g) => g.id === action.target)) return reject("no such guest");
      return { ok: true, state };
    }
    case "join": {
      if (state.phase !== "foyer") return reject("doors are closed");
      if (state.guests.some((g) => g.id === action.guest)) return reject("already joined");
      if (state.guests.length >= GUESTS_PER_GAME) return reject("this game is full");
      const name = action.name.trim();
      if (name.length === 0) return reject("name needed");
      if ([...name].length > MAX_NAME_LENGTH) return reject("name too long");
      const [mask, seed] = drawMask(state.seed, state.guests.map((g) => g.mask));
      return {
        ok: true,
        state: { ...state, seed, host: state.host ?? action.guest, guests: [...state.guests, { id: action.guest, name, mask, joinedAt: now }] },
      };
    }
    case "removeGuest": {
      if (state.phase !== "foyer") return reject("the game has started");
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (action.target === state.host) return reject("the Host can't be removed");
      if (!state.guests.some((g) => g.id === action.target)) return reject("no such guest");
      return { ok: true, state: { ...state, guests: state.guests.filter((g) => g.id !== action.target) } };
    }
    case "start": {
      if (state.phase !== "foyer") return reject("the game has started");
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (!hasBothGuests(state)) return reject("need exactly 2 guests to start");
      return { ok: true, state: startMatch(state, now) };
    }
    case "submitSecret":
    case "submitGuess": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase !== "match" || !state.match) return reject("the game hasn't started");
      const run = matchOf(state.match);
      const r = run.type.apply(run.state, { type: action.type, tiles: action.tiles }, action.guest, now);
      if (!r.ok) return r;
      return { ok: true, state: settle(state, r.state, now) };
    }
  }
}

/** Whether a new guest may still ask to join: only while the Foyer is open. */
export function doorsOpen(state: GameState): boolean {
  return state.phase === "foyer";
}

const hasBothGuests = (state: GameState): boolean => state.guests.length === GUESTS_PER_GAME;

/** A match run, with its type's functions. */
function matchOf(run: NonNullable<GameState["match"]>): { type: MatchType; state: unknown } {
  return { type: MATCH_TYPES[run.def.type] as unknown as MatchType, state: run.state };
}

/** The Host's start: the doors close and a match is drawn from the library. The series around it comes later. */
function startMatch(state: GameState, now: number): GameState {
  const [i, drawn] = drawInt(state.seed, 0, LIBRARY.length - 1);
  const def = structuredClone(LIBRARY[i]!);
  const type = MATCH_TYPES[def.type] as unknown as MatchType;
  const { state: matchState, seed } = type.start(def, [state.guests[0]!.id, state.guests[1]!.id], drawn, now);
  return settle({ ...structuredClone(state), phase: "match", seed, narration: null }, matchState, now, def);
}

/** Stores the match's new state, ends the game if the match is over and sets the deadline. */
function settle(state: GameState, matchState: unknown, now: number, def = state.match!.def): GameState {
  const next: GameState = { ...state, match: { def, state: matchState } };
  const type = MATCH_TYPES[def.type] as unknown as MatchType;
  const result = type.result(matchState);
  if (result && "tie" in result) {
    // A tie is replayed with new secrets, drawn from the advanced seed, and never counts.
    const [a, b] = state.guests;
    // The match's own seed advance never feeds back, so the game's seed moves on before each replay.
    const [replaySeed, seed] = drawInt(state.seed, 0, 0x7fffffff);
    const fresh = type.start(def, [a!.id, b!.id], replaySeed, now);
    return settle({ ...state, seed }, fresh.state, now, def);
  }
  if (result) return end(next, now, true);
  return { ...next, deadline: type.nextDeadline(matchState) };
}

/** The end screen; the game's storage is deleted `DELETE_AFTER_MS` later. */
function end(state: GameState, now: number, keepMatch = false): GameState {
  return { ...structuredClone(state), phase: "ended", match: keepMatch ? state.match : null, narration: null, deadline: now + DELETE_AFTER_MS };
}

/** The clock: the end screen's deadline passes and the game is due for deletion. */
function tick(state: GameState, now: number): GameState {
  if (state.phase === "match" && state.match) {
    const run = matchOf(state.match);
    return settle(state, run.type.tick(run.state, now), now);
  }
  if (state.deadline === null || now < state.deadline) return state;
  return { ...structuredClone(state), narration: null, deadline: null };
}

/** Whether the game is finished and its storage due for deletion. */
export const isDeleted = (s: GameState): boolean => s.phase === "ended" && s.deadline === null;

/** Everything a guest may see; null for someone who has no seat. */
export function viewFor(state: GameState, guest: GuestId): GuestView | null {
  const me = state.guests.find((g) => g.id === guest);
  if (!me || state.host === null) return null;
  const guests = state.guests.map(({ id, name, mask }) => ({ id, name, mask: { ...mask }, disconnected: state.absent.includes(id) }));
  const seated = { you: guest, inPerson: me.inPerson === true, host: state.host, guests, narrator: narratorView(state, guest) };
  switch (state.phase) {
    case "match": {
      if (!state.match) return null;
      const run = matchOf(state.match);
      return { ...seated, phase: "match", match: { name: state.match.def.name, rulesSummary: state.match.def.rulesSummary, view: run.type.viewFor(run.state, guest) as CipherView } };
    }
    case "ended": {
      if (!state.match) return { ...seated, phase: "ended", match: null };
      const run = matchOf(state.match);
      const result = run.type.result(run.state)!;
      return { ...seated, phase: "ended", match: { name: state.match.def.name, result, view: run.type.viewFor(run.state, guest) as CipherView } };
    }
    case "foyer":
      return { ...seated, phase: "foyer", canStart: guest === state.host && hasBothGuests(state), canRemove: guest === state.host };
  }
}

/** When the next `tick` is due, or null when nothing is waiting on the clock. */
export function nextDeadline(state: GameState): number | null {
  return state.deadline;
}
