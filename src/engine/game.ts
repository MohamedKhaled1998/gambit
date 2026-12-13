import {
  BREAK_MS,
  DELETE_AFTER_MS,
  LOCALES,
  type Locale,
  MATCHES_TO_WIN,
  SERIES_LENGTHS,
  SOIREE_LENGTHS,
  SOIREE_MATCHES,
  type SoireeScore,
  type Ranking,
  type MatchDef,
  type MatchResult,
  type Series,
  GUESTS_PER_GAME,
  SALON_MIN_GUESTS,
  seatsOf,
  type GameKind,
  MAX_NAME_LENGTH,
  MAX_ONLOOKERS,
  type Action,
  type ApplyResult,
  type CipherView,
  type WeaveView,
  type QuadrilleView,
  type BrimUnmasking,
  type BrimView,
  type MaskedHandUnmasking,
  type MaskedHandView,
  type VigilUnmasking,
  type VigilView,
  type LanternsUnmasking,
  type LanternsView,
  type PageantUnmasking,
  type PageantView,
  type MurmurUnmasking,
  type MurmurView,
  type FollyUnmasking,
  type FollyView,
  type Intro,
  type IntroView,
  type GameState,
  type GuestId,
  type GuestRecord,
  type FinishedMatchView,
  type GuestView,
  type MatchRun,
} from "../shared/types";
import { LIBRARY } from "../content/library";
import { drawMask } from "./masks";
import { MATCH_TYPES, type MatchType } from "./match-type";
import { drawInt, shuffle } from "./random";
import { narratorView } from "./narrate";

/** The rules engine: pure, with no clock, no Math.random and no platform imports. */

export function newGame(seed: number, kind: GameKind = "duel", roomLanguage: Locale = "en"): GameState {
  return { kind, roomLanguage: LOCALES.includes(roomLanguage) ? roomLanguage : "en", soireeLength: "three", seriesLength: "best-of-three", allowed: libraryOf(kind).map((m) => m.id), phase: "foyer", seed: seed >>> 0, host: null, guests: [], onlookers: [], deadline: null, paused: null, absent: [], match: null, series: null, told: [], narration: null };
}

/** A stored state with the fields later versions added filled in, so a game saved before them still plays. */
export function normalizeState(state: GameState): GameState {
  const kind = state.kind ?? "duel";
  const normal = { ...state, kind, roomLanguage: state.roomLanguage ?? "en", soireeLength: state.soireeLength ?? "three", seriesLength: state.seriesLength ?? "best-of-three", allowed: state.allowed ?? libraryOf(kind).map((m) => m.id), onlookers: state.onlookers ?? [], paused: state.paused ?? null };
  // A Salon series saved before the Soirée score existed gets an empty one.
  if (kind === "salon" && normal.series && !normal.series.soiree) normal.series = { ...normal.series, soiree: emptySoiree(normal.guests.map((g) => g.id)) };
  return normal;
}

/** A Soirée score with nothing scored. */
function emptySoiree(guests: GuestId[]): SoireeScore {
  return { points: Object.fromEntries(guests.map((g) => [g, 0])), places: Object.fromEntries(guests.map((g) => [g, guests.map(() => 0)])), rankings: [], winners: [] };
}

/** The matches a game of this kind draws from: its own kind only. */
const libraryOf = (kind: GameKind): MatchDef[] => LIBRARY.filter((m) => m.kind === kind);

/** Whether a match plays this many guests. */
const fits = (def: MatchDef, guests: number): boolean => def.guestCounts.includes(guests);

/** The guest counts a match that doesn't fit the guests present needs, as a range; null when it fits. */
function needs(def: MatchDef, guests: number): { min: number; max: number } | null {
  if (fits(def, guests)) return null;
  const counts = [...def.guestCounts].sort((a, b) => a - b);
  return { min: counts[0]!, max: counts[counts.length - 1]! };
}

/** Why the Host can't start yet, or null. */
function startBlock(state: GameState): Extract<ApplyResult, { ok: false }>["reason"] | null {
  if (state.kind === "duel") return state.guests.length === GUESTS_PER_GAME ? null : "need exactly 2 guests to start";
  if (state.guests.length < SALON_MIN_GUESTS) return "need at least 3 guests to start";
  if (!libraryOf("salon").some((m) => state.allowed.includes(m.id) && fits(m, state.guests.length))) return "no allowed match fits these guests";
  return null;
}

const reject = (reason: Extract<ApplyResult, { ok: false }>["reason"]): ApplyResult => ({ ok: false, reason });

/** The actions an onlooker may take; everything else touches play, and is rejected. */
const ONLOOKER_ACTIONS: readonly Action["type"][] = ["join", "switchRole", "setInPerson", "presence", "tick"];
/** Actions still allowed while the Host has paused the game. */
const ALLOWED_WHILE_PAUSED: readonly Action["type"][] = ["resume", "endGame", "leave", "presence", "setRoomLanguage"];

function requireActiveHost(state: GameState, guest: GuestId): Extract<ApplyResult, { ok: false }>["reason"] | null {
  if (!state.guests.some((g) => g.id === guest)) return "no such guest";
  if (state.phase === "foyer") return "the game hasn't started";
  if (guest !== state.host) return "only the Host can do that";
  return null;
}

