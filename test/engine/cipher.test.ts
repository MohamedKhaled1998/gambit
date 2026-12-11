import { describe, expect, it } from "vitest";
import { THE_CIPHER } from "../../src/content/library";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { CipherState } from "../../src/engine/cipher/cipher";
import { checkSecret } from "../../src/engine/cipher/secret";
import { apply, nextDeadline, viewFor } from "../../src/engine/game";
import type { CipherDef, CipherView, GameState, GuestView } from "../../src/shared/types";
import { expectNoLeak } from "./leak-harness";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const startedAt = 1_000;
const started = () => intoPlay(must(foyerWith(2), { type: "start", guest: "g0" }, startedAt), startedAt);
const secretSeconds = THE_CIPHER.secretSeconds * 1000;
const cipherView = (s: GameState, guest: string): CipherView => {
  const v = viewFor(s, guest) as Extract<GuestView, { phase: "match" }>;
  return v.match.view as CipherView;
};
const A = [..."18+63=9^2"];
const B = [..."2×3^2=9×2"];

describe("The Cipher's secret phase", () => {
  it("is 5 minutes, with a 9-tile secret and the sixteen tiles on offer", () => {
    const s = started();
    expect(s.phase).toBe("match");
    expect(nextDeadline(s)).toBe(startedAt + 5 * 60_000);
    expect(cipherView(s, "g0")).toMatchObject({ step: "secret", submitted: false, ready: 0, secret: null, secretLength: 9 });
    expect(cipherView(s, "g0").tiles).toHaveLength(16);
  });

  it("shows a '1 of 2 ready' counter after one guest submits, and keeps their own secret for them", () => {
    const s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(cipherView(s, "g0")).toMatchObject({ submitted: true, ready: 1, secret: A });
    expect(cipherView(s, "g1")).toMatchObject({ submitted: false, ready: 1, secret: null });
  });

  it("ends early once both guests have submitted", () => {
    let s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(s.phase).toBe("match");
    s = must(s, { type: "submitSecret", guest: "g1", tiles: B }, 3_000);
    expect(s.phase).toBe("match");
    expect(cipherView(s, "g0").step).toBe("turns");
  });

  it("ends at 5 minutes otherwise, drawing a valid secret for a guest who didn't submit", () => {
    const s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(must(s, { type: "tick" }, startedAt + secretSeconds - 1).phase).toBe("match");
    expect(cipherView(must(s, { type: "tick" }, startedAt + secretSeconds), "g0").step).toBe("turns");

    // The match itself: the guest who submitted keeps their secret, the other is given a valid one.
    const type = MATCH_TYPES.cipher as unknown as MatchType<CipherDef, CipherState>;
    const run = type.start(THE_CIPHER, ["g0", "g1"], 7, 0).state;
    const submitted = type.apply(run, { type: "submitSecret", tiles: A } as never, "g0", 1);
    if (!submitted.ok) throw new Error("rejected");
    const over = type.tick(submitted.state, secretSeconds);
    const mine = type.viewFor(over, "g0") as CipherView;
    const theirs = type.viewFor(over, "g1") as CipherView;
    expect(mine.secret).toEqual(A);
    expect(checkSecret(theirs.secret!)).toEqual({ ok: true });
    expect(type.tick(submitted.state, secretSeconds)).toEqual(over);
  });

  it("rejects a second submit", () => {
    const s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: B }, 3_000)).toEqual({ ok: false, reason: "you have already submitted" });
    expect(cipherView(s, "g0").secret).toEqual(A);
  });

  it("rejects an invalid secret, and a submit after the deadline", () => {
    const s = started();
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: [..."08+73=9^2"] }, 2_000)).toEqual({ ok: false, reason: "that secret isn't valid" });
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: "nope" as unknown as string[] }, 2_000)).toEqual({ ok: false, reason: "that secret isn't valid" });
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: A }, startedAt + secretSeconds)).toEqual({ ok: false, reason: "time is up" });
  });

  it("rejects a submit outside a match and from a stranger", () => {
    expect(apply(foyerWith(2), { type: "submitSecret", guest: "g0", tiles: A }, 0)).toEqual({ ok: false, reason: "the game hasn't started" });
    expect(apply(started(), { type: "submitSecret", guest: "zz", tiles: A }, 0)).toEqual({ ok: false, reason: "no such guest" });
  });

  it("never puts the opponent's secret in a guest's view", () => {
    const s = must(started(), { type: "submitSecret", guest: "g1", tiles: B }, 2_000);
    expect(JSON.stringify(viewFor(s, "g0"))).not.toContain(B.join(""));
    expect(JSON.stringify(viewFor(s, "g0"))).not.toContain(JSON.stringify(B));
  });

  it("leaks nothing of the opponent's secret", () => {
    expectNoLeak();
  });
});

