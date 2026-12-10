import { describe, expect, it } from "vitest";
import { THE_WEAVE } from "../../src/content/weave";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const firstName = (s: GameState) => match(s).name;
/** A seed whose series opens on The Weave. */
const weaveSeed = () => {
  for (let seed = 1; seed < 200; seed++) if (firstName(started(seed)) === "The Weave") return seed;
  throw new Error("no seed draws The Weave first");
};

describe("The Weave in the library", () => {
  it("is drawn by a series, and passes the library entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toEqual(["The Cipher", "The Weave", "The Quadrille", "The Vigil", "The Masked Hand", "The Masked Table"]);
    expect(entryProblems(THE_WEAVE)).toEqual([]);
  });

  it("is never drawn twice before The Cipher has been drawn, whichever seed", () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = playMatch(started(seed), "g0", 2_000);
      const first = firstName(started(seed));
      expect(s.phase).toBe("break");
      const next = (viewFor(s, "g0") as Extract<GuestView, { phase: "break" }>).next.name;
      expect(next, `seed ${seed}`).not.toBe(first);
      s = must(s, { type: "tick" }, s.deadline!);
      expect(match(s).name).toBe(next);
    }
  });

  it("draws The Weave first for some seeds and The Cipher first for others", () => {
    const names = new Set([...Array(40).keys()].map((i) => firstName(started(i + 1))));
    expect(names).toContain("The Cipher");
    expect(names).toContain("The Weave");
  });
});

describe("The Weave's Prelude and think time", () => {
  const preludeMs = THE_WEAVE.prelude.reduce((n, b) => n + b.seconds, 0) * 1000;
  const prelude = () => match(started(weaveSeed())).intro!.prelude!;

  it("opens The Weave's first play with the Prelude, then 2 minutes of think time", () => {
    const s = started(weaveSeed());
    expect(match(s).intro).toMatchObject({ step: "prelude", deadline: T0 + preludeMs });
    expect(preludeMs).toBeGreaterThanOrEqual(90_000);
    expect(preludeMs).toBeLessThanOrEqual(180_000);
    const after = must(s, { type: "tick" }, T0 + preludeMs);
    expect(match(after).intro).toMatchObject({ step: "think", deadline: T0 + preludeMs + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "weave", step: "choose" });
  });

  it("teaches in the order of the ticket, with a real-screen picture for every beat", () => {
    const p = prelude();
    expect(p.pictures).toHaveLength(p.beats.length);
    const said = p.beats.map((b) => b.caption.toLowerCase());
    const at = (re: RegExp) => said.findIndex((c) => re.test(c));
    const order = [/board/, /goal/, /cross/, /through a (piece|thread)/, /shorter than six/, /one thread/, /alone|lone/, /knot/, /give up|gives up/, /first to (win )?two rounds|two rounds/, /worked example/].map(at);
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(p.beats.every((b) => b.seconds > 0 && b.caption.trim().length > 0)).toBe(true);
  });

  it("draws the examples on The Little Hall with the engine's own path checks", () => {
    const { beats, pictures } = prelude();
    const reasons = pictures.map((v) => v.unravel?.checklist.filter((c) => !c.ok).map((c) => c.reason) ?? []);
    expect(pictures.every((v) => v.board.name === "The Little Hall")).toBe(true);
    const flat = reasons.flat();
    expect(flat).toEqual(expect.arrayContaining(["shares a square with another path", "passes through a piece", "shorter than 6 squares"]));
    // One valid path is drawn, to teach the goal.
    expect(pictures.some((v) => v.unravel && v.unravel.checklist.some((c) => c.colour === "X" && c.ok))).toBe(true);
    expect(beats).toHaveLength(pictures.length);
  });

  it("ends the worked example in a failed Unravelling that leaves the board split in two", () => {
    const { pictures } = prelude();
    const last = pictures[pictures.length - 1]!;
    expect(last.step).toBe("unravel");
    expect(last.unravel!.checklist.some((c) => !c.ok)).toBe(true);
    expect(last.threads.length).toBe(7);
  });
});
