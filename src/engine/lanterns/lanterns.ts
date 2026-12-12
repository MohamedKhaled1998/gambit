import type { Glow, GuestId, LanternsDef, LanternsPlay, LanternsStep, LanternsUnmasking, LanternsShowingView, LanternsView, MatchResult, Ranking, Rejection } from "../../shared/types";
import { duelGuests, duelRanking } from "../ranking";
import { shiftResume, type MatchType } from "../match-type";
import { drawInt } from "../random";
import { checkGarland, drawGarland, inRange, type GarlandReason } from "./garland";

/** A Showing: who led, the position of each guest's shown Lantern once shown, and who won once both are revealed. */
export interface LanternsShowing {
  leader: GuestId;
  /** Private until the unmasking: the position of each guest's shown Lantern. */
  lanterns: Record<GuestId, number>;
  /** The winner, "even" for equal Fortunes, null until both have shown. */
  result: GuestId | "even" | null;
}

/** What a Lanterns match holds. */
export interface LanternsState {
  def: LanternsDef;
  guests: [GuestId, GuestId];
  seed: number;
  /** Building the Garlands, then the Showings, then done. */
  step: LanternsStep;
  /** Private: each guest's Garland as they last set it, null for a Lantern not filled yet. */
  pending: Record<GuestId, (number | null)[]>;
  /** Private until the unmasking: each guest's sealed Garland, null until sealed or drawn. */
  garlands: Record<GuestId, number[] | null>;
  /** Who sealed a Garland of their own, in order. */
  sealed: GuestId[];
  /** Within the Showing now up: the leader shows, the follower answers, then the result shows; null outside the Showings. */
  play: LanternsPlay | null;
  /** Private: each guest's pending choice of Lantern, until they show. */
  choices: Record<GuestId, number | null>;
  /** Every Showing so far, the one now up last. */
  record: LanternsShowing[];
  deadline: number | null;
  /** The match's result once it has ended: more Showings won, or a tie. */
  outcome: MatchResult | null;
}

export type LanternsAction =
  | { type: "setGarland"; fortunes: (number | null)[] }
  | { type: "sealGarland"; fortunes: number[] }
  | { type: "choose"; lantern: number | null }
  | { type: "show"; lantern: number };

type LanternsType = MatchType<LanternsDef, LanternsState, LanternsAction>;
type Applied = ReturnType<LanternsType["apply"]>;

const NO_SUCH_STEP = { ok: false, reason: "no such step is running" } as const;

/** The Rejection for each rule a Garland breaks. */
const GARLAND_REJECTION: Record<GarlandReason, Rejection> = {
  "wrong length": "that Garland has the wrong number of Lanterns",
  "out of range": "that Garland holds a Fortune out of range",
  "goes down": "that Garland goes down",
  "too many copies": "that Garland holds a Fortune too many times",
  "over the total": "that Garland adds up to too much",
};