const turnSeconds = THE_CIPHER.turnSeconds * 1000;
/** Both secrets submitted at time 2000; the first turn runs to 2000 + 5 minutes. */
const inTurns = () => must(must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 1_500), { type: "submitSecret", guest: "g1", tiles: B }, 2_000);
const turnEnd = 2_000 + turnSeconds;
const guess = (s: GameState, guest: string, tiles: string[], now = 3_000) => must(s, { type: "submitGuess", guest, tiles }, now);
const WRONG = [..."123456789"];

describe("The Cipher's turns", () => {
  it("runs a turn of 5 minutes from the end of the secret phase", () => {
    expect(nextDeadline(inTurns())).toBe(turnEnd);
  });

  it("accepts any 9 tiles as a guess, valid or not, and nothing else", () => {
    const s = inTurns();
    expect(apply(s, { type: "submitGuess", guest: "g0", tiles: WRONG }, 3_000).ok).toBe(true);
    expect(apply(s, { type: "submitGuess", guest: "g0", tiles: [..."12345678"] }, 3_000)).toEqual({ ok: false, reason: "that guess isn't 9 tiles" });
    expect(apply(s, { type: "submitGuess", guest: "g0", tiles: [..."12345678z"] }, 3_000)).toEqual({ ok: false, reason: "that guess isn't 9 tiles" });
    expect(apply(s, { type: "submitGuess", guest: "g0", tiles: WRONG }, turnEnd)).toEqual({ ok: false, reason: "time is up" });
    expect(apply(started(), { type: "submitGuess", guest: "g0", tiles: WRONG }, 3_000)).toEqual({ ok: false, reason: "no such step is running" });
  });

  it("makes a guess final", () => {
    const s = guess(inTurns(), "g0", WRONG);
    expect(apply(s, { type: "submitGuess", guest: "g0", tiles: A }, 4_000)).toEqual({ ok: false, reason: "you have already submitted" });
  });

  it("shows '1 of 2 ready' and only whether the opponent has guessed, never the guess", () => {
    const s = guess(inTurns(), "g0", WRONG);
    expect(cipherView(s, "g0")).toMatchObject({ guess: WRONG, opponentGuessed: false, ready: 1 });
    expect(cipherView(s, "g1")).toMatchObject({ guess: null, opponentGuessed: true, ready: 1, turns: [] });
    expect(JSON.stringify(viewFor(s, "g1"))).not.toContain(WRONG.join(""));
    expect(JSON.stringify(viewFor(s, "g1"))).not.toContain(JSON.stringify(WRONG));
  });

  it("ends a turn early once both have guessed, revealing both guesses with clues", () => {
    let s = guess(inTurns(), "g0", WRONG);
    s = guess(s, "g1", [..."18+63=9^1"], 4_000);
    expect(nextDeadline(s)).toBe(4_000 + turnSeconds);
    const v = cipherView(s, "g0");
    expect(v.turns).toHaveLength(1);
    expect(v.turns[0]!.mine.tiles).toEqual(WRONG);
    // g0's guess against g1's secret 2×3^2=9×2
    expect(v.turns[0]!.mine.clues).toEqual(["red", "yellow", "green", "red", "red", "red", "red", "red", "yellow"]);
    expect(v.turns[0]!.theirs.tiles).toEqual([..."18+63=9^1"]);
    expect(v.turns[0]!.theirs.clues.slice(0, 8)).toEqual(Array(8).fill("green"));
    expect(v.turns[0]!.theirs.clues[8]).toBe("red");
    expect(cipherView(s, "g1").turns[0]!.mine.tiles).toEqual([..."18+63=9^1"]);
    expect(v).toMatchObject({ guess: null, opponentGuessed: false, ready: 0, opponentSecret: null });
  });

  it("gives a guest who doesn't guess an empty row at 5 minutes", () => {
    let s = guess(inTurns(), "g0", WRONG);
    expect(must(s, { type: "tick" }, turnEnd - 1)).toEqual(s);
    s = must(s, { type: "tick" }, turnEnd);
    expect(cipherView(s, "g1").turns[0]!.theirs.tiles).toEqual(WRONG);
    expect(cipherView(s, "g0").turns[0]!.theirs).toEqual({ tiles: [], clues: [] });
    s = must(s, { type: "tick" }, turnEnd + turnSeconds);
    expect(cipherView(s, "g0").turns).toHaveLength(2);
    expect(cipherView(s, "g0").turns[1]).toEqual({ mine: { tiles: [], clues: [] }, theirs: { tiles: [], clues: [] } });
  });

  it("has no turn limit", () => {
    let s = inTurns();
    for (let i = 0; i < 20; i++) s = must(s, { type: "tick" }, turnEnd + i * turnSeconds);
    expect(s.phase).toBe("match");
    expect(cipherView(s, "g0").turns).toHaveLength(20);
  });

  it("is won by the only guest to guess exactly, and the end screen shows the result, both secrets and every row", () => {
    // The series opens on The Weave, which g0 wins, so this Cipher match decides the series.
    const first = playMatch(intoPlay(must(foyerWith(2, 12), { type: "start", guest: "g0" }, startedAt), startedAt), "g0", 2_000);
    expect(first.series!.next!.name).toBe("The Cipher");
    let s = intoPlay(must(first, { type: "tick" }, nextDeadline(first)!), 39_000);
    s = must(s, { type: "submitSecret", guest: "g0", tiles: A }, 40_000);
    s = must(s, { type: "submitSecret", guest: "g1", tiles: B }, 40_000);
    s = guess(s, "g0", WRONG, 41_000);
    s = guess(s, "g1", [..."18+63=9^1"], 42_000);
    s = guess(s, "g0", B, 43_000);
    s = guess(s, "g1", WRONG, 44_000);
    expect(s.phase).toBe("ended");
    const v = viewFor(s, "g1") as Extract<GuestView, { phase: "ended" }>;
    expect(v.match?.result).toEqual({ winner: "g0" });
    const cv = v.match!.view as CipherView;
    expect(cv).toMatchObject({ step: "done", secret: B, opponentSecret: A });
    expect(cv.turns).toHaveLength(2);
    expect(cv.turns[1]!.theirs.clues).toEqual(Array(9).fill("green"));
  });

  it("replays the match with new secrets when both guess exactly on the same turn", () => {
    // Neither guest submits, so both secrets are drawn from the seed at the deadline.
    const secretsOf = (s: GameState) => (s.match!.state as CipherState).secrets;
    let s = must(started(), { type: "tick" }, startedAt + secretSeconds);
    const first = structuredClone(secretsOf(s));
    const at = startedAt + secretSeconds + 1_000;
    s = guess(s, "g0", first.g1!, at);
    s = guess(s, "g1", first.g0!, at);
    expect(s.phase).toBe("match");
    // The replay skips the explainer video and thinks for the later length before its secret step.
    expect(nextDeadline(s)).toBe(at + 30_000);
    s = intoPlay(s, at + 1_000);
    expect(cipherView(s, "g0")).toMatchObject({ step: "secret", secret: null, submitted: false, ready: 0, turns: [] });
    expect(nextDeadline(s)).toBe(at + 1_000 + secretSeconds);
    s = must(s, { type: "tick" }, at + 1_000 + secretSeconds);
    const again = secretsOf(s);
    expect(again.g0).not.toEqual(first.g0);
    expect(again.g1).not.toEqual(first.g1);
  });

  it("leaks no pending guess", () => {
    expectNoLeak();
  });
});