/** Resumes a paused game at `now`, shifting all deadlines and intro/match timestamps by the pause duration. */
function resumeState(state: GameState, now: number): GameState {
  const paused = state.paused!;
  const elapsed = Math.max(0, now - paused.at);
  const absentAtPause = paused.absent;
  let next = structuredClone(state);
  next.paused = null;
  if (next.deadline !== null) next.deadline += elapsed;
  if (next.narration !== null) next.narration.startedAt += elapsed;
  if (next.match?.intro) {
    next.match.intro.startedAt += elapsed;
  }
  if (next.phase === "match" && next.match && !next.match.intro) {
    const run = matchOf(next.match);
    const resumed = run.type.resume ? run.type.resume(run.state, now, elapsed) : run.state;
    next.match.state = resumed;
    next.deadline = run.type.nextDeadline(resumed);
    next = matchPresence({ ...next, absent: absentAtPause }, next, now);
  }
  return endBelowMinimum(endBreakIfReady(endIntroIfReady(next, now), now), now);
}

export function apply(state: GameState, action: Action, now: number): ApplyResult {
  if ("guest" in action && !ONLOOKER_ACTIONS.includes(action.type) && state.onlookers.some((o) => o.id === action.guest)) return reject("onlookers can't act on play");
  // A finished game takes no more play, but its Host can still hand a guest a re-join link.
  const open = action.type === "tick" || action.type === "presence" || (!state.cancelled && (action.type === "rejoinLink" || action.type === "rematch" || action.type === "pickOneMore" || action.type === "acceptOneMore"));
  if (!open && state.phase === "ended") return reject("the game has ended");
  if ("guest" in action && action.type !== "rejoinLink" && (state.left ?? []).includes(action.guest)) return reject("you have left");
  if (state.paused && !ALLOWED_WHILE_PAUSED.includes(action.type)) return reject("the game is paused");
  switch (action.type) {
    case "presence": {
      const absent = state.guests.map((g) => g.id).filter((id) => !action.present.includes(id) || (state.left ?? []).includes(id));
      if (state.paused) return { ok: true, state: { ...state, absent } };
      return { ok: true, state: endBelowMinimum(endBreakIfReady(endIntroIfReady(matchPresence(state, { ...state, absent }, now), now), now), now) };
    }
    case "tick":
      return { ok: true, state: tick(state, now) };
    case "pause": {
      const err = requireActiveHost(state, action.guest);
      if (err) return reject(err);
      let next = structuredClone(tick(state, now));
      if (next.phase !== "match" && next.phase !== "break") return reject("the game has ended");
      if (next.phase === "match" && next.match && !next.match.intro) {
        const run = matchOf(next.match);
        if (run.type.pause) {
          next = settle(next, run.type.pause(run.state, now), now);
          if (next.phase !== "match" && next.phase !== "break") return { ok: true, state: next };
        }
      }
      next.paused = { by: action.guest, at: now, absent: [...next.absent] };
      return { ok: true, state: next };
    }
    case "resume": {
      const err = requireActiveHost(state, action.guest);
      if (err) return reject(err);
      if (!state.paused) return reject("the game isn't paused");
      return { ok: true, state: resumeState(state, now) };
    }
    case "endGame": {
      const err = requireActiveHost(state, action.guest);
      if (err) return reject(err);
      return { ok: true, state: end(state, now) };
    }
    case "cancelGame": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase !== "foyer") return reject("the game has started");
      if (action.guest !== state.host) return reject("only the Host can do that");
      return { ok: true, state: { ...end(state, now), cancelled: true } };
    }
    case "leave": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase === "foyer") {
        if (action.guest === state.host) return reject("the Host cancels the game in the Foyer");
        return {
          ok: true,
          state: {
            ...state,
            guests: state.guests.filter((g) => g.id !== action.guest),
            absent: state.absent.filter((id) => id !== action.guest),
          },
        };
      }
      if (state.phase !== "match" && state.phase !== "break") return reject("the game hasn't started");
      if (state.kind === "salon") return leaveSoiree(state, action.guest, now);
      const other = state.guests.find((g) => g.id !== action.guest)!;
      return { ok: true, state: end(state, now, false, { winner: other.id, forfeitedBy: action.guest }) };
    }
    case "rematch": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase !== "ended" || state.deadline === null || !state.series) return reject("the game hasn't ended");
      if (state.series.rematch.includes(action.guest)) return reject("you have already submitted");
      if (!canContinue(state)) return reject("not enough guests remain");
      const rematch = [...state.series.rematch, action.guest];
      if (rematch.length < remaining(state)) return { ok: true, state: { ...state, series: { ...state.series, rematch } } };
      return { ok: true, state: startSeries({ ...withoutLeavers(state), narration: null }, now) };
    }
    case "pickOneMore": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase !== "ended" || state.deadline === null || !state.series) return reject("the game hasn't ended");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (!libraryOf(state.kind).some((m) => m.id === action.match)) return reject("no such match");
      if (!canContinue(state)) return reject("not enough guests remain");
      if (!fits(libraryOf(state.kind).find((m) => m.id === action.match)!, remaining(state))) return reject("no such match");
      return { ok: true, state: { ...state, series: { ...state.series, oneMore: { pick: action.match, accepted: [] } } } };
    }
    case "acceptOneMore": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase !== "ended" || state.deadline === null || !state.series) return reject("the game hasn't ended");
      const one = state.series.oneMore;
      if (!one?.pick) return reject("no such step is running");
      if (one.accepted.includes(action.guest)) return reject("you have already submitted");
      const accepted = [...one.accepted, action.guest];
      if (accepted.length < remaining(state)) return { ok: true, state: { ...state, series: { ...state.series, oneMore: { pick: one.pick, accepted } } } };
      return { ok: true, state: startOneMore(withoutLeavers(state), one.pick, now) };
    }
    case "setRoomLanguage": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (!LOCALES.includes(action.language)) return reject("no such language");
      return { ok: true, state: { ...state, roomLanguage: action.language } };
    }
    case "setInPerson": {
      const next = structuredClone(state);
      const who = [...next.guests, ...next.onlookers].find((g) => g.id === action.guest);
      if (!who) return reject("no such guest");
      who.inPerson = action.inPerson === true;
      return { ok: true, state: next };
    }
    case "rejoinLink": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (!state.guests.some((g) => g.id === action.target)) return reject("no such guest");
      return { ok: true, state };
    }
    case "join": {
      const watching = action.role === "watch";
      if (!watching && state.phase !== "foyer") return reject("doors are closed");
      if (everyone(state).some((g) => g.id === action.guest)) return reject("already joined");
      if (!watching && state.guests.length >= seatsOf(state.kind)) return reject("no seat is free");
      if (watching && state.onlookers.length >= MAX_ONLOOKERS) return reject("this game is full");
      const name = action.name.trim();
      if (name.length === 0) return reject("name needed");
      if ([...name].length > MAX_NAME_LENGTH) return reject("name too long");
      const [mask, seed] = drawMask(state.seed, everyone(state).map((g) => g.mask));
      if (watching) return { ok: true, state: { ...state, seed, onlookers: [...state.onlookers, { id: action.guest, name, mask, joinedAt: now, inPerson: true }] } };
      return {
        ok: true,
        state: { ...state, seed, host: state.host ?? action.guest, guests: [...state.guests, { id: action.guest, name, mask, joinedAt: now }] },
      };
    }
    case "switchRole": {
      if (state.phase !== "foyer") return reject("the game has started");
      if (action.role === "play") {
        const me = state.onlookers.find((o) => o.id === action.guest);
        if (!me) return reject(state.guests.some((g) => g.id === action.guest) ? "already joined" : "no such guest");
        if (state.guests.length >= seatsOf(state.kind)) return reject("no seat is free");
        return { ok: true, state: { ...state, guests: [...state.guests, me], onlookers: state.onlookers.filter((o) => o.id !== me.id) } };
      }
      const me = state.guests.find((g) => g.id === action.guest);
      if (!me) return reject(state.onlookers.some((o) => o.id === action.guest) ? "already joined" : "no such guest");
      if (me.id === state.host) return reject("the Host keeps their seat");
      if (state.onlookers.length >= MAX_ONLOOKERS) return reject("this game is full");
      return { ok: true, state: { ...state, guests: state.guests.filter((g) => g.id !== me.id), onlookers: [...state.onlookers, me] } };
    }
    case "removeGuest": {
      if (state.phase !== "foyer") return reject("the game has started");
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (action.target === state.host) return reject("the Host can't be removed");
      if (!state.guests.some((g) => g.id === action.target)) return reject("no such guest");
      return { ok: true, state: { ...state, guests: state.guests.filter((g) => g.id !== action.target) } };
    }
    case "setSeriesLength":
    case "setSoireeLength":
    case "setAllowedMatches": {
      if (state.phase !== "foyer") return reject("the game has started");
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      if (action.type === "setSoireeLength") {
        if (state.kind !== "salon") return reject("a Duel has no Soirée");
        if (!SOIREE_LENGTHS.includes(action.length)) return reject("no such Soirée length");
        return { ok: true, state: { ...state, soireeLength: action.length } };
      }
      if (action.type === "setSeriesLength") {
        if (!SERIES_LENGTHS.includes(action.length)) return reject("no such series length");
        return { ok: true, state: { ...state, seriesLength: action.length } };
      }
      if (!Array.isArray(action.matches) || !action.matches.every((id) => libraryOf(state.kind).some((m) => m.id === id))) return reject("no such match");
      const allowed = libraryOf(state.kind).map((m) => m.id).filter((id) => action.matches.includes(id));
      if (allowed.length === 0) return reject("allow at least one match");
      return { ok: true, state: { ...state, allowed } };
    }
    case "start": {
      if (state.phase !== "foyer") return reject("the game has started");
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.guest !== state.host) return reject("only the Host can do that");
      const blocked = startBlock(state);
      if (blocked) return reject(blocked);
      return { ok: true, state: startSeries(state.kind === "salon" ? closeDoors(state) : state, now) };
    }
    case "skipIntro":
    case "ready": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (action.type === "ready" && state.phase === "break") return breakReady(state, action.guest, now);
      if (state.phase !== "match" || !state.match) return reject("the game hasn't started");
      // Once play has begun, Ready is the Quadrille's Routine Ready.
      if (action.type === "ready" && !state.match.intro) return matchAction(state, action, now);
      return introAction(state, action, now);
    }
    case "submitRoutine":
    case "press":
    case "release":
    case "bet":
    case "call":
    case "fold":
    case "pick":
    case "refill":
    case "accuse":
    case "move":
    case "chooseFirst":
    case "placeThreads":
    case "callKnot":
    case "setPaths":
    case "giveUp":
    case "submitSecret":
    case "submitGuess":
    case "mark":
    case "unmark":
    case "seal":
    case "setGarland":
    case "sealGarland":
    case "choose":
    case "murmur":
    case "hunch":
    case "show":
    case "pledge":
    case "lift":
    case "flip":
    case "undo":
    case "reset":
    case "done": {
      if (!state.guests.some((g) => g.id === action.guest)) return reject("no such guest");
      if (state.phase !== "match" || !state.match) return reject("the game hasn't started");
      return matchAction(state, action, now);
    }
  }
}

