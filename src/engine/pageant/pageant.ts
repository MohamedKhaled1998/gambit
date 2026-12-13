import type { GuestId, PageantAction, PageantDef, PageantReveal, PageantUnmasking, PageantView } from "../../shared/types";
import type { MatchPresence, MatchType } from "../match-type";
import { rankingOf } from "../ranking";
import { openSealed, sealedPresence, sealedReady, sealedResult, submitSealed, tickSealed, type SealedStep } from "../sealed-step";
import { FLAG_BANK } from "./data";
import { drawProcessions, type Procession } from "./procession";

type Phase =
  | { step: "parade"; parade: number; index: number; startsAt: number; deadline: number }
  | { step: "pause"; nextParade: number; deadline: number }
  | { step: "gap"; deadline: number }
  | { step: "search"; startsAt: number; seals: SealedStep<number>; marks: Record<GuestId, number[]> }
  | { step: "reveal"; deadline: number }
  | { step: "done" };

type ProcessionResult = Omit<PageantReveal, "gridColumns">;

export interface PageantState {
  def: PageantDef;
  guests: GuestId[];
  absent?: GuestId[];
  left?: GuestId[];
  processions: readonly Procession[];
  procession: number;
  phase: Phase;
  record: ProcessionResult[];
}

function current(state: PageantState): Procession {
  return state.processions[state.procession]!;
}

function parade(procession: Procession, parade: number, index: number, at: number): Phase {
  return { step: "parade", parade, index, startsAt: at, deadline: at + procession.settings.paradeFlagMs[parade]! };
}

function nextDeadline({ phase }: PageantState): number | null {
  if (phase.step === "done") return null;
  if (phase.step === "search") return phase.seals.endsAt;
  return phase.deadline;
}

function onDeadline(state: PageantState, at: number): PageantState {
  const { phase } = state;
  const procession = current(state);
  const { settings } = procession;
  switch (phase.step) {
    case "parade": {
      if (phase.index + 1 < procession.sequence.length) {
        return { ...state, phase: parade(procession, phase.parade, phase.index + 1, at) };
      }
      const nextParade = phase.parade + 1;
      return nextParade < settings.paradeFlagMs.length
        ? { ...state, phase: { step: "pause", nextParade, deadline: at + settings.paradePauseMs } }
        : { ...state, phase: { step: "gap", deadline: at + settings.searchGapMs } };
    }
    case "pause":
      return { ...state, phase: parade(procession, phase.nextParade, 0, at) };
    case "gap": {
      const seals = openSealed(state.guests, (guest) => !state.absent?.includes(guest), settings.searchMs, at, settings.searchMs);
      return { ...state, phase: { step: "search", startsAt: at, seals, marks: {} } };
    }
    case "search":
      return reveal(state, phase.marks, tickSealed(phase.seals, at), at);
    case "reveal": {
      const next = state.procession + 1;
      return next < state.processions.length && !hasUncatchableLead(state, next)
        ? { ...state, procession: next, phase: parade(state.processions[next]!, 0, 0, at) }
        : { ...state, phase: { step: "done" } };
    }
    case "done":
      return state;
  }
}

function reveal(state: PageantState, marks: Record<GuestId, number[]>, seals: SealedStep<number>, at: number): PageantState {
  const { grid, trueFlags, settings } = current(state);
  const sealTimes = sealedResult(seals);
  const truth = new Set(trueFlags);
  const result: ProcessionResult = {
    grid: [...grid],
    trueFlags: grid.flatMap((code, cell) => truth.has(code) ? [{ cell, code, name: FLAG_BANK[code].names }] : []),
    guests: state.guests.map((guest) => {
      const marked = marks[guest] ?? [];
      return {
        guest,
        marks: [...marked],
        sightings: marked.filter((cell) => truth.has(grid[cell]!)).length,
        sealTimeMs: sealTimes[guest]!,
      };
    }),
  };
  return { ...state, record: [...state.record, result], phase: { step: "reveal", deadline: at + settings.revealMs } };
}

