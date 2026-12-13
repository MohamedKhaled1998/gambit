import type {
  FollyAction,
  FollyBoard,
  FollyBuildResultView,
  FollyCommission,
  FollyDef,
  FollyMove,
  FollyPledgeView,
  FollyStep,
  FollyUnmasking,
  FollyUnmaskingCommission,
  FollyView,
  GuestId,
  MatchResult,
  Ranking,
  Rejection,
} from "../../shared/types";
import type { MatchType } from "../match-type";
import { duelGuests, duelRanking, rankingOf } from "../ranking";
import { startTurn, turnDeadline, turnPresence, type Turn } from "../turn-order";
import { applyMove, isCommissionMet } from "./board";
import { drawStartingBoard } from "./boards";
import { makeCommission } from "./commission";

export interface FollyState {
  def: FollyDef;
  guests: GuestId[];
  seed: number;
  board: FollyBoard;
  step: FollyStep;
  commissionNumber: number;
  commission: FollyCommission | null;
  /** Secret until unmasking: the walk that generated the current Commission. */
  house: FollyMove[];
  commissionStartBoard: FollyBoard;
  pledges: Record<GuestId, FollyPledgeView>;
  pledgeOrder: GuestId[];
  lowest: (FollyPledgeView & { guest: GuestId }) | null;
  mason: GuestId | null;
  masonPledge: number | null;
  masonUndercut: boolean;
  buildStartBoard: FollyBoard | null;
  standingMoves: FollyMove[];
  turn: Turn | null;
  laurels: Record<GuestId, number>;
  stoodCount: Record<GuestId, number>;
  builtCount: number;
  consecutiveSkips: number;
  lastResult: FollyBuildResultView | null;
  history: FollyUnmaskingCommission[];
  here: Record<GuestId, boolean>;
  left: GuestId[];
  deadline: number | null;
  outcome: MatchResult | null;
  ranking: Ranking | null;
}

export type FollyEngine = Omit<MatchType<FollyDef, FollyState, FollyAction>, "viewFor" | "unmasking"> & {
  viewFor(state: FollyState, guest: GuestId): FollyView;
  unmasking(state: FollyState): FollyUnmasking | null;
};
type Applied = ReturnType<FollyEngine["apply"]>;

const NO_SUCH_STEP: Applied = { ok: false, reason: "no such step is running" };
const reject = (reason: Rejection): Applied => ({ ok: false, reason });
const ms = (seconds: number): number => Math.round(seconds * 1000);
const cloneBoard = (board: readonly FollyBoard[number][]): FollyBoard => board.map((stack) => stack.map((block) => ({ ...block })));