/** A guest taps Ready in the break. */
function breakReady(state: GameState, guest: GuestId, now: number): ApplyResult {
  if (!state.series?.next) return reject("no such step is running");
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  if (state.series.breakReady.includes(guest)) return reject("you have already submitted");
  const next = structuredClone(state);
  next.series!.breakReady.push(guest);
  return { ok: true, state: endBreakIfReady(next, now) };
}

/** The break ends once every guest who is here has tapped Ready; an absent guest never holds it up, but nobody being here doesn't end it. */
function endBreakIfReady(state: GameState, now: number): GameState {
  if (state.paused || state.phase !== "break" || !state.series?.next) return state;
  const ready = state.series.breakReady;
  const present = state.guests.filter((g) => !state.absent.includes(g.id));
  if (present.length === 0 || !present.every((g) => ready.includes(g.id))) return state;
  return startNext(state, now);
}

/** The break is over: the next match's explainer video intro or think time begins. */
function startNext(state: GameState, now: number): GameState {
  const def = state.series!.next!;
  return startMatch({ ...state, series: { ...state.series!, next: null, breakReady: [] } }, def, now);
}

/** Tells the match in play, once past its intro, who just dropped or returned, each at `now`, when the server saw it. */
function matchPresence(before: GameState, after: GameState, now: number): GameState {
  if (after.phase !== "match" || !after.match || after.match.intro) return after;
  const run = matchOf(after.match);
  let matchState = run.state;
  for (const g of after.guests) {
    const was = !before.absent.includes(g.id);
    const here = !after.absent.includes(g.id);
    if (was !== here) matchState = run.type.presence(matchState, g.id, here, now, {
      absent: after.absent,
      left: after.left ?? [],
    });
  }
  return matchState === run.state ? after : settle(after, matchState, now);
}

