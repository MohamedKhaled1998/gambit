import { THREADS_PER_COLOUR, WEAVE_COLOURS, type GuestId, type MatchResult, type Thread, type WeaveBoard, type WeaveDef, type WeaveView } from "../../shared/types";
import type { MatchType } from "../match-type";
import { drawInt } from "../random";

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
  step: "choose" | "turns" | "done";
  /** Who picks who goes first, while step is choose. */
  chooser: GuestId;
  /** Whose turn it is to place, while step is turns. */
  mover: GuestId | null;
  /** Turns placed so far this round. */
  turns: number;
  /** Every confirmed Thread of this round. */
  threads: Thread[];
  deadline: number | null;
  outcome: MatchResult | null;
}

export type WeaveAction = { type: "chooseFirst"; first: "me" | "you" } | { type: "placeThreads"; threads: Thread[] };

type WeaveType = MatchType<WeaveDef, WeaveState, WeaveAction>;

export const weave: WeaveType = {
  start(def, guests, seed, at) {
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
    return { ok: false, reason: "no such step is running" };
  },

  tick(state, now) {
    if (state.step === "done" || state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    if (state.step === "choose") {
      // The chooser didn't choose: they go first.
      beginTurn(next, next.chooser, now);
    } else {
      // The guest on turn didn't place: they lose the round.
      endRound(next, next.mover!, now);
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
    };
  },

  result: (state): MatchResult | null => state.outcome,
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
  state.deadline = now + state.def.chooseSeconds * 1000;
}

function beginTurn(state: WeaveState, mover: GuestId, now: number): void {
  state.step = "turns";
  state.mover = mover;
  state.deadline = now + state.def.turnSeconds * 1000;
}

/** `loser` lost the round: the other guest scores it, and the loser chooses the next round; the match ends at `roundsToWin`. */
function endRound(state: WeaveState, loser: GuestId, now: number): void {
  const winner = state.guests.find((g) => g !== loser)!;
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
