import { THREADS_PER_COLOUR, WEAVE_COLOURS, type GuestId, type MatchResult, type Ranking, type Thread, type WeaveBoard, type WeaveCheck, type WeaveDef, type WeavePaths, type WeaveRoundEnd, type WeaveUnmasking, type WeaveView } from "../../shared/types";
import { duelGuests, duelRanking } from "../ranking";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";
import { checkPaths, checklistFor } from "./paths";

/** What a Weave match holds. Pending Threads aren't here: they live in their placer's client until Place. */
export interface WeaveState {
  def: WeaveDef;
  guests: [GuestId, GuestId];
  seed: number;
  /** The round being played, from 1. */
  round: number;
  /** Rounds won, by guest. */
  points: Record<GuestId, number>;
  /** The ids of the boards drawn so far in this match. */
  used: string[];
  board: WeaveBoard;
  step: "choose" | "turns" | "unravel" | "done";
  /** Who picks who goes first, while step is choose. */
  chooser: GuestId;
  /** Whose turn it is to place, while step is turns. */
  mover: GuestId | null;
  /** Turns placed so far this round. */
  turns: number;
  /** Every confirmed Thread of this round. */
  threads: Thread[];
  /** The Unravelling in progress: the caller of the Knot, the prover answering it and the prover's drawing. */
  unravel: { caller: GuestId; prover: GuestId; paths: WeavePaths } | null;
  /** How the previous round ended; never a solution. */
  lastRound: { winner: GuestId; why: WeaveRoundEnd } | null;
  /** How every finished round ended, in order; kept for the unmasking. */
  rounds: { round: number; winner: GuestId; why: WeaveRoundEnd }[];
  deadline: number | null;
  outcome: MatchResult | null;
}

export type WeaveAction =
  | { type: "chooseFirst"; first: "me" | "you" }
  | { type: "placeThreads"; threads: Thread[] }
  | { type: "callKnot" }
  | { type: "setPaths"; paths: WeavePaths }
  | { type: "giveUp" };

type WeaveType = MatchType<WeaveDef, WeaveState, WeaveAction>;

export const weave: WeaveType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    // Round 1's chooser is the winner of a seeded coin toss.
    const [toss, afterToss] = drawInt(seed, 0, 1);
    const state: WeaveState = {
      def: structuredClone(def),
      guests: [...guests],
      seed: afterToss,
      round: 0,
      points: { [guests[0]]: 0, [guests[1]]: 0 },
      used: [],
      board: def.boards[0]!,
      step: "choose",
      chooser: guests[toss as 0 | 1],
      mover: null,
      turns: 0,
      threads: [],
      unravel: null,
      lastRound: null,
      rounds: [],
      deadline: null,
      outcome: null,
    };
    beginRound(state, state.chooser, at);
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return { ok: false, reason: "no such step is running" };
    if (action.type === "chooseFirst") return chooseFirst(state, action.first, guest, now);
    if (action.type === "placeThreads") return placeThreads(state, action.threads, guest, now);
    if (action.type === "callKnot") return callKnot(state, guest, now);
    if (action.type === "setPaths") return setPaths(state, action.paths, guest, now);
    if (action.type === "giveUp") return giveUp(state, guest, now);
    return { ok: false, reason: "no such step is running" };
  },

  tick(state, now) {
    if (state.step === "done" || state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    if (state.step === "choose") {
      // The chooser didn't choose: they go first.
      beginTurn(next, next.chooser, now);
    } else if (state.step === "unravel") {
      // The prover ran out of time: the caller scores.
      endRound(next, next.unravel!.prover, "unravel-timeout", now);
    } else {
      // The guest on turn didn't place: they lose the round.
      endRound(next, next.mover!, "turn-timeout", now);
    }
    return next;
  },

  nextDeadline: (state) => state.deadline,

  viewFor(state, guest): WeaveView {
    void guest;
    return {
      type: "weave",
      step: state.step,
      board: { id: state.board.id, name: state.board.name, rows: [...state.board.rows] },
      threads: state.threads.map((t) => ({ ...t })),
      round: state.round,
      points: { ...state.points },
      roundsToWin: state.def.roundsToWin,
      chooser: state.step === "choose" ? state.chooser : null,
      mover: state.step === "turns" ? state.mover : null,
      place: state.turns === 0 ? 1 : 2,
      deadline: state.deadline,
      unravel: state.unravel && {
        caller: state.unravel.caller,
        prover: state.unravel.prover,
        paths: structuredClone(state.unravel.paths),
        checklist: checklistOf(state, state.unravel.paths),
      },
      lastRound: state.lastRound && { ...state.lastRound },
    };
  },

  unmasking(state): WeaveUnmasking | null {
    if (!state.outcome) return null;
    return {
      type: "weave",
      board: { id: state.board.id, name: state.board.name, rows: [...state.board.rows] },
      threads: state.threads.map((t) => ({ ...t })),
      rounds: (state.rounds ?? []).map((r) => ({ ...r })),
    };
  },

  presence: (state) => state,
  leave: (state) => state,
  pause: (state) => state,
  resume: (state, _now, pausedForMs) => (state.step === "done" || state.deadline === null ? state : { ...state, deadline: state.deadline + pausedForMs }),

  result: (state): Ranking | null => duelRanking(state.guests, state.outcome),
};