/** A guest's action to the match in play, once its explainer video intro and think time are over. */
function matchAction(state: GameState, action: Action & { guest: GuestId }, now: number): ApplyResult {
  if (state.match!.intro) return reject("no such step is running");
  const run = matchOf(state.match!);
  const { guest: _, ...own } = action;
  const r = run.type.apply(run.state, own, action.guest, now);
  if (!r.ok) return r;
  return { ok: true, state: settle(state, r.state, now) };
}

/** Whether a new guest may still ask to join: only while the Foyer is open. */
export function doorsOpen(state: GameState): boolean {
  return state.phase === "foyer";
}

/** Guests and onlookers: everyone with a mask. */
const everyone = (state: GameState): GuestRecord[] => [...state.guests, ...state.onlookers];

/** The doors close on a Salon: its seat order is drawn from the seed, and the guests stay in it for the Soirée. */
function closeDoors(state: GameState): GameState {
  const [guests, seed] = shuffle(state.seed, state.guests);
  return { ...state, guests, seed };
}

/** A match run, with its type's functions. */
function matchOf(run: NonNullable<GameState["match"]>): { type: MatchType; state: unknown } {
  return { type: MATCH_TYPES[run.def.type] as unknown as MatchType, state: run.state };
}

/** A series (a Soirée's too) with nothing won or scored, the matches in `played` drawn. */
function newSeries(state: GameState, played: string[]): Series {
  const guests = state.guests.map((g) => g.id);
  const soiree = state.kind === "salon" ? emptySoiree(guests) : null;
  return { taught: [], wins: Object.fromEntries(guests.map((g) => [g, 0])), results: [], played, next: null, winner: null, forfeitedBy: null, rematch: [], breakReady: [], soiree };
}

/** A new series: nothing won, the library unplayed, and a first match drawn. Used by the Host's start and the rematch. */
function startSeries(state: GameState, now: number): GameState {
  const series = newSeries(state, []);
  const [def, seed, played] = draw(state.seed, series.played, state.allowed, state);
  return startMatch({ ...structuredClone(state), seed, series: { ...series, played } }, def, now);
}

/** One more: a new single-match series of the picked match, with the same guests and allowed matches. */
function startOneMore(state: GameState, pick: string, now: number): GameState {
  const series = newSeries(state, [pick]);
  const def = structuredClone(libraryOf(state.kind).find((m) => m.id === pick)!);
  return startMatch({ ...structuredClone(state), seriesLength: "single", soireeLength: "single", series, narration: null }, def, now);
}

