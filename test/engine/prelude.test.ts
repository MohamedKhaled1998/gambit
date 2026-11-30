import { describe, expect, it } from "vitest";
import { apply, nextDeadline, viewFor } from "../../src/engine/game";
import { THE_CIPHER } from "../../src/content/library";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, must } from "./sim";

const T0 = 1_000;
const started = () => must(foyerWith(2), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const preludeMs = THE_CIPHER.prelude.reduce((n, b) => n + b.seconds, 0) * 1000;

describe("The Prelude and think time", () => {
  it("opens a series' first Cipher match with the Prelude, about 90 s, and no play yet", () => {
    const s = started();
    expect(match(s).intro).toMatchObject({ step: "prelude", acted: false, ready: 0, deadline: T0 + preludeMs });
    expect(match(s).view).toBeNull();
    expect(preludeMs).toBeGreaterThanOrEqual(80_000);
    expect(preludeMs).toBeLessThanOrEqual(100_000);
    expect(match(s).intro!.prelude).toMatchObject({ startedAt: T0 });
  });

  it("supplies the worked example's clue rows in the view, for the client to draw", () => {
    const { example } = match(started()).intro!.prelude!;
    expect(example!.turn.mine.tiles.join("")).toBe(THE_CIPHER.example.anaGuess);
    expect(example!.turn.mine.clues).toEqual(["green", "green", "yellow", "green", "green", "green", "yellow", "red", "red"]);
    expect(example!.turn.theirs.clues).toEqual(["yellow", "yellow", "red", "green", "green", "green", "green", "red", "green"]);
  });

  it("ends the Prelude early only once both guests have skipped, and shows 1 of 2 ready", () => {
    let s = must(started(), { type: "skipPrelude", guest: "g0" }, 2_000);
    expect(match(s).intro).toMatchObject({ step: "prelude", acted: true, ready: 1 });
    expect(match(s, "g1").intro).toMatchObject({ step: "prelude", acted: false, ready: 1 });
    expect(apply(s, { type: "skipPrelude", guest: "g0" }, 2_500)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "skipPrelude", guest: "g1" }, 3_000);
    expect(match(s).intro).toMatchObject({ step: "think", deadline: 3_000 + 90_000, ready: 0 });
  });

  it("runs the Prelude to its deadline when nobody skips, then opens first-play think time", () => {
    const s = started();
    expect(nextDeadline(s)).toBe(T0 + preludeMs);
    const after = must(s, { type: "tick" }, T0 + preludeMs);
    expect(match(after).intro).toMatchObject({ step: "think", deadline: T0 + preludeMs + 90_000 });
  });

  it("ends think time early once both guests are ready, starting the secret step", () => {
    let s = must(must(must(started(), { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000), { type: "ready", guest: "g1" }, 5_000);
    expect(match(s).intro).toMatchObject({ step: "think", ready: 1, acted: false });
    expect(apply(s, { type: "ready", guest: "g1" }, 5_001)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "ready", guest: "g0" }, 6_000);
    expect(match(s).intro).toBeNull();
    expect(match(s).view).toMatchObject({ step: "secret", deadline: 6_000 + 300_000 });
  });

  it("ends think time at its deadline otherwise", () => {
    let s = must(must(started(), { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000);
    expect(must(s, { type: "tick" }, 91_999).match!.state).toBeNull();
    s = must(s, { type: "tick" }, 92_000);
    expect(match(s).view).toMatchObject({ step: "secret" });
  });

  it("lets either guest replay the Prelude in think time without stopping the clock", () => {
    let s = must(must(started(), { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000);
    s = must(s, { type: "replayPrelude", guest: "g1" }, 10_000);
    expect(match(s, "g0").intro).toMatchObject({ step: "think", deadline: 92_000, prelude: { startedAt: 10_000 } });
    expect(nextDeadline(s)).toBe(92_000);
    expect(match(must(s, { type: "tick" }, 92_000)).view).toMatchObject({ step: "secret" });
  });

  it("rejects skipping outside the Prelude, readying during it, and replaying outside think time", () => {
    const s = started();
    expect(apply(s, { type: "ready", guest: "g0" }, 2_000)).toEqual({ ok: false, reason: "no such step is running" });
    expect(apply(s, { type: "replayPrelude", guest: "g0" }, 2_000)).toEqual({ ok: false, reason: "no such step is running" });
    const think = must(must(s, { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000);
    expect(apply(think, { type: "skipPrelude", guest: "g0" }, 2_001)).toEqual({ ok: false, reason: "no such step is running" });
  });

  it("gives the rules button's Rules card all through the match", () => {
    const s = started();
    expect(match(s).rulesCard).toBe(THE_CIPHER.rulesCard);
    const play = must(must(must(must(s, { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000), { type: "ready", guest: "g0" }, 3_000), { type: "ready", guest: "g1" }, 3_000);
    expect(match(play).rulesCard).toBe(THE_CIPHER.rulesCard);
  });

  it("skips the Prelude and uses the shorter think time on a tie replay, and teaches the next match type in its turn", () => {
    let s = must(must(must(must(started(), { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000), { type: "ready", guest: "g0" }, 3_000), { type: "ready", guest: "g1" }, 3_000);
    s = must(s, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 4_000);
    s = must(s, { type: "submitSecret", guest: "g1", tiles: [..."2×3^2=9×2"] }, 4_000);
    s = must(s, { type: "submitGuess", guest: "g0", tiles: [..."2×3^2=9×2"] }, 5_000);
    s = must(s, { type: "submitGuess", guest: "g1", tiles: [..."18+63=9^2"] }, 5_000);
    expect(match(s).intro).toMatchObject({ step: "think", deadline: 5_000 + 30_000 });
    // Win the replay, then the next match of the same series.
    s = must(must(s, { type: "ready", guest: "g0" }, 6_000), { type: "ready", guest: "g1" }, 6_000);
    s = must(s, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 7_000);
    s = must(s, { type: "submitSecret", guest: "g1", tiles: [..."2×3^2=9×2"] }, 7_000);
    s = must(s, { type: "submitGuess", guest: "g0", tiles: [..."2×3^2=9×2"] }, 8_000);
    s = must(s, { type: "submitGuess", guest: "g1", tiles: [..."123456789"] }, 8_000);
    expect(s.phase).toBe("break");
    s = must(s, { type: "tick" }, 38_000);
    // The next match is one this series hasn't taught yet: it has its own Prelude and first-play think time.
    expect(match(s)).toMatchObject({ intro: { step: "prelude" } });
    expect(match(s).name).not.toBe("The Cipher");
  });
});