/** Opens a round on a board drawn from the seed that this match hasn't used; `chooser` picks who goes first. */
function beginRound(state: WeaveState, chooser: GuestId, now: number): void {
  let fresh = state.def.boards.filter((b) => !state.used.includes(b.id));
  if (fresh.length === 0) {
    state.used = [];
    fresh = state.def.boards;
  }
  let i: number;
  [i, state.seed] = drawInt(state.seed, 0, fresh.length - 1);
  state.board = fresh[i]!;
  state.used.push(state.board.id);
  state.round += 1;
  state.step = "choose";
  state.chooser = chooser;
  state.mover = null;
  state.turns = 0;
  state.threads = [];
  state.unravel = null;
  state.deadline = now + state.def.chooseSeconds * 1000;
}

function beginTurn(state: WeaveState, mover: GuestId, now: number): void {
  state.step = "turns";
  state.mover = mover;
  state.deadline = now + state.def.turnSeconds * 1000;
}

/** `loser` lost the round: the other guest scores it, and the loser chooses the next round; the match ends at `roundsToWin`. */
function endRound(state: WeaveState, loser: GuestId, why: WeaveRoundEnd, now: number): void {
  const winner = state.guests.find((g) => g !== loser)!;
  state.lastRound = { winner, why };
  // A match saved before the history existed has no `rounds`.
  (state.rounds ??= []).push({ round: state.round, winner, why });
  state.unravel = null;
  state.points[winner] = (state.points[winner] ?? 0) + 1;
  if (state.points[winner]! >= state.def.roundsToWin) {
    state.outcome = { winner };
    state.step = "done";
    state.mover = null;
    state.deadline = null;
    return;
  }
  beginRound(state, loser, now);
}