/** Every match of the library for One more's pick, those not played in the series first. */
function oneMoreChoices(state: GameState): { id: string; name: string; played: boolean }[] {
  const played = state.series!.results.map((r) => r.matchId);
  const all = libraryOf(state.kind).filter((m) => fits(m, remaining(state))).map((m) => ({ id: m.id, name: m.name, played: played.includes(m.id) }));
  return [...all.filter((c) => !c.played), ...all.filter((c) => c.played)];
}

/** Draws the next match from the allowed matches, never repeating one until all have been played. */
function draw(seed: number, played: string[], allowed: string[], state: GameState): [MatchDef, number, string[]] {
  const library = libraryOf(state.kind).filter((m) => allowed.includes(m.id) && fits(m, state.guests.length));
  const fresh = library.filter((m) => !played.includes(m.id));
  const pool = fresh.length > 0 ? fresh : library;
  const [i, next] = drawInt(seed, 0, pool.length - 1);
  const def = structuredClone(pool[i]!);
  return [def, next, fresh.length > 0 ? [...played, def.id] : [def.id]];
}

/** Starts a match of `def`: its definition is copied into the state, and its explainer video intro (first play in the series) or think time opens. */
function startMatch(state: GameState, def: MatchDef, now: number): GameState {
  const taught = state.series!.taught.includes(def.id);
  const series = { ...state.series!, taught: taught ? state.series!.taught : [...state.series!.taught, def.id] };
  return openIntro({ ...state, series, phase: "match", narration: null }, def, taught, now);
}

const explainerMs = (def: MatchDef): number => Math.round(def.explainer.durationSeconds * 1000);

/** The explainer video intro (unless `later`), or think time, before the match's own phases. */
function openIntro(state: GameState, def: MatchDef, later: boolean, now: number, tied?: unknown): GameState {
  const video = !later && def.explainer.durationSeconds > 0;
  const intro: Intro = { step: video ? "video" : "think", later, startedAt: now, acted: [] };
  return { ...state, match: { def, state: null, intro, ...(tied !== undefined && { tied }) }, deadline: now + (video ? explainerMs(def) : thinkMs(def, later)) };
}

const thinkMs = (def: MatchDef, later: boolean): number => (later ? def.thinkSeconds.later : def.thinkSeconds.first) * 1000;

/** Skipping and readying: the explainer video intro and think time's actions. Host skip is immediate. */
function introAction(state: GameState, action: Extract<Action, { type: "skipIntro" | "ready" }>, now: number): ApplyResult {
  const intro = state.match!.intro;
  const wanted = action.type === "skipIntro" ? "video" : "think";
  if (!intro || intro.step !== wanted) return reject("no such step is running");
  if (state.deadline !== null && now >= state.deadline) return reject("time is up");
  const next = structuredClone(state);
  const i = next.match!.intro!;
  if (action.type === "skipIntro" && action.guest === state.host) {
    return { ok: true, state: advanceIntro(next, now) };
  }
  if (i.acted.includes(action.guest)) return reject("you have already submitted");
  i.acted.push(action.guest);
  return { ok: true, state: endIntroIfReady(next, now) };
}

/** The guests who are here: seated, not absent. */
const presentGuests = (state: GameState): GuestId[] => state.guests.map((g) => g.id).filter((id) => !state.absent.includes(id));

/** The explainer video intro or think time ends once every guest who is here has acted; an absent guest never holds it up, and nobody being here doesn't end it. */
function endIntroIfReady(state: GameState, now: number): GameState {
  const intro = state.match?.intro;
  if (state.paused || state.phase !== "match" || !intro) return state;
  const present = presentGuests(state);
  if (present.length === 0 || !present.every((g) => intro.acted.includes(g))) return state;
  return advanceIntro(structuredClone(state), now);
}

/** Guests still in the Soirée: those who haven't left. An absent guest never lowers the count. */
const remaining = (state: GameState): number => state.guests.length - (state.left ?? []).length;

/** Fewer guests remain than three, or than each allowed match allows (none of them fits). */
function belowMinimum(state: GameState): boolean {
  if (state.kind !== "salon") return false;
  const needed = Math.max(SALON_MIN_GUESTS, Math.min(...state.allowed.map((id) => Math.min(...(LIBRARY.find((m) => m.id === id)?.guestCounts ?? [0])))));
  return remaining(state) < needed;
}

/** Between matches, a Soirée below the minimum to continue ends on its score so far; a match in play is finished first. */
function endBelowMinimum(state: GameState, now: number): GameState {
  if (state.phase !== "break" || !state.series?.soiree || !belowMinimum(state)) return state;
  const series = structuredClone(state.series);
  series.soiree!.winners = soireeWinners(state.guests.map((g) => g.id), series.soiree!, state.left);
  return end({ ...state, series }, now, true);
}