function totalsOf(state: PageantState): PageantView["totals"] {
  return state.guests.map((guest, index) => {
    let sightings = 0;
    let sealTimeMs = 0;
    for (const reveal of state.record) {
      const result = reveal.guests[index]!;
      sightings += result.sightings;
      sealTimeMs += result.sealTimeMs;
    }
    return { guest, sightings, sealTimeMs };
  });
}

function hasUncatchableLead(state: PageantState, next: number): boolean {
  if (state.def.kind !== "duel") return false;
  const [first, second] = totalsOf(state);
  const sightingsLeft = state.processions.slice(next)
    .reduce((sum, { settings }) => sum + settings.trueFlagCount, 0);
  return Math.abs(first!.sightings - second!.sightings) > sightingsLeft;
}

function rankTotals(state: PageantState, totals: PageantView["totals"]) {
  const left = state.left ?? [];
  const ranking = rankingOf(state.guests.filter((guest) => !left.includes(guest)),
    Object.fromEntries(totals.map(({ guest, sightings }) => [guest, sightings])),
    [Object.fromEntries(totals.map(({ guest, sealTimeMs }) => [guest, -sealTimeMs]))]);
  return [...ranking, ...[...left].reverse().map((guest) => [guest])];
}

function tick(state: PageantState, now: number): PageantState {
  let at = nextDeadline(state);
  while (at !== null && now >= at) {
    state = onDeadline(state, at);
    at = nextDeadline(state);
  }
  return state;
}

const NO_STEP = { ok: false, reason: "no such step is running" } as const;