export const folly: FollyEngine = {
  start(def, seats, seed, at, presence = { absent: [], left: [] }) {
    const salon = def.kind === "salon";
    if (salon && !def.guestCounts.includes(seats.length)) {
      throw new Error(`${def.name} doesn't play ${seats.length} guests`);
    }
    const guests = salon ? [...seats] : duelGuests(seats);
    const drawn = drawStartingBoard(def.boards, seed);
    const state: FollyState = {
      def: structuredClone(def),
      guests,
      seed: drawn.seed,
      board: drawn.board,
      step: "opening",
      commissionNumber: 0,
      commission: null,
      house: [],
      commissionStartBoard: cloneBoard(drawn.board),
      pledges: {},
      pledgeOrder: [],
      lowest: null,
      mason: null,
      masonPledge: null,
      masonUndercut: false,
      buildStartBoard: null,
      standingMoves: [],
      turn: null,
      laurels: Object.fromEntries(guests.map((g) => [g, 0])),
      stoodCount: Object.fromEntries(guests.map((g) => [g, 0])),
      builtCount: 0,
      consecutiveSkips: 0,
      lastResult: null,
      history: [],
      here: Object.fromEntries(guests.map((g) => [g, !salon || !presence.absent.includes(g)])),
      left: salon ? [...presence.left] : [],
      deadline: null,
      outcome: null,
      ranking: null,
    };

    openCommission(state, at);
    return { state, seed: state.seed };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest) || state.step === "done") return NO_SUCH_STEP;
    if (state.def.kind === "salon" && state.left.includes(guest)) return reject("you have left");
    if (action.type === "pledge") return applyPledge(state, action.moves, guest, now);
    if (action.type === "lift" || action.type === "flip" || action.type === "undo" || action.type === "reset" || action.type === "done") {
      return applyBuildAction(state, action, guest, now);
    }
    return NO_SUCH_STEP;
  },

  tick(state, now) {
    if (state.step === "done" || state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    while (next.deadline !== null && now >= next.deadline) {
      const prevDeadline = next.deadline;
      const prevStep = next.step;
      onDeadline(next, next.deadline);
      if (next.deadline !== null && next.deadline <= prevDeadline && next.step === prevStep) {
        throw new Error(`Folly tick stalled at step ${next.step} deadline ${next.deadline}`);
      }
    }
    return next;
  },

  nextDeadline: (state) => state.deadline,

  viewFor(state, _guest): FollyView {
    return {
      type: "folly",
      step: state.step,
      commissionNumber: state.commissionNumber,
      commission: state.commission ? { ...state.commission } : null,
      board: cloneBoard(state.board),
      pledges: Object.fromEntries(
        state.guests.filter((g) => g in state.pledges).map((g) => [g, { ...state.pledges[g]! }]),
      ),
      lowest: state.lowest ? { ...state.lowest } : null,
      mason: state.mason,
      moves: state.standingMoves.map((m) => ({ ...m })),
      movesUsed: state.standingMoves.length,
      movesAllowed: state.masonPledge,
      laurels: Object.fromEntries(state.guests.map((g) => [g, state.laurels[g] ?? 0])),
      stoodCount: { ...state.stoodCount },
      builtCount: state.builtCount,
      maxBuiltCommissions: state.def.maxBuiltCommissions,
      laurelsToWin: state.def.laurelsToWin,
      consecutiveSkips: state.consecutiveSkips,
      maxSkippedInARow: state.def.maxSkippedInARow,
      lastResult: state.lastResult ? { ...state.lastResult } : null,
      absent: state.def.kind === "salon" ? state.guests.filter((g) => state.here[g] === false) : [],
      left: [...state.left],
      deadline: state.deadline,
    };
  },

  unmasking(state): FollyUnmasking | null {
    if (state.step !== "done") return null;
    const winner = state.outcome && "winner" in state.outcome ? state.outcome.winner : state.ranking && state.ranking[0]!.length === 1 ? state.ranking[0]![0]! : null;
    return {
      type: "folly",
      board: cloneBoard(state.board),
      laurels: Object.fromEntries(state.guests.map((g) => [g, state.laurels[g] ?? 0])),
      stoodCount: { ...state.stoodCount },
      commissions: state.history.map((entry) => ({
        ...entry,
        commission: { ...entry.commission },
        startBoard: cloneBoard(entry.startBoard),
        pledges: entry.pledges.map((p) => ({ ...p })),
        moves: entry.moves.map((m) => ({ ...m })),
        house: entry.house.map((m) => ({ ...m })),
      })),
      winner,
    };
  },

  presence(state, guest, here, now) {
    if (state.def.kind !== "salon" || state.step === "done" || !state.guests.includes(guest)) return state;
    if (state.left.includes(guest) && here) return state;
    const ticked = folly.tick(state, now);
    if (ticked.step === "done") return ticked;
    const next = ticked === state ? structuredClone(state) : ticked;
    next.here = { ...next.here, [guest]: here };
    if (next.step === "undercut" && allEligiblePledged(next)) {
      startBuild(next, now);
    } else if (next.step === "build" && next.turn && next.turn.guest === guest) {
      next.turn = turnPresence(next.turn, here, now);
      next.deadline = turnDeadline(next.turn);
    }
    return next;
  },

  leave(state, guest, now) {
    if (state.def.kind !== "salon" || state.step === "done" || !state.guests.includes(guest) || state.left.includes(guest)) return state;
    const ticked = folly.tick(state, now);
    if (ticked.step === "done" || ticked.left.includes(guest)) return ticked;
    const next = ticked === state ? structuredClone(state) : ticked;
    next.left = [...next.left, guest];
    next.here = { ...next.here, [guest]: false };
    if (next.step === "undercut" && allEligiblePledged(next)) {
      startBuild(next, now);
    } else if (next.step === "build" && next.mason === guest) {
      abandonBuild(next, now);
    }
    return next;
  },

  resume(state, _now, pausedForMs) {
    if (state.step === "done" || pausedForMs <= 0) return state;
    const next = structuredClone(state);
    if (next.deadline !== null) next.deadline += pausedForMs;
    if (next.turn) {
      next.turn.endsAt += pausedForMs;
      if (next.turn.absentSince !== null) next.turn.absentSince += pausedForMs;
    }
    return next;
  },

  result: (state): Ranking | null => (state.def.kind === "duel" ? duelRanking(state.guests, state.outcome) : state.ranking),
};