/** The game with only the guests still in it: a Rematch or One more seats those who stayed, in seat order. */
function withoutLeavers(state: GameState): GameState {
  const left = state.left ?? [];
  if (left.length === 0) return structuredClone(state);
  return { ...structuredClone(state), guests: state.guests.filter((g) => !left.includes(g.id)), absent: state.absent.filter((id) => !left.includes(id)), left: [] };
}

/** Whether a new Soirée could be played by the guests still in the game: at least three, and an allowed match that fits them. */
function canContinue(state: GameState): boolean {
  if (state.kind !== "salon") return true;
  const n = remaining(state);
  return n >= SALON_MIN_GUESTS && libraryOf("salon").some((m) => state.allowed.includes(m.id) && fits(m, n));
}

/** A guest leaves a Soirée: last in the match in play and every later one, and out of every step from now on. */
function leaveSoiree(state: GameState, guest: GuestId, now: number): ApplyResult {
  const at = state.paused ? state.paused.at : now;
  const before = { ...state, left: [...(state.left ?? [])] };
  const left = [...before.left, guest];
  const absent = state.absent.includes(guest) ? state.absent : [...state.absent, guest];
  let next: GameState = { ...state, left, absent };
  if (next.phase === "match" && next.match && !next.match.intro) {
    const run = matchOf(next.match);
    next = settle(next, run.type.leave(run.state, guest, at), at);
  }
  next = matchPresence(before, next, at);
  next = endBelowMinimum(next, now);
  if (next.paused && guest === next.host && next.phase !== "ended") {
    return { ok: true, state: resumeState(next, now) };
  }
  return { ok: true, state: endBreakIfReady(endIntroIfReady(next, now), now) };
}

/** The explainer video intro is over, or think time is: on to think time, or to play. */
function advanceIntro(state: GameState, now: number): GameState {
  const { def, intro } = state.match!;
  if (intro!.step === "video") {
    return { ...state, match: { def, state: null, intro: { ...intro!, step: "think", startedAt: now, acted: [] } }, deadline: now + thinkMs(def, intro!.later) };
  }
  const type = MATCH_TYPES[def.type] as unknown as MatchType;
  const [matchSeed, seed] = drawInt(state.seed, 0, 0x7fffffff);
  const { state: matchState } = type.start(def, state.guests.map((g) => g.id), matchSeed, now, {
    absent: state.absent,
    left: state.left ?? [],
  });
  return settle({ ...state, seed }, matchState, now, def);
}

/** The match's Ranking with the guests who left placed below the rest: later leavers above earlier ones. Null while the match runs. */
function rankingOf(state: GameState, def: MatchDef, matchState: unknown): Ranking | null {
  const ranking = (MATCH_TYPES[def.type] as unknown as MatchType).result(matchState);
  const left = state.kind === "salon" ? (state.left ?? []) : [];
  if (!ranking || left.length === 0) return ranking;
  const stayed = ranking.map((place) => place.filter((g) => !left.includes(g))).filter((place) => place.length > 0);
  return [...stayed, ...[...left].reverse().map((g) => [g])];
}

/** Stores the match's new state; a tie is replayed, a win goes into the series, and the deadline is set. */
function settle(state: GameState, matchState: unknown, now: number, def = state.match!.def): GameState {
  const next: GameState = { ...state, match: { def, state: matchState, intro: null } };
  const type = MATCH_TYPES[def.type] as unknown as MatchType;
  const ranking = rankingOf(next, def, matchState);
  if (ranking && state.kind === "salon") return finishSalonMatch(next, def, ranking, now);
  if (ranking && ranking[0]!.length > 1) {
    // A tie is replayed with fresh secrets, drawn from the advanced seed, and never counts: it skips the explainer video and thinks for the later length.
    // The tied match stays, unmasked, through that think time, so both guests and the Gallery see it was a tie.
    return openIntro(state, def, true, now, matchState);
  }
  if (ranking) return finishMatch(next, def, ranking[0]![0]!, now);
  return { ...next, deadline: type.nextDeadline(matchState) };
}

/** A match was won: the series goes on through a break, or ends at two wins. */
function finishMatch(state: GameState, def: MatchDef, winner: string, now: number): GameState {
  const series = structuredClone(state.series!);
  series.wins[winner] = (series.wins[winner] ?? 0) + 1;
  series.results.push({ matchId: def.id, name: def.name, winner });
  if (state.seriesLength === "single" || series.wins[winner] >= MATCHES_TO_WIN) return end({ ...state, series }, now, true, { winner });
  const [nextDef, seed, played] = draw(state.seed, series.played, state.allowed, state);
  series.next = nextDef;
  series.breakReady = [];
  series.played = played;
  return { ...state, series, seed, phase: "break", narration: null, deadline: now + BREAK_MS };
}

