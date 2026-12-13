import { apply, newGame, viewFor } from "../../src/engine/game";
import type { Action, GameState, GuestView, WeaveView } from "../../src/shared/types";

export function must(state: GameState, action: Action, now = 0): GameState {
  const r = apply(state, action, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

/** The seed whose series draws The Cipher first, then The Weave, then The Quadrille. */
export const CIPHER_FIRST_SEED = 13;

/** A Foyer with `n` guests joined (the game takes two; more are for rejecting). By default its series opens on The Cipher. */
export function foyerWith(n: number, seed = CIPHER_FIRST_SEED): GameState {
  let s = newGame(seed);
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
}

/** A started game whose Host has ended it early: the end screen. */
export function endedGame(seed = CIPHER_FIRST_SEED, now = 0): GameState {
  return must(must(foyerWith(2, seed), { type: "start", guest: "g0" }, now), { type: "endGame", guest: "g0" }, now);
}

const SECRETS: Record<string, string[]> = { g0: [..."18+63=9^2"], g1: [..."2×3^2=9×2"] };

/** Gets through the explainer video intro and think time, if the match is in them, skipping as Host and readying both guests at `now`. */
export function intoPlay(state: GameState, now: number): GameState {
  let s = state;
  while (s.phase === "match" && s.match?.intro) {
    if (s.match.intro.step === "video") {
      const host = s.guests.find((g) => g.id === s.host && !(s.left ?? []).includes(g.id));
      if (host) {
        s = must(s, { type: "skipIntro", guest: host.id }, now);
      } else {
        for (const g of s.guests) {
          if (s.phase === "match" && s.match?.intro?.step === "video" && !(s.left ?? []).includes(g.id) && !s.absent.includes(g.id)) {
            s = must(s, { type: "skipIntro", guest: g.id }, now);
          }
        }
      }
    } else {
      for (const g of s.guests) {
        if (s.phase === "match" && s.match?.intro?.step === "think" && !(s.left ?? []).includes(g.id) && !s.absent.includes(g.id)) {
          s = must(s, { type: "ready", guest: g.id }, now);
        }
      }
    }
  }
  return s;
}

/**
 * Plays the running match to the end with scripted guests, whichever match it is, and returns the state at `now`.
 * A Cipher match: both submit their secrets, then the winner guesses the opponent's secret and the other guesses
 * wrong; a tie is both guessing right. A Weave match: the winner always goes first and calls a Knot after the
 * other's move, which the other gives up, in both rounds. A Quadrille match ends as its rounds do at 2 round wins
 * (the rounds themselves are tested in quadrille.test.ts). Weave and Quadrille matches can't tie.
 */
export function playMatch(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  const s = intoPlay(state, now);
  const type = s.match!.def.type;
  return type === "weave" ? playWeave(s, result, now) : type === "quadrille" ? playQuadrille(s, result, now) : type === "vigil" ? playVigil(s, result, now) : type === "maskedHand" ? playMaskedHand(s, result, now) : type === "brim" ? playBrim(s, result, now) : type === "lanterns" ? playLanterns(s, result, now) : type === "pageant" ? playPageant(s, result, now) : type === "murmur" ? playMurmur(s, result, now) : type === "folly" ? playFolly(s, result, now) : playCipher(s, result, now);
}

function playCipher(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  let s = must(state, { type: "submitSecret", guest: "g0", tiles: SECRETS.g0! }, now);
  s = must(s, { type: "submitSecret", guest: "g1", tiles: SECRETS.g1! }, now);
  const wrong = [..."123456789"];
  s = must(s, { type: "submitGuess", guest: "g0", tiles: result === "g1" ? wrong : SECRETS.g1! }, now);
  return must(s, { type: "submitGuess", guest: "g1", tiles: result === "g0" ? wrong : SECRETS.g0! }, now);
}

function playWeave(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  if (result === "tie") throw new Error("a Weave match can't tie");
  const loser = result === "g0" ? "g1" : "g0";
  let s = state;
  for (let round = 0; round < 2; round++) {
    const seen = () => (viewFor(s, result) as Extract<GuestView, { phase: "match" }>).match.view as WeaveView;
    // The winner goes first, whoever chooses.
    s = must(s, { type: "chooseFirst", guest: seen().chooser!, first: seen().chooser === result ? "me" : "you" }, now);
    const free = [...seen().board.rows.join("")].flatMap((ch, i) => (ch === "." ? [i] : []));
    s = must(s, { type: "placeThreads", guest: result, threads: [{ cell: free[0]!, colour: "A" }] }, now);
    s = must(s, { type: "placeThreads", guest: loser, threads: [{ cell: free[1]!, colour: "A" }, { cell: free[2]!, colour: "B" }] }, now);
    s = must(s, { type: "callKnot", guest: result }, now);
    s = must(s, { type: "giveUp", guest: loser }, now);
  }
  return s;
}

/** The Quadrille's rounds are played in quadrille.test.ts; here the match is set to the state two round wins leave, and the clock settles it. */
function playQuadrille(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  if (result === "tie") throw new Error("a Quadrille match can't tie");
  const m = structuredClone(state.match!);
  const q = m.state as { step: string; points: Record<string, number>; outcome: unknown; mover: string | null; deadline: number | null; clockEnds: number | null };
  q.step = "done";
  q.points[result] = 2;
  q.outcome = { winner: result };
  q.mover = null;
  q.deadline = null;
  q.clockEnds = null;
  return must({ ...state, match: m }, { type: "tick" }, now);
}

/** The Vigil's Lots are played in vigil.test.ts; here the match is set to the state its last Lot leaves, and the clock settles it. */
function playVigil(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  const m = structuredClone(state.match!);
  const v = m.state as { step: string; outcome: unknown; why: string; deadline: number | null };
  v.step = "done";
  v.outcome = result === "tie" ? { tie: true } : { winner: result };
  v.why = result === "tie" ? "level" : "favours";
  v.deadline = null;
  return must({ ...state, match: m }, { type: "tick" }, now);
}

/** The Masked Hand's Deals are played in masked-hand.test.ts; here the match is set to the state its last Deal leaves, and the clock settles it. */
function playMaskedHand(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  const m = structuredClone(state.match!);
  const h = m.state as { step: string; outcome: unknown; why: string; betting: unknown; accusation: unknown; stepEndsAt: number | null; chips: Record<string, number> };
  h.step = "ended";
  h.betting = null;
  h.accusation = null;
  h.stepEndsAt = null;
  h.chips = result === "tie" ? { g0: 60, g1: 60 } : result === "g0" ? { g0: 70, g1: 50 } : { g0: 50, g1: 70 };
  h.outcome = result === "tie" ? { tie: true } : { winner: result };
  h.why = result === "tie" ? "level" : "chips";
  return must({ ...state, match: m }, { type: "tick" }, now);
}

/** The Brim's Deals are played in brim-*.test.ts; here the match is set to the state its last Deal leaves, and the clock settles it. */
function playBrim(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  const m = structuredClone(state.match!);
  const b = m.state as { step: string; outcome: unknown; why: string; betting: unknown; pick: unknown; refill: unknown; stepEndsAt: number | null; showdownEndsAt: number | null; chips: Record<string, number> };
  b.step = "ended";
  b.betting = null;
  b.pick = null;
  b.refill = null;
  b.stepEndsAt = null;
  b.showdownEndsAt = null;
  b.chips = result === "tie" ? { g0: 60, g1: 60 } : result === "g0" ? { g0: 70, g1: 50 } : { g0: 50, g1: 70 };
  b.outcome = result === "tie" ? { tie: true } : { winner: result };
  b.why = result === "tie" ? "level" : "chips";
  return must({ ...state, match: m }, { type: "tick" }, now);
}

/** The Lanterns' Showings are played in lanterns-*.test.ts and lanterns-explainer.test.ts; here the match is set to the state its last Showing leaves, and the clock settles it. */
function playLanterns(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  const m = structuredClone(state.match!);
  const l = m.state as { step: string; play: unknown; outcome: unknown; deadline: number | null; garlands: Record<string, number[] | null> };
  l.step = "done";
  l.play = null;
  l.garlands = { g0: [0, 1, 3, 4, 5, 8, 9], g1: [0, 1, 3, 4, 5, 8, 9] };
  l.outcome = result === "tie" ? { tie: true } : { winner: result };
  l.deadline = null;
  return must({ ...state, match: m }, { type: "tick" }, now);
}

/** The Pageant's guests mark nothing, giving the quicker seal the win or waiting out each Search for a tie. */
function playPageant(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  let s = state;
  for (let seen = viewFor(s, "g0"); seen?.phase === "match" && seen.match.view?.type === "pageant"; seen = viewFor(s, "g0")) {
    if (seen.match.view.step === "search" && result !== "tie") {
      const other = result === "g0" ? "g1" : "g0";
      s = must(s, { type: "seal", guest: result }, now + 100);
      s = must(s, { type: "seal", guest: other }, now + 200);
    }
    now = s.deadline!;
    s = must(s, { type: "tick" }, now);
  }
  return s;
}

/** The Murmur's Keepings are played in murmur-keeping.test.ts and murmur-explainer.test.ts; here the match is set to the state its last Keeping leaves, and the clock settles it. */
function playMurmur(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  const m = structuredClone(state.match!);
  const st = m.state as {
    guests: string[];
    dealt: Record<string, string[]>;
    keepingIndex: number;
    step: string;
    password: string | null;
    turn: unknown;
    veils: unknown[];
    hunchStep: unknown;
    roses: Record<string, number>;
    rightHunches: Record<string, number>;
    keepings: unknown[];
    deadline: number | null;
  };
  st.step = "done";
  st.keepingIndex = st.guests.length;
  st.password = null;
  st.turn = null;
  st.veils = [];
  st.hunchStep = null;
  st.deadline = null;
  if (result !== "tie") {
    st.roses[result] = (st.roses[result] ?? 0) + 3;
    st.rightHunches[result] = (st.rightHunches[result] ?? 0) + 1;
  }
  st.keepings = st.guests.map((keeper) => ({
    keeper,
    password: st.dealt[keeper]![0]!,
    keeperLeft: false,
    veils: [],
    named: false,
  }));
  return must({ ...state, match: m }, { type: "tick" }, now);
}

/** The Folly: for a tie, skip three Commissions on the clock; for a winner, undercut on Commission 1 (+2) then build Commission 2 (+1) using the house's way. */
function playFolly(state: GameState, result: "g0" | "g1" | "tie", now: number): GameState {
  let s = state;
  let t = now;
  if (result === "tie") {
    while (s.phase === "match" && !s.match?.intro) {
      t = s.deadline!;
      s = must(s, { type: "tick" }, t);
    }
    return s;
  }
  const other = result === "g0" ? "g1" : "g0";
  // Commission 1: other pledges high, winner undercuts with house length (+2 Laurels).
  const house1 = (s.match!.state as { house: import("../../src/shared/types").FollyMove[] }).house;
  s = must(s, { type: "pledge", guest: other, moves: Math.min(9, house1.length + 1) }, t + 100);
  s = must(s, { type: "pledge", guest: result, moves: house1.length }, t + 200);
  t += 200;
  for (const m of house1) {
    t += 100;
    s = must(s, { ...m, guest: result }, t);
  }
  s = must(s, { type: "done", guest: result }, t + 100);
  t = s.deadline!;
  s = must(s, { type: "tick" }, t);
  // Commission 2: winner pledges alone, waits out Undercut, builds house way (+1 -> 3 Laurels).
  const house2 = (s.match!.state as { house: import("../../src/shared/types").FollyMove[] }).house;
  s = must(s, { type: "pledge", guest: result, moves: house2.length }, t + 100);
  t = s.deadline!;
  s = must(s, { type: "tick" }, t);
  for (const m of house2) {
    t += 100;
    s = must(s, { ...m, guest: result }, t);
  }
  s = must(s, { type: "done", guest: result }, t + 100);
  return must(s, { type: "tick" }, s.deadline!);
}
