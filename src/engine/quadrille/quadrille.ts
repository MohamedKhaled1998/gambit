import type { GuestId, LegalMove, MatchResult, Ranking, Piece, PieceKind, QuadrilleDef, QuadrilleFigure, QuadrilleUnmasking, QuadrilleView, RoutineSlot, Square } from "../../shared/types";
import { duelGuests, duelRanking } from "../ranking";
import type { MatchType } from "../match-type";
import { drawInt, shuffle } from "../random";
import { legalMoves } from "./moves";

/** What a Quadrille match holds. A Routine's hidden part and a draft never leave here except to their own guest. */
export interface QuadrilleState {
  def: QuadrilleDef;
  guests: [GuestId, GuestId];
  seed: number;
  /** The round being played, from 1. */
  round: number;
  /** Rounds won, by guest. */
  points: Record<GuestId, number>;
  pieces: Piece[];
  taken: Record<GuestId, PieceKind[]>;
  first: GuestId;
  step: "routine" | "reorder" | "moves" | "done";
  /** Each guest's played order of Figure ids; it changes only when a Routine or a re-order ends. */
  routines: Record<GuestId, string[]>;
  /** The order each guest is setting or re-ordering; only meaningful in those steps, and private. */
  draft: Record<GuestId, string[]>;
  /** Who has pressed Ready in the Routine or re-order. */
  ready: GuestId[];
  /** How many Figures of the Routine each guest has danced, and how many they dance before re-ordering. */
  pos: Record<GuestId, number>;
  limit: Record<GuestId, number>;
  mover: GuestId | null;
  reorderer: GuestId | null;
  /** The cycle being danced, from 1; it ends when the first player has danced five Figures. */
  cycle: number;
  /** The Routine's or re-order's end; null in moves, where the move clock only shows (see `clockEnds`). */
  deadline: number | null;
  /** When the mover's clock runs out: their 90 s move, or the 30 s penalty move. */
  clockEnds: number | null;
  /** The guest who ran out of time, while the other guest makes the penalty move with that guest's Figure. */
  penalty: GuestId | null;
  last: QuadrilleView["last"];
  won: QuadrilleView["won"];
  outcome: MatchResult | null;
}

export type QuadrilleAction =
  | { type: "submitRoutine"; order: string[] }
  | { type: "ready" }
  | { type: "move"; piece: string; row: number; column: number };

type QuadrilleType = MatchType<QuadrilleDef, QuadrilleState, QuadrilleAction>;
type Result = ReturnType<QuadrilleType["apply"]>;

const reject = (reason: Extract<Result, { ok: false }>["reason"]): Result => ({ ok: false, reason });
const otherOf = (state: QuadrilleState, guest: GuestId): GuestId => state.guests.find((g) => g !== guest)!;