/** A Salon match ended in a Ranking: it scores points (never replayed), and the Soirée goes on through a break or ends after its last match. */
function finishSalonMatch(state: GameState, def: MatchDef, ranking: Ranking, now: number): GameState {
  const series = structuredClone(state.series!);
  const soiree = series.soiree!;
  const n = state.guests.length;
  let position = 0;
  const placePoints: number[] = [];
  for (const place of ranking) {
    placePoints.push(n - 1 - position);
    for (const g of place) {
      soiree.points[g] = (soiree.points[g] ?? 0) + (n - 1 - position);
      soiree.places[g]![position] = (soiree.places[g]![position] ?? 0) + 1;
    }
    position += place.length;
  }
  soiree.rankings.push({ matchId: def.id, name: def.name, ranking: ranking.map((p) => [...p]), points: placePoints });
  series.results.push({ matchId: def.id, name: def.name, winner: ranking[0]![0]! });
  if (soiree.rankings.length >= SOIREE_MATCHES[state.soireeLength] || belowMinimum(state)) {
    soiree.winners = soireeWinners(state.guests.map((g) => g.id), soiree, state.left);
    return end({ ...state, series }, now, true);
  }
  const [nextDef, seed, played] = draw(state.seed, series.played, state.allowed, state);
  series.next = nextDef;
  series.breakReady = [];
  series.played = played;
  return { ...state, series, seed, phase: "break", narration: null, deadline: now + BREAK_MS };
}

/** The end screen's order: guests who stayed by points and the tie-breaks (seat order when level), then those who left, later leavers above earlier ones. */
function standings(state: GameState, soiree: SoireeScore): { guest: GuestId; left: boolean }[] {
  const left = state.left ?? [];
  const all = state.guests.map((g) => g.id);
  const key = (g: GuestId) => [soiree.points[g] ?? 0, ...all.map((_, i) => soiree.places[g]![i] ?? 0)];
  const stayed = all.filter((g) => !left.includes(g)).map((g, i) => ({ g, i, k: key(g) }));
  stayed.sort((a, b) => {
    for (let j = 0; j < a.k.length; j++) if (a.k[j] !== b.k[j]) return b.k[j]! - a.k[j]!;
    return a.i - b.i;
  });
  return [...stayed.map((x) => ({ guest: x.g, left: false })), ...[...left].reverse().map((g) => ({ guest: g, left: true }))];
}

/** Most points, then more 1st places, more 2nd places…; every guest still level shares the win, in seat order. */
function soireeWinners(guests: GuestId[], soiree: SoireeScore, left: GuestId[] = []): GuestId[] {
  const all = guests;
  guests = guests.filter((g) => !left.includes(g));
  if (guests.length === 0) return [];
  const key = (g: GuestId) => [soiree.points[g] ?? 0, ...all.map((_, i) => soiree.places[g]![i] ?? 0)];
  const better = (a: GuestId, b: GuestId) => {
    const ka = key(a), kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
    return 0;
  };
  const best = guests.reduce((top, g) => (better(g, top) > 0 ? g : top));
  return guests.filter((g) => better(g, best) === 0);
}

/** The end screen; the game's storage is deleted `DELETE_AFTER_MS` later. */
function end(state: GameState, now: number, keepMatch = false, outcome: { winner: string; forfeitedBy?: string } | null = null): GameState {
  const done = structuredClone(state);
  if (done.series) {
    done.series.next = null;
    done.series.rematch = [];
    done.series.breakReady = [];
    if (outcome) {
      done.series.winner = outcome.winner;
      done.series.forfeitedBy = outcome.forfeitedBy ?? null;
    }
  }
  return { ...done, paused: null, phase: "ended", match: keepMatch ? state.match : null, narration: null, deadline: now + DELETE_AFTER_MS };
}

/** The clock: the end screen's deadline passes and the game is due for deletion. */
function tick(state: GameState, now: number): GameState {
  if (state.paused) return state;
  if (state.phase === "match" && state.match?.intro) {
    return state.deadline !== null && now >= state.deadline ? advanceIntro(structuredClone(state), now) : state;
  }
  if (state.phase === "match" && state.match) {
    const run = matchOf(state.match);
    return settle(state, run.type.tick(run.state, now), now);
  }
  if (state.deadline === null || now < state.deadline) return state;
  if (state.phase === "break" && state.series?.next) {
    return startNext(state, now);
  }
  return { ...structuredClone(state), narration: null, deadline: null };
}

/** Whether the game is finished and its storage due for deletion. */
export const isDeleted = (s: GameState): boolean => s.phase === "ended" && s.deadline === null;