export const pageant = {
  start(def, guests, seed, at, presence = { absent: [], left: [] }) {
    const drawn = drawProcessions(seed, def.processions);
    const state: PageantState = {
      def, guests: [...guests], processions: drawn.processions, procession: 0,
      phase: parade(drawn.processions[0]!, 0, 0, at), record: [],
      ...(def.kind === "salon" && { absent: [...presence.absent], left: [...presence.left] }),
    };
    return { state, seed: drawn.seed };
  },

  apply(state, action, guest, now) {
    const { phase } = state;
    if (phase.step !== "search" || !state.guests.includes(guest) || !phase.seals.here[guest]) return NO_STEP;
    if (now >= phase.seals.endsAt) return { ok: false, reason: "time is up" };
    if (Object.hasOwn(phase.seals.acts, guest)) return { ok: false, reason: "you have already submitted" };

    if (action.type === "seal") {
      const sealed = submitSealed(phase.seals, guest, Math.round((now - phase.startsAt) / 100) * 100);
      if (!sealed.ok) return NO_STEP;
      return {
        ok: true,
        state: sealed.state.status === "revealed"
          ? reveal(state, phase.marks, sealed.state, now)
          : { ...state, phase: { ...phase, seals: sealed.state } },
      };
    }
    if (action.type !== "mark" && action.type !== "unmark") return NO_STEP;

    const { grid, settings } = current(state);
    const { cell } = action;
    if (!Number.isInteger(cell) || cell < 0 || cell >= grid.length) return { ok: false, reason: "no such flag" };
    const marks = Object.hasOwn(phase.marks, guest) ? phase.marks[guest]! : [];
    const marked = marks.includes(cell);
    if (marked === (action.type === "mark")) return { ok: true, state };
    if (action.type === "mark" && marks.length >= settings.trueFlagCount) return { ok: false, reason: "all slots are filled" };
    const picked = action.type === "mark" ? [...marks, cell] : marks.filter((mark) => mark !== cell);
    return { ok: true, state: { ...state, phase: { ...phase, marks: { ...phase.marks, [guest]: picked } } } };
  },

  tick,

  nextDeadline,

  viewFor(state, guest): PageantView {
    const { phase } = state;
    const procession = current(state);
    const own = state.guests.includes(guest);
    return {
      type: "pageant",
      step: phase.step,
      procession: state.procession,
      deadline: nextDeadline(state),
      flag: phase.step === "parade" ? {
        code: procession.sequence[phase.index]!,
        parade: phase.parade,
        index: phase.index,
        startsAt: phase.startsAt,
        durationMs: procession.settings.paradeFlagMs[phase.parade]!,
      } : null,
      search: phase.step === "search" ? {
        grid: [...procession.grid],
        gridColumns: procession.settings.gridColumns,
        trueCount: procession.settings.trueFlagCount,
        marks: own && Object.hasOwn(phase.marks, guest) ? [...phase.marks[guest]!] : [],
        sealed: own && Object.hasOwn(phase.seals.acts, guest),
        ready: sealedReady(phase.seals),
      } : null,
      reveal: phase.step === "reveal" ? { ...state.record.at(-1)!, gridColumns: procession.settings.gridColumns } : null,
      totals: totalsOf(state),
    };
  },

  unmasking(state): PageantUnmasking | null {
    if (state.phase.step !== "done") return null;
    const totals = totalsOf(state);
    const [first] = rankTotals(state, totals);
    const winner = totals.find(({ guest }) => guest === first![0])!;
    const tiedOnSightings = !state.left?.includes(winner.guest) && totals.some(({ guest, sightings }) =>
      guest !== winner.guest && !state.left?.includes(guest) && sightings === winner.sightings);
    return {
      type: "pageant",
      processions: state.record.map((reveal, index) => {
        const procession = state.processions[index]!;
        return { ...reveal, gridColumns: procession.settings.gridColumns, sequence: [...procession.sequence] };
      }),
      totals,
      decidedBy: first!.length > 1 ? "tie" : tiedOnSightings ? "sealTime" : "sightings",
    };
  },
  presence(state, guest, here, now, table?: MatchPresence) {
    if (state.def.kind === "duel" || !state.guests.includes(guest) || state.left?.includes(guest)) return state;
    const before = state.absent ?? [];
    if (here === !before.includes(guest)) return state;
    const absent = table ? [...table.absent] : here ? before.filter((g) => g !== guest) : [...before, guest];
    const next = { ...tick(state, now), absent };
    const { phase } = next;
    if (phase.step !== "search") return next;
    const present = Object.fromEntries(state.guests.map((id) => [id, !absent.includes(id)]));
    const seals = sealedPresence({ ...phase.seals, here: present }, guest, here);
    return seals.status === "revealed"
      ? reveal(next, phase.marks, seals, now)
      : { ...next, phase: { ...phase, seals } };
  },
  leave(state, guest, now) {
    if (state.def.kind === "duel" || !state.guests.includes(guest) || state.left?.includes(guest)) return state;
    const live = tick(state, now);
    if (live.phase.step === "done") return live;
    const next = { ...live, left: [...(live.left ?? []), guest] };
    const { phase } = next;
    const absent = [...new Set([...(next.absent ?? []), guest])];
    if (phase.step !== "search") return { ...next, absent };
    const marks = { ...phase.marks };
    const acts = { ...phase.seals.acts };
    delete marks[guest];
    delete acts[guest];
    const seals = sealedPresence({ ...phase.seals, acts }, guest, false);
    return seals.status === "revealed"
      ? reveal({ ...next, absent }, marks, seals, now)
      : { ...next, absent, phase: { ...phase, marks, seals } };
  },

  resume(state, _now, elapsed) {
    const { phase } = state;
    if (elapsed <= 0 || phase.step === "done") return state;
    if (phase.step === "search") {
      return { ...state, phase: {
        ...phase, startsAt: phase.startsAt + elapsed,
        seals: { ...phase.seals, endsAt: phase.seals.endsAt + elapsed },
      } };
    }
    const deadline = phase.deadline + elapsed;
    return { ...state, phase: phase.step === "parade"
      ? { ...phase, deadline, startsAt: phase.startsAt + elapsed }
      : { ...phase, deadline } };
  },

  result(state) {
    if (state.phase.step !== "done") return null;
    return rankTotals(state, totalsOf(state));
  },
} satisfies MatchType<PageantDef, PageantState, PageantAction>;