export const quadrille: QuadrilleType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    const [toss, s1] = drawInt(seed, 0, 1);
    const ids = def.figures.map((f) => f.id);
    const [dealt0, s2] = shuffle(s1, ids);
    const [dealt1, s3] = shuffle(s2, ids);
    const pieces = startPieces(def, guests);
    const state: QuadrilleState = {
      def: structuredClone(def),
      guests: [...guests],
      seed: s3,
      round: 1,
      points: { [guests[0]]: 0, [guests[1]]: 0 },
      pieces,
      taken: { [guests[0]]: [], [guests[1]]: [] },
      first: guests[toss as 0 | 1],
      step: "routine",
      routines: { [guests[0]]: [...dealt0], [guests[1]]: [...dealt1] },
      draft: { [guests[0]]: dealt0, [guests[1]]: dealt1 },
      ready: [],
      pos: { [guests[0]]: 0, [guests[1]]: 0 },
      limit: { [guests[0]]: 5, [guests[1]]: 5 },
      mover: null,
      reorderer: null,
      cycle: 1,
      deadline: at + def.routineSeconds * 1000,
      clockEnds: null,
      penalty: null,
      last: null,
      won: null,
      outcome: null,
    };
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return reject("no such step is running");
    const setting = state.step === "routine" || state.step === "reorder";
    if (action.type === "submitRoutine" || action.type === "ready") {
      if (!setting) return reject("no such step is running");
      if (state.step === "reorder" && guest !== state.reorderer) return reject("it isn't your turn");
      if (state.deadline !== null && now >= state.deadline) return reject("time is up");
      if (state.ready.includes(guest)) return reject("you have already submitted");
      const next = structuredClone(state);
      if (action.type === "submitRoutine") {
        const ids = state.def.figures.map((f) => f.id);
        const order = action.order;
        if (!Array.isArray(order) || order.length !== ids.length || !ids.every((id) => order.includes(id))) return reject("a Routine holds each of the five Figures once");
        next.draft[guest] = [...order];
        return { ok: true, state: next };
      }
      next.ready.push(guest);
      if (next.step === "routine" ? next.ready.length === 2 : true) endSetting(next, now);
      return { ok: true, state: next };
    }
    if (action.type === "move") {
      if (state.step !== "moves") return reject("no such step is running");
      if (guest !== state.mover) return reject("it isn't your turn");
      if (state.clockEnds !== null && now >= state.clockEnds) return reject("time is up");
      const legal = legalOf(state, state.penalty ?? guest).find((m) => m.piece === action.piece && m.row === action.row && m.column === action.column);
      if (!legal) return reject("that move isn't legal for your Figure");
      const next = structuredClone(state);
      play(next, state.penalty ?? guest, legal, now, state.penalty ? "penalty" : null);
      return { ok: true, state: next };
    }
    return reject("no such step is running");
  },

  tick(state, now) {
    // Each timeout runs at the moment it fell due, so a late tick can't give anyone extra time.
    let next = state;
    for (;;) {
      if (next.step === "moves" && next.clockEnds !== null && now >= next.clockEnds) {
        next = structuredClone(next);
        const at = next.clockEnds!;
        if (next.penalty === null) {
          // The mover ran out of time: the other guest moves one of their pieces with their Figure.
          next.penalty = next.mover;
          next.mover = otherOf(next, next.penalty!);
          next.clockEnds = at + next.def.penaltySeconds * 1000;
        } else {
          // The penalty move timed out too: a random legal move from the seed.
          const legal = legalOf(next, next.penalty);
          const [i, seed] = drawInt(next.seed, 0, legal.length - 1);
          next.seed = seed;
          play(next, next.penalty, legal[i]!, at, "random");
        }
        continue;
      }
      if (next.deadline === null || now < next.deadline) return next;
      // A Routine or re-order that timed out keeps the current order.
      next = structuredClone(next);
      endSetting(next, next.deadline!);
    }
  },

  nextDeadline: (state) => state.deadline ?? state.clockEnds,

  viewFor(state, guest): QuadrilleView {
    const [a, b] = state.guests;
    // An onlooker is no guest: no draft of theirs, and no Routine of either side face up before it is used.
    const seated = state.guests.includes(guest);
    const slots = (g: GuestId): RoutineSlot[] => {
      const own = g === guest || state.step === "done";
      const editing = state.step === "routine" || (state.step === "reorder" && state.reorderer === g);
      // A Routine being set or re-ordered is private; the rival sees what was face up before, and nothing in the opening.
      if (editing && own) return state.draft[g]!.map((figure): RoutineSlot => ({ figure, status: "waiting" }));
      if (state.step === "routine") return state.routines[g]!.map((): RoutineSlot => ({ figure: null, status: "waiting" }));
      const order = state.routines[g]!;
      return order.map((figure, i): RoutineSlot => {
        const status: RoutineSlot["status"] =
          i < state.pos[g]! ? "used" : i === state.pos[g] && i < state.limit[g]! ? "next" : i >= state.limit[g]! ? "out" : "waiting";
        return { figure: own || status === "used" || status === "next" ? figure : null, status };
      });
    };
    const mine = guest === state.mover;
    return {
      type: "quadrille",
      step: state.step,
      rows: state.def.rows,
      columns: state.def.columns,
      thrones: { [a]: throneOf(state.def, 0), [b]: throneOf(state.def, 1) },
      figures: structuredClone(state.def.figures),
      pieces: state.pieces.map((p) => ({ ...p })),
      taken: { [a]: [...state.taken[a]!], [b]: [...state.taken[b]!] },
      round: state.round,
      points: { ...state.points },
      roundsToWin: state.def.roundsToWin,
      cycle: state.cycle,
      cycleCap: state.def.cycleCap,
      first: state.first,
      mover: state.mover,
      reorderer: state.reorderer,
      deadline: state.step === "moves" ? state.clockEnds : state.deadline,
      routines: { [a]: slots(a), [b]: slots(b) },
      draft: seated && (state.step === "routine" || state.step === "reorder") && (state.step === "routine" || state.reorderer === guest) ? [...state.draft[guest]!] : null,
      ready: [...state.ready],
      legal: mine && state.step === "moves" ? legalOf(state, state.penalty ?? guest) : [],
      penalty: state.penalty,
      last: state.last && { ...state.last },
      won: state.won && { ...state.won },
    };
  },

  unmasking(state): QuadrilleUnmasking | null {
    const won = state.won;
    if (!state.outcome || !won || !won.winner || won.why === "level") return null;
    const [a, b] = state.guests;
    const last = state.last;
    const decisive = won.why === "took-crown" || won.why === "reached-throne";
    return {
      type: "quadrille",
      rows: state.def.rows,
      columns: state.def.columns,
      thrones: { [a]: throneOf(state.def, 0), [b]: throneOf(state.def, 1) },
      pieces: state.pieces.map((p) => ({ ...p })),
      taken: { [a]: [...state.taken[a]!], [b]: [...state.taken[b]!] },
      winner: won.winner,
      why: won.why,
      move: decisive && last && last.piece && last.from && last.to ? { guest: last.guest, figure: last.figure, piece: last.piece, from: { ...last.from }, to: { ...last.to }, takes: last.takes } : null,
    };
  },

  presence: (state) => state,
  leave: (state) => state,
  pause: (state) => state,
  resume: (state, _now, pausedForMs) =>
    state.step === "done"
      ? state
      : {
          ...state,
          deadline: state.deadline === null ? null : state.deadline + pausedForMs,
          clockEnds: state.clockEnds === null ? null : state.clockEnds + pausedForMs,
        },

  result: (state): Ranking | null => duelRanking(state.guests, state.outcome),
};

