import { describe, expect, it } from "vitest";
import { apply, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import type { Action, GameState, GuestView } from "../../src/shared/types";
import { expectNoLeak } from "./leak-harness";
import { foyerWith, intoPlay, must, playMatch } from "./sim";
import { THE_CIPHER } from "../../src/content/library";

const started = () => intoPlay(must(foyerWith(2), { type: "start", guest: "g0" }, 1_000), 1_000);
const breakEnd = (s: GameState) => nextDeadline(s)!;
const view = <P extends GuestView["phase"]>(s: GameState, guest: string) => viewFor(s, guest) as Extract<GuestView, { phase: P }>;
/** Waits out the break, starting the next match. */
const nextMatch = (s: GameState) => must(s, { type: "tick" }, breakEnd(s));

describe("A series", () => {
  it("is won by the first guest to win two matches, with a break after the first", () => {
    let s = playMatch(started(), "g0", 2_000);
    expect(s.phase).toBe("break");
    s = playMatch(nextMatch(s), "g0", 40_000);
    expect(s.phase).toBe("ended");
    expect(view<"ended">(s, "g1").series).toMatchObject({ winner: "g0", wins: { g0: 2, g1: 0 }, forfeitedBy: null });
  });

  it("goes to a third match when each guest wins one, and the third decides it", () => {
    let s = playMatch(started(), "g0", 2_000);
    s = playMatch(nextMatch(s), "g1", 40_000);
    expect(s.phase).toBe("break");
    expect(view<"break">(s, "g0").series).toMatchObject({ wins: { g0: 1, g1: 1 } });
    s = playMatch(nextMatch(s), "g1", 80_000);
    expect(s.phase).toBe("ended");
    const v = view<"ended">(s, "g0");
    expect(v.series).toMatchObject({ winner: "g1" });
    expect(v.series!.results.map((r) => r.winner)).toEqual(["g0", "g1", "g1"]);
  });

  it("doesn't count a tied match, and replays it", () => {
    let s = playMatch(started(), "tie", 2_000);
    expect(s.phase).toBe("match");
    expect(view<"match">(s, "g0").series).toMatchObject({ wins: { g0: 0, g1: 0 }, results: [] });
    s = playMatch(s, "g1", 3_000);
    expect(s.phase).toBe("break");
    expect(view<"break">(s, "g0").series!.wins).toEqual({ g0: 0, g1: 1 });
  });

  it("shows a tied match's unmasking as a tie while the replay's think time runs", () => {
    const s = playMatch(must(started(), { type: "join", guest: "w0", name: "Wes", role: "watch" }, 1_500), "tie", 2_000);
    expect(s.match!.intro).toMatchObject({ step: "think", later: true });
    for (const g of ["g0", "g1", "w0"]) {
      const tied = view<"match">(s, g).match.tied;
      expect(tied).toMatchObject({ matchId: THE_CIPHER.id, result: { tie: true }, ranking: [["g0", "g1"]] });
      // Both secrets are unmasked: the tied match is over.
      expect(tied!.view).toMatchObject({ type: "cipher", step: "done" });
      expect((tied!.view as { opponentSecret: string[] | null }).opponentSecret).toHaveLength(THE_CIPHER.secretLength);
    }
  });

  it("drops the tied match's unmasking once the replay begins", () => {
    let s = playMatch(started(), "tie", 2_000);
    s = must(s, { type: "tick" }, nextDeadline(s)!);
    expect(s.match!.intro).toBeNull();
    expect(view<"match">(s, "g0").match.tied).toBeNull();
  });

  it("shows no tied match before a first play", () => {
    expect(view<"match">(started(), "g0").match.tied).toBeNull();
  });

  it("has a 30 s break that shows the score and the next match", () => {
    const s = playMatch(started(), "g0", 2_000);
    expect(breakEnd(s)).toBe(32_000);
    const v = view<"break">(s, "g1");
    expect(v.series!.wins).toEqual({ g0: 1, g1: 0 });
    expect(v.next.name).toBe("The Weave");
    expect(v.deadline).toBe(32_000);
    expect(must(s, { type: "tick" }, 31_999).phase).toBe("break");
    expect(must(s, { type: "tick" }, 32_000).phase).toBe("match");
  });

  it("keeps the finished match through the break, with its unmasking in both views", () => {
    const s = playMatch(started(), "g0", 2_000);
    expect(s.match).not.toBeNull();
    for (const g of ["g0", "g1"]) {
      const v = view<"break">(s, g);
      expect(v.match).toMatchObject({ name: s.match!.def.name, result: { winner: "g0" } });
      const cipher = v.match.view as { secret: string[] | null; opponentSecret: string[] | null };
      expect(cipher.secret).not.toBeNull();
      expect(cipher.opponentSecret).not.toBeNull();
    }
  });

  it("counts Ready in the break and ends it once both guests have tapped", () => {
    let s = playMatch(started(), "g0", 2_000);
    s = must(s, { type: "ready", guest: "g0" }, 3_000);
    expect(s.phase).toBe("break");
    expect(view<"break">(s, "g0")).toMatchObject({ ready: 1, readied: true });
    expect(view<"break">(s, "g1")).toMatchObject({ ready: 1, readied: false });
    expect(apply(s, { type: "ready", guest: "g0" }, 3_500)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "ready", guest: "g1" }, 4_000);
    expect(s.phase).toBe("match");
    expect(s.series!.next).toBeNull();
  });

  it("makes a guest who doesn't tap Ready wait for the deadline", () => {
    const s = must(playMatch(started(), "g0", 2_000), { type: "ready", guest: "g0" }, 3_000);
    expect(must(s, { type: "tick" }, 31_999).phase).toBe("break");
    expect(must(s, { type: "tick" }, 32_000).phase).toBe("match");
  });

  it("never lets an absent guest hold the break up", () => {
    let s = playMatch(started(), "g0", 2_000);
    s = must(s, { type: "presence", present: ["g0"] }, 2_500);
    s = must(s, { type: "ready", guest: "g0" }, 3_000);
    expect(s.phase).toBe("match");
    let t = playMatch(started(), "g0", 2_000);
    t = must(t, { type: "ready", guest: "g0" }, 3_000);
    t = must(t, { type: "presence", present: ["g0"] }, 3_500);
    expect(t.phase).toBe("match");
  });

  it("opens the end screen on the last match's unmasking", () => {
    let s = playMatch(started(), "g0", 2_000);
    s = playMatch(nextMatch(s), "g0", 40_000);
    const v = view<"ended">(s, "g1");
    expect(v.match).toMatchObject({ result: { winner: "g0" } });
  });

  it("copies the next match's definition into the state when it is drawn", () => {
    const s = playMatch(started(), "g0", 2_000);
    expect(s.series!.next).not.toBeNull();
    expect(nextMatch(s).match!.def).toEqual(s.series!.next);
  });

  it("takes no guest action during a break except leaving", () => {
    const s = playMatch(started(), "g0", 2_000);
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: [] }, 3_000).ok).toBe(false);
    expect(apply(s, { type: "rematch", guest: "g0" }, 3_000)).toEqual({ ok: false, reason: "the game hasn't ended" });
  });
});