export const lanterns: LanternsType = {
  start(def, seats, seed, at) {
    const guests = duelGuests(seats);
    const empty = () => def.glows.map(() => null);
    return {
      state: {
        def: structuredClone(def),
        guests: [...guests],
        seed,
        step: "building",
        pending: { [guests[0]]: empty(), [guests[1]]: empty() },
        garlands: { [guests[0]]: null, [guests[1]]: null },
        sealed: [],
        play: null,
        choices: { [guests[0]]: null, [guests[1]]: null },
        record: [],
        deadline: at + def.buildSeconds * 1000,
        outcome: null,
      },
      seed,
    };
  },

  apply(state, action, guest, now) {
    if (!state.guests.includes(guest)) return NO_SUCH_STEP;
    if (action.type === "setGarland" || action.type === "sealGarland") return build(state, action, guest, now);
    if (action.type === "choose" || action.type === "show") return play(state, action, guest, now);
    return NO_SUCH_STEP;
  },

  tick(state, now) {
    if (state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    // Every event whose time has come runs at its own deadline, however late the tick.
    while (next.deadline !== null && now >= next.deadline) onDeadline(next, next.deadline);
    return next;
  },

  nextDeadline: (state) => state.deadline,

  viewFor(state, guest): LanternsView {
    const def = state.def;
    const seated = state.guests.includes(guest);
    const garland = seated ? (state.garlands[guest] ?? state.pending[guest]!) : null;
    return {
      type: "lanterns",
      step: state.step,
      glows: [...def.glows],
      fortunes: { ...def.fortunes },
      copies: def.copies,
      total: def.total,
      garland: garland ? [...garland] : null,
      sealed: seated && state.garlands[guest] !== null,
      ready: state.step === "building" ? state.sealed.length : state.guests.length,
      of: state.guests.length,
      showing: state.record.length,
      showings: def.showings,
      leader: current(state)?.leader ?? null,
      play: state.play,
      choice: seated ? state.choices[guest]! : null,
      shown: seated ? state.record.filter((s) => guest in s.lanterns).map((s) => s.lanterns[guest]!) : [],
      record: state.record.map((s) => showingView(state, s)),
      showingsWon: showingsWon(state),
      unshown: Object.fromEntries(state.guests.map((g) => [g, unshownByGlow(state, g)])),
      deadline: state.deadline,
    };
  },

  unmasking(state): LanternsUnmasking | null {
    if (!state.outcome) return null;
    const showingOf = (g: GuestId, at: number) => {
      const n = state.record.findIndex((s) => s.lanterns[g] === at);
      return n < 0 ? null : n + 1;
    };
    return {
      type: "lanterns",
      garlands: Object.fromEntries(state.guests.map((g) => [g, state.garlands[g]!.map((fortune, at) => ({ fortune, showing: showingOf(g, at) }))])),
      showings: state.record.map((s, i) => ({
        showing: i + 1,
        leader: s.leader,
        fortunes: Object.fromEntries(state.guests.map((g) => [g, shownFortune(state, s, g)])),
        winner: s.result === "even" ? null : s.result,
      })),
      // The match ends as soon as it is decided, so the last Showing played is the one that settled it.
      settling: state.record.length,
      winner: "winner" in state.outcome ? state.outcome.winner : null,
    };
  },
  presence: (state) => state,
  leave: (state) => state,
  resume: shiftResume,
  result: (state): Ranking | null => duelRanking(state.guests, state.outcome),
};

/** Setting a pending Garland (any Fortunes in range, unfinished or not) or sealing a valid one, final. */
function build(state: LanternsState, action: Extract<LanternsAction, { type: "setGarland" | "sealGarland" }>, guest: GuestId, now: number): Applied {
  if (state.step !== "building") return NO_SUCH_STEP;
  if (state.garlands[guest] !== null) return { ok: false, reason: "you have already submitted" };
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  const next = structuredClone(state);
  if (action.type === "setGarland") {
    const fortunes = action.fortunes;
    if (!Array.isArray(fortunes) || fortunes.length !== state.def.glows.length) return { ok: false, reason: GARLAND_REJECTION["wrong length"] };
    // A pending Garland may break the order, copy and total rules while it is built; only its shape is checked.
    if (!fortunes.every((f) => f === null || inRange(state.def, f))) return { ok: false, reason: GARLAND_REJECTION["out of range"] };
    next.pending[guest] = [...fortunes];
    return { ok: true, state: next };
  }
  const check = checkGarland(state.def, action.fortunes);
  if (!check.ok) return { ok: false, reason: GARLAND_REJECTION[check.code] };
  next.garlands[guest] = [...action.fortunes];
  next.sealed.push(guest);
  if (next.sealed.length === next.guests.length) endBuilding(next, now);
  return { ok: true, state: next };
}

const current = (state: LanternsState): LanternsShowing | undefined => state.record[state.record.length - 1];
const rivalOf = (state: LanternsState, guest: GuestId): GuestId => (state.guests[0] === guest ? state.guests[1] : state.guests[0]);
/** Whose play it is: the leader's while leading, the follower's while answering, nobody's during the result. */
const toPlay = (state: LanternsState): GuestId | null => {
  const showing = current(state);
  if (!showing || state.play === "result" || state.play === null) return null;
  return state.play === "lead" ? showing.leader : rivalOf(state, showing.leader);
};
const isShown = (state: LanternsState, guest: GuestId, lantern: number) => state.record.some((s) => s.lanterns[guest] === lantern);
/** The Fortune in the Lantern `guest` showed in `showing`. */
const shownFortune = (state: LanternsState, showing: LanternsShowing, guest: GuestId): number => state.garlands[guest]![showing.lanterns[guest]!]!;

/** A Showing as everyone sees it: glows once shown, both Fortunes and the result only once both have shown. */
function showingView(state: LanternsState, showing: LanternsShowing): LanternsShowingView {
  const revealed = showing.result !== null;
  return {
    leader: showing.leader,
    glows: Object.fromEntries(Object.entries(showing.lanterns).map(([g, at]) => [g, state.def.glows[at]!])),
    fortunes: revealed ? Object.fromEntries(state.guests.map((g) => [g, shownFortune(state, showing, g)])) : null,
    result: showing.result,
  };
}

/** Choosing a Lantern (private, changeable) or showing one, in a Showing. */
function play(state: LanternsState, action: Extract<LanternsAction, { type: "choose" | "show" }>, guest: GuestId, now: number): Applied {
  if (state.step !== "showings" || state.play === "result") return NO_SUCH_STEP;
  if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
  const showing = current(state)!;
  const lantern = action.lantern;
  if (action.type === "choose") {
    // A guest may choose until they show: the follower may choose while the leader is still choosing.
    if (guest in showing.lanterns) return { ok: false, reason: "it isn't your play in this Showing" };
    if (lantern !== null && !isLantern(state, lantern)) return { ok: false, reason: "no such Lantern" };
    if (lantern !== null && isShown(state, guest, lantern)) return { ok: false, reason: "that Lantern has been shown" };
    const next = structuredClone(state);
    next.choices[guest] = lantern;
    return { ok: true, state: next };
  }
  if (toPlay(state) !== guest) return { ok: false, reason: "it isn't your play in this Showing" };
  if (!isLantern(state, lantern)) return { ok: false, reason: "no such Lantern" };
  if (isShown(state, guest, lantern)) return { ok: false, reason: "that Lantern has been shown" };
  const next = structuredClone(state);
  showLantern(next, guest, lantern, now);
  return { ok: true, state: next };
}

const isLantern = (state: LanternsState, lantern: unknown): lantern is number =>
  typeof lantern === "number" && Number.isInteger(lantern) && lantern >= 0 && lantern < state.def.glows.length;

/** `guest` shows `lantern` at `at`: the leader's glow goes public and the follower's clock starts, or both Fortunes are revealed. */
function showLantern(state: LanternsState, guest: GuestId, lantern: number, at: number): void {
  const showing = current(state)!;
  showing.lanterns[guest] = lantern;
  state.choices[guest] = null;
  if (state.play === "lead") {
    state.play = "answer";
    state.deadline = at + state.def.playSeconds * 1000;
    return;
  }
  const [a, b] = state.guests;
  const fortuneA = shownFortune(state, showing, a);
  const fortuneB = shownFortune(state, showing, b);
  showing.result = fortuneA === fortuneB ? "even" : fortuneA > fortuneB ? a : b;
  state.play = "result";
  state.deadline = at + state.def.resultSeconds * 1000;
}

/** Opens the next Showing at `at`, led by `leader`. */
function openShowing(state: LanternsState, leader: GuestId, at: number): void {
  state.record.push({ leader, lanterns: {}, result: null });
  state.play = "lead";
  for (const g of state.guests) state.choices[g] = null;
  state.deadline = at + state.def.playSeconds * 1000;
}

/** The guest's leftmost unshown Lantern: a missed play's worst result. */
const leftmostUnshown = (state: LanternsState, guest: GuestId): number =>
  state.def.glows.findIndex((_, at) => !isShown(state, guest, at));

/** What happens when the deadline at `at` passes: a missed play takes its worst result, or the next step begins. */
function onDeadline(state: LanternsState, at: number): void {
  if (state.step === "building") return endBuilding(state, at);
  if (state.step !== "showings") return;
  if (state.play === "lead" || state.play === "answer") return showLantern(state, toPlay(state)!, leftmostUnshown(state, toPlay(state)!), at);
  // The result has shown: the winner leads the next Showing, and an Even passes the lead.
  const showing = current(state)!;
  if (decide(state)) return;
  openShowing(state, showing.result === "even" ? rivalOf(state, showing.leader) : showing.result!, at);
}

/** A guest's unshown Lanterns counted by glow, never laid out by position, so a shown Lantern's position never shows. */
function unshownByGlow(state: LanternsState, guest: GuestId): Partial<Record<Glow, number>> {
  const counts: Partial<Record<Glow, number>> = {};
  state.def.glows.forEach((glow, at) => (counts[glow] = (counts[glow] ?? 0) + (isShown(state, guest, at) ? 0 : 1)));
  return counts;
}

/** Each guest's Showings won so far. */
function showingsWon(state: LanternsState): Record<GuestId, number> {
  return Object.fromEntries(state.guests.map((g) => [g, state.record.filter((s) => s.result === g).length]));
}

/** Ends the match after a Showing's result if it is decided: a lead greater than the Showings left, or the last Showing played. Returns whether it ended. */
function decide(state: LanternsState): boolean {
  const [a, b] = state.guests;
  const won = showingsWon(state);
  const lead = won[a]! - won[b]!;
  const left = state.def.showings - state.record.length;
  if (left > 0 && Math.abs(lead) <= left) return false;
  state.outcome = lead === 0 ? { tie: true } : { winner: lead > 0 ? a : b };
  state.step = "done";
  state.play = null;
  state.deadline = null;
  return true;
}

/** The building step ends at `at`: a complete, valid pending Garland is sealed as it is, and anything else replaced by a random valid one from the seed. */
function endBuilding(state: LanternsState, at: number): void {
  for (const g of state.guests) {
    if (state.garlands[g] !== null) continue;
    const pending = state.pending[g]!;
    if (checkGarland(state.def, pending).ok) state.garlands[g] = pending as number[];
    else [state.garlands[g], state.seed] = drawGarland(state.def, state.seed);
  }
  state.step = "showings";
  let first: number;
  [first, state.seed] = drawInt(state.seed, 0, state.guests.length - 1);
  openShowing(state, state.guests[first]!, at);
}