/** A guest's Throne: the square their Crown starts on. The second guest's side is the first's turned half a circle. */
export function throneOf(def: QuadrilleDef, side: 0 | 1): Square {
  const crown = def.start.find((p) => p.kind === "crown")!;
  return side === 0 ? { row: crown.row, column: crown.column } : { row: def.rows - 1 - crown.row, column: def.columns - 1 - crown.column };
}

export function startPieces(def: QuadrilleDef, guests: readonly [GuestId, GuestId]): Piece[] {
  const pieces: Piece[] = [];
  guests.forEach((owner, side) => {
    def.start.forEach((p, i) => {
      const row = side === 0 ? p.row : def.rows - 1 - p.row;
      const column = side === 0 ? p.column : def.columns - 1 - p.column;
      pieces.push({ id: `${owner}-${p.kind === "crown" ? "crown" : `escort${i}`}`, owner, kind: p.kind, row, column });
    });
  });
  return pieces;
}

const figureOf = (state: QuadrilleState, guest: GuestId): QuadrilleFigure => {
  const id = state.routines[guest]![state.pos[guest]!]!;
  return state.def.figures.find((f) => f.id === id)!;
};

const legalOf = (state: QuadrilleState, guest: GuestId): LegalMove[] =>
  legalMoves(state.pieces, guest, figureOf(state, guest), state.def.rows, state.def.columns);

/** The Routine or a re-order is over: the drafts are played, both first Figures show, and play goes on. */
function endSetting(state: QuadrilleState, now: number): void {
  const guests = state.step === "routine" ? state.guests : [state.reorderer!];
  for (const g of guests) {
    state.routines[g] = [...state.draft[g]!];
    state.pos[g] = 0;
    state.limit[g] = 5;
  }
  // In the opening the second player dances 4 Figures before their re-order.
  if (state.step === "routine") state.limit[otherOf(state, state.first)] = 4;
  const mover = state.step === "routine" ? state.first : otherOf(state, state.reorderer!);
  state.step = "moves";
  state.reorderer = null;
  state.ready = [];
  state.deadline = null;
  beginTurn(state, mover, now);
}

/** Opens `mover`'s turn with their move clock; with no legal square, the turn is skipped and the Figure spent. */
function beginTurn(state: QuadrilleState, mover: GuestId, now: number): void {
  state.mover = mover;
  state.clockEnds = now + state.def.moveSeconds * 1000;
  if (legalOf(state, mover).length > 0) return;
  state.last = { guest: mover, figure: figureOf(state, mover).id, skipped: true, timeout: null, piece: null, from: null, to: null, takes: null };
  finishTurn(state, mover, now);
}