describe("Leaving", () => {
  it("forfeits the series to the opponent at once, mid-match", () => {
    const s = must(started(), { type: "leave", guest: "g1" }, 5_000);
    expect(s.phase).toBe("ended");
    expect(view<"ended">(s, "g0").series).toMatchObject({ winner: "g0", forfeitedBy: "g1" });
  });

  it("forfeits the series during a break", () => {
    const s = must(playMatch(started(), "g0", 2_000), { type: "leave", guest: "g0" }, 3_000);
    expect(view<"ended">(s, "g1").series).toMatchObject({ winner: "g1", forfeitedBy: "g0" });
  });

  it("is refused for the Host in the Foyer, and for anyone after the end", () => {
    expect(apply(foyerWith(2), { type: "leave", guest: "g0" }, 0)).toEqual({ ok: false, reason: "the Host cancels the game in the Foyer" });
    const ended = must(started(), { type: "leave", guest: "g0" }, 0);
    expect(apply(ended, { type: "leave", guest: "g1" }, 0)).toEqual({ ok: false, reason: "the game has ended" });
  });

  it("is never done by an absent guest", () => {
    const s = must(started(), { type: "presence", present: ["g0"] }, 2_000);
    expect(must(s, { type: "tick" }, 3_000).phase).toBe("match");
  });
});

describe("Rematch", () => {
  const finished = () => playMatch(nextMatch(playMatch(started(), "g0", 2_000)), "g0", 40_000);

  it("starts a new series only once both guests have tapped it", () => {
    let s = must(finished(), { type: "rematch", guest: "g0" }, 50_000);
    expect(s.phase).toBe("ended");
    expect(view<"ended">(s, "g0").series).toMatchObject({ rematchReady: 1, rematched: true });
    expect(view<"ended">(s, "g1").series).toMatchObject({ rematchReady: 1, rematched: false });
    expect(apply(s, { type: "rematch", guest: "g0" }, 50_001)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "rematch", guest: "g1" }, 51_000);
    expect(s.phase).toBe("match");
    expect(s.guests.map((g) => g.id)).toEqual(["g0", "g1"]);
    expect(view<"match">(s, "g0").series).toMatchObject({ wins: { g0: 0, g1: 0 }, results: [], winner: null });
    expect(nextDeadline(s)).toBe(51_000 + THE_CIPHER.explainer.durationSeconds * 1000);
  });

  it("is refused before the series has ended", () => {
    expect(apply(started(), { type: "rematch", guest: "g0" }, 0)).toEqual({ ok: false, reason: "the game hasn't ended" });
  });

  it("is available after a forfeit", () => {
    let s = must(started(), { type: "leave", guest: "g1" }, 5_000);
    s = must(must(s, { type: "rematch", guest: "g0" }, 6_000), { type: "rematch", guest: "g1" }, 7_000);
    expect(s.phase).toBe("match");
  });
});