function openCommission(state: FollyState, at: number): void {
  const nextNumber = state.history.length + 1;
  const made = makeCommission(state.board, nextNumber, state.seed, state.def);
  state.seed = made.seed;
  if (!made.ok) {
    finishMatch(state);
    return;
  }
  state.commissionNumber = nextNumber;
  state.commission = made.commission;
  state.house = made.house;
  state.commissionStartBoard = cloneBoard(state.board);
  state.pledges = {};
  state.pledgeOrder = [];
  state.lowest = null;
  state.mason = null;
  state.masonPledge = null;
  state.masonUndercut = false;
  state.buildStartBoard = null;
  state.standingMoves = [];
  state.turn = null;
  state.lastResult = null;
  state.step = "opening";
  state.deadline = at + ms(state.def.openSeconds);
}

function applyPledge(state: FollyState, moves: number, guest: GuestId, now: number): Applied {
  if (state.step !== "opening" && state.step !== "undercut") return NO_SUCH_STEP;
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  if (guest in state.pledges) return reject("you have already submitted");
  if (!Number.isInteger(moves) || moves < state.def.pledge.min || moves > state.def.pledge.max) {
    return reject("that Pledge is out of range");
  }
  if (state.step === "undercut" && state.lowest && moves >= state.lowest.moves) {
    return reject("an Undercut must be lower than the lowest Pledge");
  }

  const next = structuredClone(state);
  const inUndercut = next.step === "undercut";
  const entry: FollyPledgeView = { moves, undercut: inUndercut };
  next.pledges[guest] = entry;
  next.pledgeOrder.push(guest);
  next.lowest = { guest, ...entry };

  if (moves === next.def.pledge.min || allEligiblePledged(next)) {
    startBuild(next, now);
  } else if (!inUndercut) {
    next.step = "undercut";
    next.deadline = now + ms(next.def.undercutSeconds);
  }
  return { ok: true, state: next };
}

function allEligiblePledged(state: FollyState): boolean {
  const eligible =
    state.def.kind === "salon"
      ? state.guests.filter((g) => !state.left.includes(g) && state.here[g] !== false)
      : state.guests;
  return eligible.length > 0 && eligible.every((g) => g in state.pledges);
}

function startBuild(state: FollyState, at: number): void {
  const lowest = state.lowest!;
  state.step = "build";
  state.mason = lowest.guest;
  state.masonPledge = lowest.moves;
  state.masonUndercut = lowest.undercut;
  state.buildStartBoard = cloneBoard(state.board);
  state.standingMoves = [];
  state.consecutiveSkips = 0;
  if (state.def.kind === "salon") {
    if (state.left.includes(lowest.guest)) {
      abandonBuild(state, at);
      return;
    }
    state.turn = startTurn(lowest.guest, state.here[lowest.guest] !== false, at, ms(state.def.buildSeconds));
    state.deadline = turnDeadline(state.turn);
  } else {
    state.turn = null;
    state.deadline = at + ms(state.def.buildSeconds);
  }
}

function skipCommission(state: FollyState, at: number): void {
  state.consecutiveSkips += 1;
  state.history.push({
    commissionNumber: state.commissionNumber,
    commission: { ...state.commission! },
    startBoard: cloneBoard(state.commissionStartBoard),
    pledges: [],
    mason: null,
    moves: [],
    stood: null,
    laurelDelta: 0,
    skipped: true,
    house: state.house.map((m) => ({ ...m })),
  });
  if (state.consecutiveSkips >= state.def.maxSkippedInARow) {
    finishMatch(state);
    return;
  }
  openCommission(state, at);
}

function applyBuildAction(
  state: FollyState,
  action: Extract<FollyAction, { type: "lift" | "flip" | "undo" | "reset" | "done" }>,
  guest: GuestId,
  now: number,
): Applied {
  if (state.step !== "build") return NO_SUCH_STEP;
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  if (guest !== state.mason) return reject("only the Mason can do that");

  if (action.type === "done") {
    const next = structuredClone(state);
    finishBuild(next, now);
    return { ok: true, state: next };
  }

  if (action.type === "undo") {
    if (state.standingMoves.length === 0) return reject("no moves have been made");
    const next = structuredClone(state);
    next.standingMoves.pop();
    let rebuilt = cloneBoard(next.buildStartBoard!);
    for (const m of next.standingMoves) {
      const res = applyMove(rebuilt, m);
      if (!res.ok) throw new Error(`Invalid standing move on undo: ${res.reason}`);
      rebuilt = res.board;
    }
    next.board = rebuilt;
    return { ok: true, state: next };
  }

  if (action.type === "reset") {
    if (state.standingMoves.length === 0) return reject("no moves have been made");
    const next = structuredClone(state);
    next.board = cloneBoard(next.buildStartBoard!);
    next.standingMoves = [];
    return { ok: true, state: next };
  }

  if (state.standingMoves.length >= state.masonPledge!) return reject("no moves left in your Pledge");
  const move: FollyMove =
    action.type === "lift"
      ? { type: "lift", from: action.from, to: action.to, count: action.count }
      : { type: "flip", plinth: action.plinth, count: action.count };
  const applied = applyMove(state.board, move);
  if (!applied.ok) return reject(applied.reason);

  const next = structuredClone(state);
  next.board = applied.board;
  next.standingMoves.push(move);
  return { ok: true, state: next };
}