/** Everything a guest may see; null for someone who has no seat. */
export function viewFor(state: GameState, guest: GuestId): GuestView | null {
  const me = state.guests.find((g) => g.id === guest) ?? state.onlookers.find((o) => o.id === guest);
  if (!me || state.host === null) return null;
  const guests = state.guests.map(({ id, name, mask }) => ({ id, name, mask: { ...mask }, disconnected: state.absent.includes(id) }));
  const series = state.series && {
    wins: { ...state.series.wins },
    results: state.series.results.map((r) => ({ ...r })),
    winner: state.series.winner,
    forfeitedBy: state.series.forfeitedBy,
    rematchReady: state.series.rematch.length,
    rematched: state.series.rematch.includes(guest),
    soiree: state.series.soiree ? structuredClone(state.series.soiree) : null,
    standings: state.series.soiree ? standings(state, state.series.soiree) : null,
    rematchOf: remaining(state),
  };
  const gallery = state.onlookers.map(({ id, name, mask }) => ({ id, name, mask: { ...mask } }));
  const seated = { kind: state.kind, seats: seatsOf(state.kind), series, gallery, you: guest, inPerson: me.inPerson === true, roomLanguage: state.roomLanguage, host: state.host, guests, narrator: narratorView(state, guest), paused: state.paused ? { at: state.paused.at } : null };
  switch (state.phase) {
    case "match": {
      if (!state.match) return null;
      const { def, intro } = state.match;
      const view = intro ? null : (matchOf(state.match).type.viewFor(state.match.state, guest) as CipherView | WeaveView | QuadrilleView | VigilView | MaskedHandView | BrimView | LanternsView | PageantView | MurmurView | FollyView);
      const explainer = {
        video: def.explainer.video,
        durationSeconds: def.explainer.durationSeconds,
        captions: {
          en: def.explainer.captions.en.map((c) => ({ ...c })),
          ...(def.explainer.captions.ar ? { ar: def.explainer.captions.ar.map((c) => ({ ...c })) } : {}),
        },
      };
      const tied = intro && state.match.tied !== undefined ? finishedView(state, { def, state: state.match.tied, intro: null }, guest) : null;
      return { ...seated, phase: "match", match: { matchId: def.id, name: def.name, rulesSummary: def.rulesSummary, rulesCard: def.rulesCard, explainer, intro: intro && introView(state, intro, guest), view, tied } };
    }
    case "break": {
      if (!state.series?.next || state.deadline === null || !state.match) return null;
      return {
        ...seated,
        phase: "break",
        next: { matchId: state.series.next.id, name: state.series.next.name, rulesSummary: state.series.next.rulesSummary },
        deadline: state.deadline,
        match: finishedView(state, state.match, guest)!,
        ready: state.series.breakReady.filter((g) => !state.absent.includes(g)).length,
        of: presentGuests(state).length,
        readied: state.series.breakReady.includes(guest),
      };
    }
    case "ended": {
      if (state.match?.intro) return null;
      return { ...seated, phase: "ended", cancelled: state.cancelled === true, match: state.match ? finishedView(state, state.match, guest) : null, oneMore: state.series && {
        choices: oneMoreChoices(state),
        picked: state.series.oneMore?.pick ?? null,
        accepted: state.series.oneMore?.accepted.length ?? 0,
        of: remaining(state),
        acceptedByYou: state.series.oneMore?.accepted.includes(guest) ?? false,
        canPick: guest === state.host,
      } };
    }
    case "foyer": {
      const blocked = startBlock(state);
      return { ...seated, phase: "foyer", canStart: guest === state.host && !blocked, canRemove: guest === state.host,
        seriesLength: state.seriesLength,
        soireeLength: state.soireeLength,
        startReason: blocked,
        matches: libraryOf(state.kind).map((m) => ({ id: m.id, name: m.name, allowed: state.allowed.includes(m.id), needs: state.kind === "salon" ? needs(m, state.guests.length) : null })),
        canChoose: guest === state.host,
      };
    }
  }
}

/** The unmasking: the finished match's final state as the match type shows it to `guest`. */
function finishedView(state: GameState, match: MatchRun, guest: GuestId): FinishedMatchView | null {
  if (match.intro) return null;
  const run = matchOf(match);
  const ranking = rankingOf(state, match.def, run.state);
  if (!ranking) return null;
  const result: MatchResult = ranking[0]!.length > 1 ? { tie: true } : { winner: ranking[0]![0]! };
  const unmasking = match.def.type === "vigil" ? (run.type.unmasking(run.state) as VigilUnmasking | null) : null;
  const hand = match.def.type === "maskedHand" ? (run.type.unmasking(run.state) as MaskedHandUnmasking | null) : null;
  const brim = match.def.type === "brim" ? (run.type.unmasking(run.state) as BrimUnmasking | null) : null;
  const lanterns = match.def.type === "lanterns" ? (run.type.unmasking(run.state) as LanternsUnmasking | null) : null;
  const pageant = match.def.type === "pageant" ? (run.type.unmasking(run.state) as PageantUnmasking | null) : null;
  const murmur = match.def.type === "murmur" ? (run.type.unmasking(run.state) as MurmurUnmasking | null) : null;
  const folly = match.def.type === "folly" ? (run.type.unmasking(run.state) as FollyUnmasking | null) : null;
  return { matchId: match.def.id, name: match.def.name, result, ranking: ranking.map((p) => [...p]), view: run.type.viewFor(run.state, guest) as CipherView | WeaveView | QuadrilleView | VigilView | MaskedHandView | BrimView | LanternsView | PageantView | MurmurView | FollyView, ...(unmasking && { vigil: unmasking }), ...(hand && { maskedHand: hand }), ...(brim && { brim }), ...(lanterns && { lanterns }), ...(pageant && { pageant }), ...(murmur && { murmur }), ...(folly && { folly }) };
}

function introView(state: GameState, intro: Intro, guest: GuestId): IntroView {
  return {
    step: intro.step,
    deadline: state.deadline!,
    ready: intro.acted.filter((g) => !state.absent.includes(g)).length,
    of: presentGuests(state).length,
    acted: intro.acted.includes(guest),
    startedAt: intro.startedAt,
  };
}

/** When the next `tick` is due, or null when nothing is waiting on the clock or the game is paused. */
export function nextDeadline(state: GameState): number | null {
  return state.paused ? null : state.deadline;
}