describe("The Host ending the game early", () => {
  it("shows the end screen with no series winner during the explainer video or break", () => {
    const inIntro = must(foyerWith(2), { type: "start", guest: "g0" }, 1_000);
    expect(inIntro.match?.intro?.step).toBe("video");
    const endedIntro = must(inIntro, { type: "endGame", guest: "g0" }, 1_500);
    expect(endedIntro.phase).toBe("ended");
    expect(view<"ended">(endedIntro, "g1")).toMatchObject({ cancelled: false, match: null, series: { winner: null, forfeitedBy: null } });

    const inBreak = playMatch(started(), "g0", 2_000);
    expect(inBreak.phase).toBe("break");
    const endedBreak = must(inBreak, { type: "endGame", guest: "g0" }, 3_000);
    expect(endedBreak.phase).toBe("ended");
    expect(view<"ended">(endedBreak, "g1")).toMatchObject({ cancelled: false, match: null, series: { winner: null, forfeitedBy: null } });
  });

  it("refuses endGame from a non-Host", () => {
    expect(apply(started(), { type: "endGame", guest: "g1" }, 0)).toEqual({ ok: false, reason: "only the Host can do that" });
  });
});

/** A seed whose series opens on The Cipher, then draws The Weave, whose first round the clock gives to g0. */
const REPLAY_SEED = 13;

describe("Replaying a series", () => {
  it("from its seed and logged actions gives the same end state", () => {
    const SEED = REPLAY_SEED;
    const A = [..."18+63=9^2"];
    const B = [..."2×3^2=9×2"];
    const wrong = [..."123456789"];
    // The log the server keeps: every action with the time it was applied.
    const log: { action: Action; at: number }[] = [
      { action: { type: "join", guest: "g0", name: "A" }, at: 0 },
      { action: { type: "join", guest: "g1", name: "B" }, at: 1 },
      { action: { type: "start", guest: "g0" }, at: 1_000 },
      { action: { type: "skipIntro", guest: "g0" }, at: 1_000 },
      ...(["g0", "g1"] as const).map((guest) => ({ action: { type: "ready", guest } as Action, at: 1_000 })),
      // Match one: a tie, replayed with new secrets (never submitted, so drawn at the deadline).
      { action: { type: "tick" }, at: 1_000 + 300_000 },
    ];
    const first = log.reduce((st, e) => must(st, e.action, e.at), newGame(SEED));
    const secrets = first.match!.state as { secrets: Record<string, string[]> };
    log.push(
      { action: { type: "submitGuess", guest: "g0", tiles: secrets.secrets.g1! }, at: 302_000 },
      { action: { type: "submitGuess", guest: "g1", tiles: secrets.secrets.g0! }, at: 302_001 },
      // The replay: g0 wins, after the shorter think time.
      { action: { type: "ready", guest: "g0" }, at: 302_500 },
      { action: { type: "ready", guest: "g1" }, at: 302_501 },
      { action: { type: "submitSecret", guest: "g0", tiles: A }, at: 303_000 },
      { action: { type: "submitSecret", guest: "g1", tiles: B }, at: 303_001 },
      { action: { type: "submitGuess", guest: "g0", tiles: B }, at: 304_000 },
      { action: { type: "submitGuess", guest: "g1", tiles: wrong }, at: 304_001 },
      { action: { type: "tick" }, at: 334_001 },
      // Match two is The Weave. Nobody acts, so the clock decides every round: the chooser goes first and loses on time, twice.
      { action: { type: "skipIntro", guest: "g0" }, at: 335_000 },
      ...(["g0", "g1"] as const).map((guest) => ({ action: { type: "ready", guest } as Action, at: 335_000 })),
      ...[60, 240, 300, 480].map((seconds) => ({ action: { type: "tick" } as Action, at: 335_000 + seconds * 1000 })),
      { action: { type: "rematch", guest: "g0" }, at: 900_000 },
      { action: { type: "rematch", guest: "g1" }, at: 901_000 },
    );
    const play = () => log.reduce((st, e) => must(st, e.action, e.at), newGame(SEED));
    const end = play();
    expect(end.phase).toBe("match");
    expect(end.series!.results).toEqual([]);
    expect(play()).toEqual(end);
    // Up to the rematch, the series itself is over with g0 the winner.
    const over = log.slice(0, -2).reduce((st, e) => must(st, e.action, e.at), newGame(SEED));
    expect(over.series).toMatchObject({ winner: "g0", wins: { g0: 2, g1: 0 } });
    expect(log.slice(0, -2).reduce((st, e) => must(st, e.action, e.at), newGame(SEED))).toEqual(over);
  });
});

describe("The series leaks nothing", () => {
  it("shows no guest's hidden data in the score or the break", () => {
    expectNoLeak();
  });
});