/** Performs a move: it may take a piece, and ends the round if it takes a Crown or a Crown lands on the other Throne. */
function play(state: QuadrilleState, guest: GuestId, move: LegalMove, now: number, timeout: "penalty" | "random" | null): void {
  state.penalty = null;
  const piece = state.pieces.find((p) => p.id === move.piece)!;
  const target = move.takes ? state.pieces.find((p) => p.id === move.takes)! : null;
  state.last = { guest, figure: figureOf(state, guest).id, skipped: false, timeout, piece: piece.id, from: { row: piece.row, column: piece.column }, to: { row: move.row, column: move.column }, takes: target?.kind ?? null };
  if (target) {
    state.pieces = state.pieces.filter((p) => p.id !== target.id);
    state.taken[guest]!.push(target.kind);
  }
  piece.row = move.row;
  piece.column = move.column;
  const side = state.guests.indexOf(guest) as 0 | 1;
  const foeThrone = throneOf(state.def, side === 0 ? 1 : 0);
  const why = target?.kind === "crown" ? "took-crown" : piece.kind === "crown" && piece.row === foeThrone.row && piece.column === foeThrone.column ? "reached-throne" : null;
  if (why) return endRound(state, guest, why, now);
  finishTurn(state, guest, now);
}

/** A round is won: the match ends at `roundsToWin`, otherwise the other guest goes first in the next round. */
function endRound(state: QuadrilleState, winner: GuestId, why: NonNullable<QuadrilleState["won"]>["why"], now: number): void {
  state.points[winner] = (state.points[winner] ?? 0) + 1;
  state.won = { winner, why };
  state.mover = null;
  state.deadline = null;
  state.clockEnds = null;
  state.penalty = null;
  if (state.points[winner]! >= state.def.roundsToWin) {
    state.outcome = { winner };
    state.step = "done";
    return;
  }
  state.first = otherOf(state, state.first);
  beginRound(state, now);
}

/** Sets a fresh board, deals new orders from the seed and opens the Routine; the round number counts only decided rounds. */
function beginRound(state: QuadrilleState, now: number): void {
  const ids = state.def.figures.map((f) => f.id);
  const [a, b] = state.guests;
  const [dealtA, s1] = shuffle(state.seed, ids);
  const [dealtB, s2] = shuffle(s1, ids);
  state.seed = s2;
  state.round = state.points[a]! + state.points[b]! + 1;
  state.pieces = startPieces(state.def, state.guests);
  state.taken = { [a]: [], [b]: [] };
  state.step = "routine";
  state.routines = { [a]: [...dealtA], [b]: [...dealtB] };
  state.draft = { [a]: dealtA, [b]: dealtB };
  state.ready = [];
  state.pos = { [a]: 0, [b]: 0 };
  state.limit = { [a]: 5, [b]: 5 };
  state.mover = null;
  state.reorderer = null;
  state.cycle = 1;
  state.deadline = now + state.def.routineSeconds * 1000;
  state.clockEnds = null;
  state.penalty = null;
}

/** The first player has finished the last cycle: more pieces wins, then the Crown nearer the other Throne, else the round is replayed. */
function capRound(state: QuadrilleState, now: number): void {
  const [a, b] = state.guests;
  const count = (g: GuestId) => state.pieces.filter((p) => p.owner === g).length;
  if (count(a) !== count(b)) return endRound(state, count(a) > count(b) ? a : b, "more-pieces", now);
  // On an empty board a Glide moves one square straight, so the Crown is its row plus column distance away.
  const away = (g: GuestId) => {
    const crown = state.pieces.find((p) => p.owner === g && p.kind === "crown")!;
    const throne = throneOf(state.def, state.guests.indexOf(g) === 0 ? 1 : 0);
    return Math.abs(crown.row - throne.row) + Math.abs(crown.column - throne.column);
  };
  if (away(a) !== away(b)) return endRound(state, away(a) < away(b) ? a : b, "nearer-throne", now);
  // Level: the same first player plays it again, and it doesn't count.
  state.won = { winner: null, why: "level" };
  beginRound(state, now);
}

/** After a turn: the mover re-orders when they have danced their Figures, otherwise the other guest moves. */
function finishTurn(state: QuadrilleState, mover: GuestId, now: number): void {
  state.pos[mover] = state.pos[mover]! + 1;
  if (state.pos[mover]! < state.limit[mover]!) return beginTurn(state, otherOf(state, mover), now);
  if (mover === state.first) {
    if (state.cycle >= state.def.cycleCap) return capRound(state, now);
    state.cycle += 1;
  }
  state.step = "reorder";
  state.reorderer = mover;
  state.mover = null;
  state.clockEnds = null;
  state.ready = [];
  state.draft[mover] = [...state.routines[mover]!];
  state.deadline = now + state.def.routineSeconds * 1000;
}