function abandonBuild(state: FollyState, at: number): void {
  const mason = state.mason!;
  const pledge = state.masonPledge!;
  const undercut = state.masonUndercut;
  state.builtCount += 1;
  state.consecutiveSkips = 0;

  state.history.push({
    commissionNumber: state.commissionNumber,
    commission: { ...state.commission! },
    startBoard: cloneBoard(state.commissionStartBoard),
    pledges: state.pledgeOrder.map((g) => ({ guest: g, ...state.pledges[g]! })),
    mason,
    moves: state.standingMoves.map((m) => ({ ...m })),
    stood: false,
    laurelDelta: 0,
    skipped: false,
    house: state.house.map((m) => ({ ...m })),
  });

  state.lastResult = {
    mason,
    pledge,
    undercut,
    moves: state.standingMoves.length,
    stood: false,
    delta: 0,
  };
  state.turn = null;
  const someoneWon = state.guests.some((g) => (state.laurels[g] ?? 0) >= state.def.laurelsToWin);
  if (someoneWon || state.builtCount >= state.def.maxBuiltCommissions) {
    finishMatch(state);
    return;
  }
  state.step = "result";
  state.deadline = at + ms(state.def.resultSeconds);
}

function finishBuild(state: FollyState, at: number): void {
  const mason = state.mason!;
  const pledge = state.masonPledge!;
  const undercut = state.masonUndercut;
  const stood = isCommissionMet(state.board, state.commission!);
  const magnitude = undercut ? 2 : 1;
  const delta = stood ? magnitude : -magnitude;

  state.laurels[mason] = (state.laurels[mason] ?? 0) + delta;
  if (stood) state.stoodCount[mason] = (state.stoodCount[mason] ?? 0) + 1;
  state.builtCount += 1;

  state.history.push({
    commissionNumber: state.commissionNumber,
    commission: { ...state.commission! },
    startBoard: cloneBoard(state.commissionStartBoard),
    pledges: state.pledgeOrder.map((g) => ({ guest: g, ...state.pledges[g]! })),
    mason,
    moves: state.standingMoves.map((m) => ({ ...m })),
    stood,
    laurelDelta: delta,
    skipped: false,
    house: state.house.map((m) => ({ ...m })),
  });

  state.lastResult = {
    mason,
    pledge,
    undercut,
    moves: state.standingMoves.length,
    stood,
    delta,
  };
  state.step = "result";
  state.turn = null;
  state.deadline = at + ms(state.def.resultSeconds);
}

function afterResult(state: FollyState, at: number): void {
  const someoneWon = state.guests.some((g) => (state.laurels[g] ?? 0) >= state.def.laurelsToWin);
  if (someoneWon || state.builtCount >= state.def.maxBuiltCommissions) {
    finishMatch(state);
    return;
  }
  openCommission(state, at);
}

function onDeadline(state: FollyState, at: number): void {
  if (state.step === "opening") {
    skipCommission(state, at);
    return;
  }
  if (state.step === "undercut") {
    startBuild(state, at);
    return;
  }
  if (state.step === "build") {
    finishBuild(state, at);
    return;
  }
  if (state.step === "result") {
    afterResult(state, at);
  }
}

function finishMatch(state: FollyState): void {
  state.step = "done";
  state.deadline = null;
  state.turn = null;
  state.mason = null;
  if (state.def.kind === "duel") {
    const [a, b] = state.guests as [GuestId, GuestId];
    const la = state.laurels[a] ?? 0;
    const lb = state.laurels[b] ?? 0;
    state.outcome = la === lb ? { tie: true } : { winner: la > lb ? a : b };
  } else {
    const stayed = state.guests.filter((g) => !state.left.includes(g));
    const places = stayed.length > 0 ? rankingOf(stayed, state.laurels, [state.stoodCount]) : [];
    for (const g of [...state.left].reverse()) places.push([g]);
    state.ranking = places;
  }
}
