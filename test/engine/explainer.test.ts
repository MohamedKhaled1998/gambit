import { describe, expect, it } from "vitest";
import { apply, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import { THE_CIPHER } from "../../src/content/library";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, must } from "./sim";

const T0 = 1_000;
const started = () => must(foyerWith(2), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const explainerMs = THE_CIPHER.explainer.durationSeconds * 1000;

describe("The synced explainer video intro and think time", () => {
  it("opens a series' first Cipher match with the video intro, carrying captions without script, and no play yet", () => {
    const s = started();
    expect(match(s).intro).toEqual({
      step: "video",
      acted: false,
      ready: 0,
      of: 2,
      startedAt: T0,
      deadline: T0 + explainerMs,
    });
    expect(match(s).view).toBeNull();
    expect(match(s).explainer.video).toBe("cipher");
    expect(match(s).explainer.durationSeconds).toBe(THE_CIPHER.explainer.durationSeconds);
    expect(match(s).explainer.captions.en.length).toBeGreaterThan(0);
    expect("script" in match(s).explainer).toBe(false);
  });

  it("lets the Host skip the video intro immediately for everyone", () => {
    const s = must(started(), { type: "skipIntro", guest: "g0" }, 2_000);
    expect(match(s, "g0").intro).toMatchObject({ step: "think", deadline: 2_000 + 90_000, ready: 0, acted: false });
    expect(match(s, "g1").intro).toMatchObject({ step: "think", deadline: 2_000 + 90_000, ready: 0, acted: false });
    expect(nextDeadline(s)).toBe(2_000 + 90_000);
  });

  it("records non-Host guest skip and transitions once every present guest has skipped", () => {
    let s = newGame(13, "salon");
    for (let i = 0; i < 3; i++) s = must(s, { type: "join", guest: `g${i}`, name: `G${i}` }, i);
    s = must(s, { type: "start", guest: "g0" }, T0);
    // Host is absent so non-Host unanimous skip can complete without Host.
    s = must(s, { type: "presence", present: ["g1", "g2"] }, T0 + 100);
    s = must(s, { type: "skipIntro", guest: "g1" }, T0 + 500);
    expect(match(s, "g1").intro).toMatchObject({ step: "video", acted: true, ready: 1, of: 2 });
    expect(match(s, "g2").intro).toMatchObject({ step: "video", acted: false, ready: 1, of: 2 });
    expect(apply(s, { type: "skipIntro", guest: "g1" }, T0 + 600)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "skipIntro", guest: "g2" }, T0 + 1_000);
    expect(match(s, "g1").intro?.step).toBe("think");
  });

  it("does not end a Duel video intro on a single non-Host skip while Host is present", () => {
    const s = must(started(), { type: "skipIntro", guest: "g1" }, 2_000);
    expect(match(s, "g1").intro).toMatchObject({ step: "video", acted: true, ready: 1, of: 2 });
    expect(match(s, "g0").intro).toMatchObject({ step: "video", acted: false, ready: 1, of: 2 });
  });

  it("runs the video intro to its deadline when nobody skips, then opens first-play think time", () => {
    const s = started();
    expect(nextDeadline(s)).toBe(T0 + explainerMs);
    const after = must(s, { type: "tick" }, T0 + explainerMs);
    expect(match(after).intro).toMatchObject({ step: "think", deadline: T0 + explainerMs + 90_000 });
  });

  it("ends think time early once both guests are ready, starting the secret step", () => {
    let s = must(must(started(), { type: "skipIntro", guest: "g0" }, 2_000), { type: "ready", guest: "g1" }, 5_000);
    expect(match(s).intro).toMatchObject({ step: "think", ready: 1, acted: false });
    expect(apply(s, { type: "ready", guest: "g1" }, 5_001)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "ready", guest: "g0" }, 6_000);
    expect(match(s).intro).toBeNull();
    expect(match(s).view).toMatchObject({ step: "secret", deadline: 6_000 + 300_000 });
  });

  it("ends think time at its deadline otherwise", () => {
    const s = must(started(), { type: "skipIntro", guest: "g0" }, 2_000);
    expect(must(s, { type: "tick" }, 91_999).match!.state).toBeNull();
    const after = must(s, { type: "tick" }, 92_000);
    expect(match(after).view).toMatchObject({ step: "secret" });
  });

  it("rejects skipping outside the video intro and readying during it", () => {
    const s = started();
    expect(apply(s, { type: "ready", guest: "g0" }, 2_000)).toEqual({ ok: false, reason: "no such step is running" });
    const think = must(s, { type: "skipIntro", guest: "g0" }, 2_000);
    expect(apply(think, { type: "skipIntro", guest: "g0" }, 2_001)).toEqual({ ok: false, reason: "no such step is running" });
  });

  it("gives the Rules card and explainer metadata all through the match", () => {
    const s = started();
    expect(match(s).rulesCard).toEqual(THE_CIPHER.rulesCard);
    expect(match(s).explainer.video).toBe("cipher");
    const play = must(must(must(s, { type: "skipIntro", guest: "g0" }, 2_000), { type: "ready", guest: "g0" }, 3_000), { type: "ready", guest: "g1" }, 3_000);
    expect(match(play).rulesCard).toEqual(THE_CIPHER.rulesCard);
    expect(match(play).explainer.video).toBe("cipher");
  });

  it("skips the video intro and uses the shorter think time on a tie replay, and teaches the next match in its turn", () => {
    let s = must(must(must(started(), { type: "skipIntro", guest: "g0" }, 2_000), { type: "ready", guest: "g0" }, 3_000), { type: "ready", guest: "g1" }, 3_000);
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
    // The next match is one this series hasn't taught yet: it has its own video intro and first-play think time.
    expect(match(s)).toMatchObject({ intro: { step: "video" } });
    expect(match(s).name).not.toBe("The Cipher");
  });
});