function chooseFirst(state: WeaveState, first: "me" | "you", guest: GuestId, now: number): ReturnType<WeaveType["apply"]> {
  if (state.step !== "choose") return { ok: false, reason: "no such step is running" };
  if (guest !== state.chooser) return { ok: false, reason: "it isn't your turn" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  if (first !== "me" && first !== "you") return { ok: false, reason: "no such step is running" };
  const next = structuredClone(state);
  beginTurn(next, first === "me" ? guest : state.guests.find((g) => g !== guest)!, now);
  return { ok: true, state: next };
}

function placeThreads(state: WeaveState, threads: Thread[], guest: GuestId, now: number): ReturnType<WeaveType["apply"]> {
  if (state.step !== "turns") return { ok: false, reason: "no such step is running" };
  if (guest !== state.mover) return { ok: false, reason: "it isn't your turn" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  const wanted = state.turns === 0 ? 1 : 2;
  if (!Array.isArray(threads) || threads.length !== wanted) return { ok: false, reason: "that turn places the wrong number of Threads" };
  const cols = state.board.rows[0]!.length;
  const squares = new Set<number>();
  const down = (colour: string) => state.threads.filter((t) => t.colour === colour).length;
  for (const t of threads) {
    if (typeof t !== "object" || t === null) return { ok: false, reason: "that square can't take a Thread" };
    const open = Number.isInteger(t.cell) && t.cell >= 0 && t.cell < state.board.rows.length * cols && state.board.rows[Math.floor(t.cell / cols)]![t.cell % cols] === ".";
    if (!open || squares.has(t.cell) || state.threads.some((x) => x.cell === t.cell)) return { ok: false, reason: "that square can't take a Thread" };
    squares.add(t.cell);
  }
  if (new Set(threads.map((t) => t.colour)).size !== threads.length) return { ok: false, reason: "a turn's Threads must be different colours" };
  for (const t of threads) {
    if (!(WEAVE_COLOURS as readonly string[]).includes(t.colour) || down(t.colour) >= THREADS_PER_COLOUR) return { ok: false, reason: "that colour already has both Threads down" };
  }
  const next = structuredClone(state);
  next.threads.push(...threads.map(({ cell, colour }) => ({ cell, colour })));
  next.turns += 1;
  beginTurn(next, state.guests.find((g) => g !== guest)!, now);
  return { ok: true, state: next };
}

/** The pairs the Unravelling must join, each with whether it is joined by `paths` yet. */
const checklistOf = (state: WeaveState, paths: WeavePaths): WeaveCheck[] => checklistFor(state.board, state.threads, paths);

/** Instead of placing, the guest on turn claims the board can't be untangled; the guest who just moved must prove otherwise. */
function callKnot(state: WeaveState, guest: GuestId, now: number): ReturnType<WeaveType["apply"]> {
  if (state.step !== "turns") return { ok: false, reason: "no such step is running" };
  if (guest !== state.mover) return { ok: false, reason: "it isn't your turn" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  if (state.turns === 0) return { ok: false, reason: "the opponent hasn't moved yet" };
  const next = structuredClone(state);
  next.step = "unravel";
  next.mover = null;
  next.unravel = { caller: guest, prover: state.guests.find((g) => g !== guest)!, paths: {} };
  next.deadline = now + state.def.unravelSeconds * 1000;
  return { ok: true, state: next };
}

/** The prover's drawing, whole, on every change; the Unravelling ends the moment every pair is joined. */
function setPaths(state: WeaveState, paths: WeavePaths, guest: GuestId, now: number): ReturnType<WeaveType["apply"]> {
  if (state.step !== "unravel") return { ok: false, reason: "no such step is running" };
  if (guest !== state.unravel!.prover) return { ok: false, reason: "it isn't your turn" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  const valid =
    typeof paths === "object" && paths !== null && !Array.isArray(paths) &&
    Object.entries(paths).every(([colour, path]) => colour.length === 1 && Array.isArray(path) && path.length <= 200 && path.every((c) => Number.isInteger(c)));
  if (!valid) return { ok: false, reason: "those paths aren't valid squares" };
  const next = structuredClone(state);
  next.unravel!.paths = Object.fromEntries(Object.entries(paths).map(([colour, path]) => [colour, [...path]]));
  if (checkPaths(next.board, next.threads, next.unravel!.paths).ok) endRound(next, next.unravel!.caller, "proved", now);
  return { ok: true, state: next };
}

/** The prover gives up: the caller scores. */
function giveUp(state: WeaveState, guest: GuestId, now: number): ReturnType<WeaveType["apply"]> {
  if (state.step !== "unravel") return { ok: false, reason: "no such step is running" };
  if (guest !== state.unravel!.prover) return { ok: false, reason: "it isn't your turn" };
  const next = structuredClone(state);
  endRound(next, guest, "gave-up", now);
  return { ok: true, state: next };
}
