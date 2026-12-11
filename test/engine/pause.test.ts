import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { apply, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import { preludeBeatAt, type Action, type GameState, type GuestView, type MaskedHandView, type QuadrilleView, type VigilView, type WeaveView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const started = (at = 1_000, matchId?: string) => {
  let foyer = foyerWith(2);
  if (matchId) foyer = must(foyer, { type: "setAllowedMatches", guest: "g0", matches: [matchId] }, 0);
  return must(foyer, { type: "start", guest: "g0" }, at);
};
const salonStarted = (n = 3, at = 1_000, matchId = "the-masked-table") => {
  let foyer = newGame(1, "salon");
  for (let i = 0; i < n; i++) foyer = must(foyer, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  foyer = must(foyer, { type: "setAllowedMatches", guest: "g0", matches: [matchId] }, 0);
  return must(foyer, { type: "start", guest: "g0" }, at);
};
const intoAllPlay = (state: GameState, now: number) => {
  let s = state;
  while (s.phase === "match" && s.match?.intro) {
    const type = s.match.intro.step === "prelude" ? "skipPrelude" : "ready";
    for (const g of s.guests) {
      if (s.phase === "match" && s.match?.intro) s = must(s, { type, guest: g.id }, now);
    }
  }
  return s;
};
const view = (s: GameState, guest: string) => viewFor(s, guest) as GuestView;
const matchView = (s: GameState, guest = "g0") => (view(s, guest) as Extract<GuestView, { phase: "match" }>).match;

describe("Pausing and resuming", () => {
  it("allows only the Host to pause and resume during an active match, think time, or break", () => {
    const prelude = started(1_000);
    expect(apply(prelude, { type: "pause", guest: "g1" }, 1_500)).toEqual({ ok: false, reason: "only the Host can do that" });

    const pausedPrelude = must(prelude, { type: "pause", guest: "g0" }, 1_500);
    expect(nextDeadline(pausedPrelude)).toBeNull();
    expect(view(pausedPrelude, "g0").paused).toEqual({ at: 1_500 });
    expect(view(pausedPrelude, "g1").paused).toEqual({ at: 1_500 });

    expect(apply(pausedPrelude, { type: "resume", guest: "g1" }, 2_000)).toEqual({ ok: false, reason: "only the Host can do that" });

    const resumedPrelude = must(pausedPrelude, { type: "resume", guest: "g0" }, 5_000);
    expect(view(resumedPrelude, "g0").paused).toBeNull();
    expect(nextDeadline(resumedPrelude)).not.toBeNull();
  });

  it("rejects pause and resume in the Foyer and on the end screen", () => {
    const foyer = foyerWith(2);
    expect(apply(foyer, { type: "pause", guest: "g0" }, 100)).toEqual({ ok: false, reason: "the game hasn't started" });
    expect(apply(foyer, { type: "resume", guest: "g0" }, 100)).toEqual({ ok: false, reason: "the game hasn't started" });

    const ended = must(started(1_000), { type: "endGame", guest: "g0" }, 2_000);
    expect(apply(ended, { type: "pause", guest: "g0" }, 2_500)).toEqual({ ok: false, reason: "the game has ended" });
    expect(apply(ended, { type: "resume", guest: "g0" }, 2_500)).toEqual({ ok: false, reason: "the game has ended" });
  });

  it("rejects pause when already paused, and resume when not paused", () => {
    const active = intoPlay(started(1_000), 1_000);
    expect(apply(active, { type: "resume", guest: "g0" }, 1_100)).toEqual({ ok: false, reason: "the game isn't paused" });

    const paused = must(active, { type: "pause", guest: "g0" }, 1_100);
    expect(apply(paused, { type: "pause", guest: "g0" }, 1_200)).toEqual({ ok: false, reason: "the game is paused" });
  });

  it("rejects pause and resume from onlookers and guests who left a Salon", () => {
    const withOnlooker = must(foyerWith(2), { type: "join", guest: "o", name: "Watcher", role: "watch" }, 500);
    const active = must(withOnlooker, { type: "start", guest: "g0" }, 1_000);
    expect(apply(active, { type: "pause", guest: "o" }, 1_100)).toEqual({ ok: false, reason: "onlookers can't act on play" });

    const salon = salonStarted(3, 1_000);
    const left = must(salon, { type: "leave", guest: "g1" }, 1_100);
    expect(apply(left, { type: "pause", guest: "g1" }, 1_200)).toEqual({ ok: false, reason: "you have left" });
  });

  it("can pause and resume during a break", () => {
    const inBreak = playMatch(intoPlay(started(1_000), 1_000), "g0", 2_000);
    expect(inBreak.phase).toBe("break");
    const pausedBreak = must(inBreak, { type: "pause", guest: "g0" }, 3_000);
    expect(nextDeadline(pausedBreak)).toBeNull();
    expect(view(pausedBreak, "g1").paused).toEqual({ at: 3_000 });
    const resumedBreak = must(pausedBreak, { type: "resume", guest: "g0" }, 10_000);
    expect(view(resumedBreak, "g0").paused).toBeNull();
    expect(nextDeadline(resumedBreak)).toBe(39_000);
  });
});

describe("Actions while paused", () => {
  it("rejects all gameplay and clock actions while paused", () => {
    const paused = must(intoPlay(started(1_000), 1_000), { type: "pause", guest: "g0" }, 2_000);
    const blocked: Action[] = [
      { type: "tick" },
      { type: "pause", guest: "g0" },
      { type: "skipPrelude", guest: "g0" },
      { type: "ready", guest: "g0" },
      { type: "replayPrelude", guest: "g0" },
      { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] },
      { type: "submitGuess", guest: "g0", tiles: [..."123456789"] },
      { type: "chooseFirst", guest: "g0", first: "me" },
      { type: "placeThreads", guest: "g0", threads: [] },
      { type: "callKnot", guest: "g0" },
      { type: "setPaths", guest: "g0", paths: {} },
      { type: "giveUp", guest: "g0" },
      { type: "submitRoutine", guest: "g0", order: [] },
      { type: "move", guest: "g0", piece: "p", row: 0, column: 0 },
      { type: "press", guest: "g0" },
      { type: "release", guest: "g0" },
      { type: "bet", guest: "g0", to: 1 },
      { type: "call", guest: "g0" },
      { type: "fold", guest: "g0" },
      { type: "accuse", guest: "g0", accusation: null },
      { type: "removeGuest", guest: "g0", target: "g1" },
      { type: "setSeriesLength", guest: "g0", length: "single" },
      { type: "setInPerson", guest: "g1", inPerson: true },
      { type: "rejoinLink", guest: "g0", target: "g1" },
      { type: "join", guest: "o", name: "Watcher", role: "watch" },
    ];
    for (const action of blocked) {
      expect(apply(paused, action, 5_000)).toEqual({ ok: false, reason: "the game is paused" });
    }
  });

  it("still allows resume, endGame, leave, and presence while paused", () => {
    const base = started(1_000);
    const skippedOne = must(base, { type: "skipPrelude", guest: "g0" }, 1_100);
    const paused = must(skippedOne, { type: "pause", guest: "g0" }, 1_200);

    // Presence updates disconnected status without advancing the paused Prelude!
    const absent = must(paused, { type: "presence", present: ["g0"] }, 2_000);
    expect(absent.phase).toBe("match");
    expect(matchView(absent).intro?.step).toBe("prelude");
    expect(view(absent, "g0").guests.find((g) => g.id === "g1")?.disconnected).toBe(true);

    // Once resumed, the ready/presence rule takes effect.
    const resumed = must(absent, { type: "resume", guest: "g0" }, 10_000);
    expect(matchView(resumed).intro?.step).toBe("think");

    const p2 = must(resumed, { type: "pause", guest: "g0" }, 11_000);
    const ended = must(p2, { type: "endGame", guest: "g0" }, 11_400);
    expect(ended.phase).toBe("ended");
    expect(view(ended, "g0").paused).toBeNull();

    const forfeited = must(p2, { type: "leave", guest: "g1" }, 11_500);
    expect(forfeited.phase).toBe("ended");
    expect(view(forfeited, "g0").paused).toBeNull();
  });

  it("auto-resumes a paused Salon if the Host leaves and enough guests remain", () => {
    const s = intoAllPlay(salonStarted(4, 1_000, "the-masked-table"), 1_000);
    const dealtEnd = nextDeadline(s)!;
    const paused = must(s, { type: "pause", guest: "g0" }, 2_000);
    const remainingMs = dealtEnd - 2_000;

    const afterHostLeft = must(paused, { type: "leave", guest: "g0" }, 20_000);
    expect(afterHostLeft.phase).toBe("match");
    expect(view(afterHostLeft, "g1").paused).toBeNull();
    expect(nextDeadline(afterHostLeft)).toBe(20_000 + remainingMs);
  });
});

describe("Exact clock and timestamp preservation across phases", () => {
  it("preserves Prelude beats and remaining Prelude deadline", () => {
    const s = started(1_000);
    const initialDeadline = nextDeadline(s)!;
    const paused = must(s, { type: "pause", guest: "g0" }, 10_000);
    const remaining = initialDeadline - 10_000;
    const beatBefore = preludeBeatAt(matchView(s).intro!.prelude!.beats, 10_000 - matchView(s).intro!.prelude!.startedAt);

    const resumed = must(paused, { type: "resume", guest: "g0" }, 70_000);
    expect(nextDeadline(resumed)).toBe(70_000 + remaining);
    const intro = matchView(resumed).intro!;
    const beatAfter = preludeBeatAt(intro.prelude!.beats, 70_000 - intro.prelude!.startedAt);
    expect(beatAfter).toBe(beatBefore);
    expect(70_000 - intro.prelude!.startedAt).toBe(9_000);
  });

  it("preserves Think time deadline and replayPrelude startedAt", () => {
    let s = must(must(started(1_000), { type: "skipPrelude", guest: "g0" }, 1_000), { type: "skipPrelude", guest: "g1" }, 1_000);
    s = must(s, { type: "replayPrelude", guest: "g0" }, 5_000);
    const thinkEnd = nextDeadline(s)!; // 1_000 + 90_000
    const paused = must(s, { type: "pause", guest: "g0" }, 15_000);
    const resumed = must(paused, { type: "resume", guest: "g0" }, 50_000);
    expect(nextDeadline(resumed)).toBe(50_000 + (thinkEnd - 15_000));
    expect(50_000 - matchView(resumed).intro!.prelude!.startedAt).toBe(10_000);
  });

  it("preserves Break deadline and ready counter", () => {
    let s = playMatch(intoPlay(started(1_000), 1_000), "g0", 2_000);
    s = must(s, { type: "ready", guest: "g0" }, 5_000);
    const paused = must(s, { type: "pause", guest: "g0" }, 12_000); // 20s left of 30s break
    const resumed = must(paused, { type: "resume", guest: "g0" }, 42_000);
    expect(nextDeadline(resumed)).toBe(62_000);
    expect(view(resumed, "g0")).toMatchObject({ phase: "break", ready: 1, readied: true });
  });

  it("preserves The Cipher secret and turn deadlines", () => {
    const s = intoPlay(started(1_000, "the-cipher"), 1_000);
    const secretEnd = nextDeadline(s)!;
    const p1 = must(s, { type: "pause", guest: "g0" }, 21_000);
    const r1 = must(p1, { type: "resume", guest: "g0" }, 100_000);
    expect(nextDeadline(r1)).toBe(100_000 + (secretEnd - 21_000));

    let turning = must(r1, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 101_000);
    turning = must(turning, { type: "submitSecret", guest: "g1", tiles: [..."2×3^2=9×2"] }, 101_000);
    const turnEnd = nextDeadline(turning)!;
    const p2 = must(turning, { type: "pause", guest: "g0" }, 111_000);
    const r2 = must(p2, { type: "resume", guest: "g0" }, 200_000);
    expect(nextDeadline(r2)).toBe(200_000 + (turnEnd - 111_000));
  });

  it("preserves The Weave choose, turns, and unravel deadlines", () => {
    const s = intoPlay(started(1_000, "the-weave"), 1_000);
    const chooseEnd = nextDeadline(s)!;
    const p1 = must(s, { type: "pause", guest: "g0" }, 6_000);
    const r1 = must(p1, { type: "resume", guest: "g0" }, 26_000);
    expect(nextDeadline(r1)).toBe(26_000 + (chooseEnd - 6_000));

    const chooser = (matchView(r1).view as WeaveView).chooser!;
    let turns = must(r1, { type: "chooseFirst", guest: chooser, first: "me" }, 27_000);
    const turnEnd = nextDeadline(turns)!;
    const p2 = must(turns, { type: "pause", guest: "g0" }, 37_000);
    const r2 = must(p2, { type: "resume", guest: "g0" }, 87_000);
    expect(nextDeadline(r2)).toBe(87_000 + (turnEnd - 37_000));

    const wv = matchView(r2).view as WeaveView;
    const free = [...wv.board.rows.join("")].flatMap((ch, i) => (ch === "." ? [i] : []));
    const other = chooser === "g0" ? "g1" : "g0";
    turns = must(r2, { type: "placeThreads", guest: chooser, threads: [{ cell: free[0]!, colour: "A" }] }, 88_000);
    const unravel = must(turns, { type: "callKnot", guest: other }, 89_000);
    const unravelEnd = nextDeadline(unravel)!;
    const p3 = must(unravel, { type: "pause", guest: "g0" }, 99_000);
    const r3 = must(p3, { type: "resume", guest: "g0" }, 199_000);
    expect(nextDeadline(r3)).toBe(199_000 + (unravelEnd - 99_000));
  });

  it("preserves The Quadrille routine and move/penalty deadlines", () => {
    const s = intoPlay(started(1_000, "the-quadrille"), 1_000);
    const routineEnd = nextDeadline(s)!;
    const p1 = must(s, { type: "pause", guest: "g0" }, 11_000);
    const r1 = must(p1, { type: "resume", guest: "g0" }, 41_000);
    expect(nextDeadline(r1)).toBe(41_000 + (routineEnd - 11_000));

    const moves = must(must(r1, { type: "ready", guest: "g0" }, 42_000), { type: "ready", guest: "g1" }, 42_000);
    const moveEnd = nextDeadline(moves)!;
    const p2 = must(moves, { type: "pause", guest: "g0" }, 52_000);
    const r2 = must(p2, { type: "resume", guest: "g0" }, 82_000);
    expect(nextDeadline(r2)).toBe(82_000 + (moveEnd - 52_000));
    expect((matchView(r2).view as QuadrilleView).deadline).toBe(82_000 + (moveEnd - 52_000));

    // Penalty move timeout preserved too.
    const pen = must(r2, { type: "tick" }, nextDeadline(r2)!);
    expect((matchView(pen).view as QuadrilleView).penalty).not.toBeNull();
    const penEnd = nextDeadline(pen)!;
    const p3 = must(pen, { type: "pause", guest: "g0" }, penEnd - 10_000);
    const r3 = must(p3, { type: "resume", guest: "g0" }, penEnd + 50_000);
    expect(nextDeadline(r3)).toBe(penEnd + 50_000 + 10_000);
  });

  it("preserves The Masked Hand dealt, betting, Grace, accusing, and showdown deadlines", () => {
    const s = intoAllPlay(salonStarted(3, 1_000, "the-masked-table"), 1_000);
    // Dealt step
    const dealtEnd = nextDeadline(s)!;
    const p0 = must(s, { type: "pause", guest: "g0" }, 2_000);
    const r0 = must(p0, { type: "resume", guest: "g0" }, 12_000);
    expect(nextDeadline(r0)).toBe(12_000 + (dealtEnd - 2_000));

    // Betting step with pre-pause absent Grace
    const betting = must(r0, { type: "tick" }, nextDeadline(r0)!);
    const mover = (matchView(betting).view as MaskedHandView).turn!.guest;
    const presentOthers = ["g0", "g1", "g2"].filter((g) => g !== mover);
    const dropped = must(betting, { type: "presence", present: presentOthers }, nextDeadline(r0)! + 1_000);
    const graceDeadline = nextDeadline(dropped)!; // 5s Grace -> +4s left if paused at +2s
    const pGrace = must(dropped, { type: "pause", guest: "g0" }, nextDeadline(r0)! + 2_000);
    // While paused, another guest disconnects and mover stays absent.
    const pauseChanged = must(pGrace, { type: "presence", present: [presentOthers[0]!] }, nextDeadline(r0)! + 3_000);
    const rGrace = must(pauseChanged, { type: "resume", guest: "g0" }, nextDeadline(r0)! + 22_000);
    expect(nextDeadline(rGrace)).toBe(nextDeadline(r0)! + 22_000 + (graceDeadline - (nextDeadline(r0)! + 2_000)));

    // Dual Masked Hand: accusing & showdown deadlines preserved
    let hand = intoPlay(started(1_000, "the-masked-hand"), 1_000);
    hand = must(hand, { type: "tick" }, nextDeadline(hand)!); // betting round 0
    for (let round = 0; round < 2; round++) {
      let mv = matchView(hand).view as MaskedHandView;
      const first = mv.turn!.guest;
      const second = first === "g0" ? "g1" : "g0";
      hand = must(hand, { type: "bet", guest: first, to: round === 0 ? 1 : 2 }, 5_000);
      hand = must(hand, { type: "call", guest: second }, 5_100);
      mv = matchView(hand).view as MaskedHandView;
      if (mv.step === "turned") {
        const turnedEnd = nextDeadline(hand)!;
        const pTurned = must(hand, { type: "pause", guest: "g0" }, 5_500);
        hand = must(pTurned, { type: "resume", guest: "g0" }, 15_500);
        expect(nextDeadline(hand)).toBe(15_500 + (turnedEnd - 5_500));
        hand = must(hand, { type: "tick" }, nextDeadline(hand)!);
      }
    }
    expect((matchView(hand).view as MaskedHandView).step).toBe("accusing");
    const accEnd = nextDeadline(hand)!;
    const pAcc = must(hand, { type: "pause", guest: "g0" }, accEnd - 4_000);
    hand = must(pAcc, { type: "resume", guest: "g0" }, accEnd + 10_000);
    expect(nextDeadline(hand)).toBe(accEnd + 14_000);

    hand = must(hand, { type: "accuse", guest: "g0", accusation: null }, accEnd + 11_000);
    hand = must(hand, { type: "accuse", guest: "g1", accusation: null }, accEnd + 11_100);
    expect((matchView(hand).view as MaskedHandView).step).toBe("showdown");
    const showEnd = nextDeadline(hand)!;
    const pShow = must(hand, { type: "pause", guest: "g0" }, showEnd - 1_500);
    hand = must(pShow, { type: "resume", guest: "g0" }, showEnd + 20_000);
    expect(nextDeadline(hand)).toBe(showEnd + 21_500);
  });

  it("starts Grace fresh upon resume if the mover disconnected while the game was paused", () => {
    const s = intoAllPlay(salonStarted(3, 1_000, "the-masked-table"), 1_000);
    const betting = must(s, { type: "tick" }, nextDeadline(s)!);
    const turnDeadlineBefore = nextDeadline(betting)!;
    const mover = (matchView(betting).view as MaskedHandView).turn!.guest;
    const others = ["g0", "g1", "g2"].filter((g) => g !== mover);

    const paused = must(betting, { type: "pause", guest: "g0" }, 5_000);
    const moverDroppedWhilePaused = must(paused, { type: "presence", present: others }, 25_000);
    const resumed = must(moverDroppedWhilePaused, { type: "resume", guest: "g0" }, 50_000);
    // Grace is 5s from resume (50_000 + 5_000 = 55_000), NOT expired from 25_000!
    expect(nextDeadline(resumed)).toBe(55_000);
    expect(nextDeadline(resumed)!).toBeLessThan(50_000 + (turnDeadlineBefore - 5_000));
  });
});

describe("The Vigil pause and 3-second resume countdown", () => {
  const vigilPlay = (at = 1_000) => intoPlay(started(at, "the-vigil"), at);
  const vigilView = (s: GameState, guest = "g0") => matchView(s, guest).view as VigilView;

  it("clears holds and preserves remaining countdown when paused during the opening countdown", () => {
    let s = vigilPlay(1_000);
    const burnAt = nextDeadline(s)!; // 1_000 + 5_000 = 6_000
    s = must(s, { type: "press", guest: "g0" }, 2_000);
    expect(vigilView(s, "g0").holding).toBe(true);

    const paused = must(s, { type: "pause", guest: "g0" }, 3_000); // 3s remaining
    expect(nextDeadline(paused)).toBeNull();
    expect(vigilView(paused, "g0").holding).toBe(false);

    const resumed = must(paused, { type: "resume", guest: "g0" }, 20_000);
    expect(nextDeadline(resumed)).toBe(23_000);
    expect(vigilView(resumed, "g0")).toMatchObject({ step: "countdown", burnFrom: 23_000, deadline: 23_000, candleMs: 180_000 });
    expect(burnAt - 3_000).toBe(3_000);
  });

  it("settles burned Candles on pause during a live Lot, runs a 3-second resume countdown, and sums pre-pause and post-resume hold into one bid", () => {
    let s = vigilPlay(1_000);
    const burnAt = nextDeadline(s)!; // 6_000
    s = must(s, { type: "press", guest: "g0" }, 2_000);
    s = must(s, { type: "press", guest: "g1" }, 2_000);
    s = must(s, { type: "tick" }, burnAt); // 6_000: both burning

    // Pause after 2.2s of burning (at 8_200).
    const paused = must(s, { type: "pause", guest: "g0" }, burnAt + 2_200);
    expect(nextDeadline(paused)).toBeNull();
    expect(vigilView(paused, "g0")).toMatchObject({ burning: false, holding: false, candleMs: 180_000 - 2_200, deadline: null });
    expect(vigilView(paused, "g1")).toMatchObject({ burning: false, holding: false, candleMs: 180_000 - 2_200, deadline: null });

    // Even long after, nothing burns while paused.
    const stillPaused = must(paused, { type: "presence", present: ["g0", "g1"] }, burnAt + 60_000);
    expect(vigilView(stillPaused, "g0").candleMs).toBe(180_000 - 2_200);

    // Resume at 20_000 -> 3-second resume countdown (burnFrom = 23_000).
    const resumed = must(paused, { type: "resume", guest: "g0" }, 20_000);
    expect(nextDeadline(resumed)).toBe(23_000);
    expect(vigilView(resumed, "g0")).toMatchObject({ step: "countdown", resuming: true, burning: false, holding: false, burnFrom: 23_000, deadline: 23_000, candleMs: 180_000 - 2_200 });

    // g0 presses, releases, and presses again during the 3s resume countdown; g1 never puts their finger back on.
    let c = must(resumed, { type: "press", guest: "g0" }, 20_500);
    c = must(c, { type: "release", guest: "g0" }, 21_000);
    c = must(c, { type: "press", guest: "g0" }, 21_500);
    expect(vigilView(c, "g0").holding).toBe(true);

    // At 23_000, burning resumes for g0 with burnedMs preserving the pre-pause burn, while g1 finalizes with their 2_200 ms pre-pause hold -> 2_000 ms bid.
    const burningAgain = must(c, { type: "tick" }, 23_000);
    expect(vigilView(burningAgain, "g0")).toMatchObject({ step: "burning", burning: true, candleMs: 180_000 - 2_200, burnedMs: 2_200, burnFrom: 23_000 });
    expect(vigilView(burningAgain, "g1")).toMatchObject({ step: "pause", burning: false, satOut: false, candleMs: 180_000 - 2_200, burnFrom: null, deadline: null });
    expect(vigilView(burningAgain, "g1").burnedMs).toBeUndefined();

    // g0 holds 1.4s more (total 2.2 + 1.4 = 3.6s -> 3.5s bid) and releases at 24_400.
    const closed = must(burningAgain, { type: "release", guest: "g0" }, 24_400);
    expect(vigilView(closed, "g0")).toMatchObject({ step: "pause", candleMs: 180_000 - 3_600 });
    const resultAt = nextDeadline(closed)!;
    const shown = must(closed, { type: "tick" }, resultAt);
    expect(vigilView(shown, "g0")).toMatchObject({ step: "result", favours: { g0: 1, g1: 0 }, results: [{ lot: 1, winner: "g0" }] });
  });

  it("does not allow a guest who sat out or already released to re-enter during the 3-second resume countdown", () => {
    let s = vigilPlay(1_000);
    s = must(s, { type: "press", guest: "g0" }, 2_000);
    // g1 sat out
    s = must(s, { type: "tick" }, nextDeadline(s)!);
    const paused = must(s, { type: "pause", guest: "g0" }, 7_000);
    const resumed = must(paused, { type: "resume", guest: "g0" }, 15_000);
    expect(vigilView(resumed, "g1")).toMatchObject({ step: "pause", satOut: true, deadline: null });
    expect(apply(resumed, { type: "press", guest: "g1" }, 15_500)).toEqual({ ok: false, reason: "no such step is running" });
  });

  it("preserves closing pause and result deadlines in The Vigil", () => {
    let s = vigilPlay(1_000);
    s = must(s, { type: "press", guest: "g0" }, 2_000);
    s = must(s, { type: "tick" }, nextDeadline(s)!);
    s = must(s, { type: "release", guest: "g0" }, 7_000);
    const pauseEnd = nextDeadline(s)!;
    if (pauseEnd > 7_010) {
      const pauseAt = 7_000 + Math.floor((pauseEnd - 7_000) / 2);
      const p1 = must(s, { type: "pause", guest: "g0" }, pauseAt);
      s = must(p1, { type: "resume", guest: "g0" }, pauseAt + 10_000);
      expect(nextDeadline(s)).toBe(pauseAt + 10_000 + (pauseEnd - pauseAt));
    }
    const res = must(s, { type: "tick" }, nextDeadline(s)!);
    expect(vigilView(res, "g0").step).toBe("result");
    const resEnd = nextDeadline(res)!;
    const p2 = must(res, { type: "pause", guest: "g0" }, resEnd - 1_000);
    const r2 = must(p2, { type: "resume", guest: "g0" }, resEnd + 10_000);
    expect(nextDeadline(r2)).toBe(resEnd + 11_000);
  });

  it("clears the resume countdown if paused mid-countdown and restarts a full 3-second countdown on next resume", () => {
    let s = vigilPlay(1_000);
    s = must(s, { type: "press", guest: "g0" }, 2_000);
    s = must(s, { type: "tick" }, nextDeadline(s)!); // burning at 6_000
    const p1 = must(s, { type: "pause", guest: "g0" }, 8_000);
    const r1 = must(p1, { type: "resume", guest: "g0" }, 20_000);
    expect(vigilView(r1, "g0")).toMatchObject({ step: "countdown", resuming: true, deadline: 23_000 });

    const p2 = must(r1, { type: "pause", guest: "g0" }, 21_500);
    expect(nextDeadline(p2)).toBeNull();
    expect(vigilView(p2, "g0")).toMatchObject({ step: "burning", burning: false, holding: false, burnFrom: null, deadline: null, candleMs: 178_000, burnedMs: 2_000 });
    expect(vigilView(p2, "g0").resuming).toBeUndefined();

    const r2 = must(p2, { type: "resume", guest: "g0" }, 30_000);
    expect(nextDeadline(r2)).toBe(33_000);
    expect(vigilView(r2, "g0")).toMatchObject({ step: "countdown", resuming: true, burnFrom: 33_000, deadline: 33_000, candleMs: 178_000, burnedMs: 2_000 });
  });
});

describe("Leak safety while paused and resuming", () => {
  it("never leaks whether a rival already released before pause via burnFrom or any other field", () => {
    let f = foyerWith(2);
    f = must(f, { type: "setAllowedMatches", guest: "g0", matches: ["the-vigil"] }, 0);
    f = must(f, { type: "join", guest: "watcher", name: "Watcher", role: "watch" }, 1);
    const startMatch = intoPlay(must(f, { type: "start", guest: "g0" }, 1_000), 1_000);

    const play = (rivalReleasesBeforePause: boolean) => {
      let s = must(startMatch, { type: "press", guest: "g0" }, 2_000);
      s = must(s, { type: "press", guest: "g1" }, 2_000);
      s = must(s, { type: "tick" }, nextDeadline(s)!); // burning at 6_000
      s = must(s, { type: "release", guest: "g0" }, 7_000);
      if (rivalReleasesBeforePause) s = must(s, { type: "release", guest: "g1" }, 8_000);
      const paused = must(s, { type: "pause", guest: "g0" }, 8_500);
      const resumed = must(paused, { type: "resume", guest: "g0" }, 20_000);
      return { paused, resumed };
    };

    const withRivalHolding = play(false);
    const withRivalReleased = play(true);
    expect(view(withRivalHolding.paused, "g0")).toEqual(view(withRivalReleased.paused, "g0"));
    expect(view(withRivalHolding.resumed, "g0")).toEqual(view(withRivalReleased.resumed, "g0"));
    expect(view(withRivalHolding.paused, "watcher")).toEqual(view(withRivalReleased.paused, "watcher"));
    expect(view(withRivalHolding.resumed, "watcher")).toEqual(view(withRivalReleased.resumed, "watcher"));
    expect((matchView(withRivalHolding.resumed, "g0").view as VigilView).burnFrom).toBeNull();
  });
  it("never leaks rival Vigil holds, releases, or Candle budgets while paused or during the 3-second resume countdown", () => {
    const withOnlooker = () => {
      let f = foyerWith(2);
      f = must(f, { type: "setAllowedMatches", guest: "g0", matches: ["the-vigil"] }, 0);
      f = must(f, { type: "join", guest: "watcher", name: "Watcher", role: "watch" }, 1);
      return intoPlay(must(f, { type: "start", guest: "g0" }, 1_000), 1_000);
    };

    const runScenario = (rivalEnters: boolean, rivalReleasesBeforePause: boolean, releaseAtOffset: number) => {
      let s = withOnlooker();
      s = must(s, { type: "press", guest: "g0" }, 2_000);
      if (rivalEnters) s = must(s, { type: "press", guest: "g1" }, 2_000);
      s = must(s, { type: "tick" }, nextDeadline(s)!); // burning at 6_000
      if (rivalEnters && rivalReleasesBeforePause) s = must(s, { type: "release", guest: "g1" }, 6_000 + releaseAtOffset);
      const paused = must(s, { type: "pause", guest: "g0" }, 8_500);
      const resumed = must(paused, { type: "resume", guest: "g0" }, 20_000);
      return { paused, resumed };
    };

    fc.assert(
      fc.property(
        fc.boolean(),
        fc.boolean(),
        fc.integer({ min: 0, max: 3_500 }),
        fc.boolean(),
        fc.boolean(),
        fc.integer({ min: 0, max: 3_500 }),
        (e1, r1, o1, e2, r2, o2) => {
          const a = runScenario(e1, r1, o1);
          const b = runScenario(e2, r2, o2);
          // g0 is still burning, so g0 sees nothing of what g1 did while paused or resuming.
          expect(view(a.paused, "g0")).toEqual(view(b.paused, "g0"));
          expect(view(a.resumed, "g0")).toEqual(view(b.resumed, "g0"));
          // Watcher sees nothing of either guest while paused or resuming.
          expect(view(a.paused, "watcher")).toEqual(view(b.paused, "watcher"));
          expect(view(a.resumed, "watcher")).toEqual(view(b.resumed, "watcher"));
        },
      ),
      { numRuns: 30 },
    );
  });

  it("never leaks hidden Cipher, Quadrille, or Masked Hand data while paused", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("18+63=9^2", "2×3^2=9×2"),
        fc.constantFrom("123456789", "987654321"),
        (rivalSecret, rivalGuess) => {
          let f = must(foyerWith(2), { type: "join", guest: "watcher", name: "Watcher", role: "watch" }, 0);
          f = must(f, { type: "setAllowedMatches", guest: "g0", matches: ["the-cipher"] }, 0);
          let s = intoPlay(must(f, { type: "start", guest: "g0" }, 1_000), 1_000);
          s = must(s, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 1_100);
          s = must(s, { type: "submitSecret", guest: "g1", tiles: [...rivalSecret] }, 1_100);
          s = must(s, { type: "submitGuess", guest: "g1", tiles: [...rivalGuess] }, 1_200);
          const paused = must(s, { type: "pause", guest: "g0" }, 1_500);
          // Compare against baseline where g1 submitted a fixed secret & guess:
          let base = intoPlay(must(f, { type: "start", guest: "g0" }, 1_000), 1_000);
          base = must(base, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 1_100);
          base = must(base, { type: "submitSecret", guest: "g1", tiles: [..."10+7=17+0"] }, 1_100);
          base = must(base, { type: "submitGuess", guest: "g1", tiles: [..."000000000"] }, 1_200);
          const basePaused = must(base, { type: "pause", guest: "g0" }, 1_500);

          expect(view(paused, "g0")).toEqual(view(basePaused, "g0"));
          expect(view(paused, "watcher")).toEqual(view(basePaused, "watcher"));
        },
      ),
      { numRuns: 10 },
    );

    // Quadrille: rival draft/hidden Routine never leaks while paused
    let fq = must(foyerWith(2), { type: "join", guest: "watcher", name: "Watcher", role: "watch" }, 0);
    fq = must(fq, { type: "setAllowedMatches", guest: "g0", matches: ["the-quadrille"] }, 0);
    const qBase = intoPlay(must(fq, { type: "start", guest: "g0" }, 1_000), 1_000);
    const q1 = must(qBase, { type: "submitRoutine", guest: "g1", order: ["glide", "turn", "leap", "sweep", "gallop"] }, 1_100);
    const q2 = must(qBase, { type: "submitRoutine", guest: "g1", order: ["gallop", "sweep", "leap", "turn", "glide"] }, 1_100);
    const qp1 = must(q1, { type: "pause", guest: "g0" }, 1_200);
    const qp2 = must(q2, { type: "pause", guest: "g0" }, 1_200);
    expect(view(qp1, "g0")).toEqual(view(qp2, "g0"));
    expect(view(qp1, "watcher")).toEqual(view(qp2, "watcher"));

    // Masked Hand: rival hidden cards never leak while paused
    let fm = must(foyerWith(2), { type: "join", guest: "watcher", name: "Watcher", role: "watch" }, 0);
    fm = must(fm, { type: "setAllowedMatches", guest: "g0", matches: ["the-masked-hand"] }, 0);
    const mStart = intoPlay(must(fm, { type: "start", guest: "g0" }, 1_000), 1_000);
    const mPaused = must(mStart, { type: "pause", guest: "g0" }, 1_100);
    const mAlt = structuredClone(mPaused);
    (mAlt.match!.state as { hidden: Record<string, number[]> }).hidden.g1 = [9, 9];
    expect(view(mPaused, "g0")).toEqual(view(mAlt, "g0"));
    expect(view(mPaused, "watcher")).toEqual(view(mAlt, "watcher"));
  });
});
