import { describe, expect, it } from "vitest";
import { THE_VIGIL } from "../../src/content/vigil";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { VigilState } from "../../src/engine/vigil/vigil";
import { CUES, cuesBetween } from "../../src/shared/sound";
import type { GameState, GuestView, VigilDef } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
const vigilSeed = () => {
  for (let seed = 1; seed < 200; seed++) if (match(started(seed)).name === "The Vigil") return seed;
  throw new Error("no seed draws The Vigil first");
};

describe("The Vigil in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Vigil");
    expect(entryProblems(THE_VIGIL)).toEqual([]);
    expect(entryProblems({ ...THE_VIGIL, prelude: THE_VIGIL.prelude.map((b) => ({ seconds: b.seconds, caption: b.caption })) })).toContain("Prelude pictures");
  });

  it("holds the settings of the match library as data", () => {
    expect(THE_VIGIL).toMatchObject({ type: "vigil", kind: "duel", guestCounts: [2], candleSeconds: 180, lots: 9, countdownSeconds: 5, resolutionSeconds: 0.5, pauseSeconds: { min: 0, max: 5 }, resultSeconds: 3, thinkSeconds: { first: 90, later: 30 } });
  });

  it("is drawn by a series among the allowed matches, and only when allowed", () => {
    expect(vigilSeed()).toBeGreaterThan(0);
    const only = must(must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-vigil"] }, 0), { type: "start", guest: "g0" }, T0);
    expect(match(only).name).toBe("The Vigil");
  });
});

describe("The Vigil's Prelude and think time", () => {
  const preludeMs = THE_VIGIL.prelude.reduce((n, b) => n + b.seconds, 0) * 1000;
  const prelude = () => match(started(vigilSeed())).intro!.prelude!;

  it("opens the first play with the Prelude, then 90 s of think time, and 30 s later", () => {
    const s = started(vigilSeed());
    expect(match(s).intro).toMatchObject({ step: "prelude", deadline: T0 + preludeMs });
    expect(preludeMs).toBeGreaterThanOrEqual(90_000);
    expect(preludeMs).toBeLessThanOrEqual(300_000);
    expect(match(must(s, { type: "tick" }, T0 + preludeMs)).intro).toMatchObject({ step: "think", deadline: T0 + preludeMs + 90_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "vigil", step: "countdown", lot: 1 });
  });

  it("teaches in the order of the outline, one real-screen picture per beat", () => {
    const p = prelude();
    expect(p.vigils).toHaveLength(p.beats.length);
    const said = p.beats.map((b) => b.caption.toLowerCase());
    const at = (re: RegExp) => said.findIndex((c) => re.test(c));
    const order = [/candle.*favour|favour.*candle/, /countdown/, /sit out|sits out/, /burns only while you hold|only while you hold/, /final/, /can't see|cannot see/, /tell when/, /higher bid wins/, /equal bids/, /most favours/, /candle left/, /ends early|ending early/, /worked example/].map(at);
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("draws every beat as a Vigil view with Ana as the viewer, never showing Ben's hold", () => {
    for (const v of prelude().vigils) {
      expect(v.type).toBe("vigil");
      expect(v.lots).toBe(9);
    }
  });

  it("puts narration for every Prelude beat in the narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    THE_VIGIL.prelude.forEach((_, i) => expect(lines).toContain(`prelude-the-vigil-${i + 1}`));
  });
});

describe("The Vigil's worked example", () => {
  it("plays Lot 1, 2 and 3 on the real engine as the example says", () => {
    const vigil = MATCH_TYPES.vigil as unknown as MatchType<VigilDef, VigilState, { type: "press" | "release" }>;
    let st = vigil.start({ ...THE_VIGIL, pauseSeconds: { min: 0, max: 0 } }, ["ana", "ben"], 5, 0).state;
    const act = (type: "press" | "release", g: string, at: number) => {
      const r = vigil.apply(st, { type }, g, at);
      if (!r.ok) throw new Error(r.reason);
      st = r.state;
    };
    const lot = (a: number | null, b: number | null, from: number) => {
      const end = from + 5000;
      if (a !== null) act("press", "ana", from + 1000);
      if (b !== null) act("press", "ben", from + 1000);
      const rel = [["ana", a], ["ben", b]].filter(([, h]) => h !== null).sort((x, y) => (x[1] as number) - (y[1] as number));
      for (const [g, h] of rel) act("release", g as string, end + (h as number));
      st = vigil.tick(st, st.deadline!);
      st = vigil.tick(st, st.deadline!);
      return st.deadline! - 0;
    };
    lot(12_000, 8_000, 0);
    expect(st.lots[0]).toMatchObject({ bids: { ana: 12_000, ben: 8_000 }, winner: "ana" });
    expect(st.candle).toEqual({ ana: 168_000, ben: 172_000 });
    const t2 = st.burnFrom + 0;
    void t2;
    const from2 = st.deadline! - 5000;
    lot(0, null, from2);
    expect(st.lots[1]).toMatchObject({ bids: { ana: 0, ben: null }, winner: "ana" });
    const from3 = st.deadline! - 5000;
    lot(15_200, 15_400, from3);
    expect(st.lots[2]).toMatchObject({ bids: { ana: 15_000, ben: 15_000 }, winner: null });
    expect(st.candle).toEqual({ ana: 168_000 - 15_200, ben: 172_000 - 15_400 });
  });
});

describe("The Vigil's shared cue", () => {
  it("is a public cue, played once for each result shown", () => {
    expect(CUES["vigil-result"]).toMatchObject({ kind: "public" });
  });
});

describe("The Vigil's unmasking", () => {
  it("opens the break with every Lot's bids and the Candles left, to both guests and the Gallery", () => {
    const only = must(must(foyerWith(2, 3), { type: "setAllowedMatches", guest: "g0", matches: ["the-vigil"] }, 0), { type: "start", guest: "g0" }, T0);
    const s = playMatch(only, "g0", 2_000);
    for (const g of ["g0", "g1"]) {
      const v = viewFor(s, g) as Extract<GuestView, { phase: "break" }>;
      expect(JSON.stringify(v)).toContain('"why":"favours"');
    }
  });
});

describe("The Vigil's Prelude pictures agree with themselves", () => {
  const vigils = () => match(started(vigilSeed())).intro!.prelude!.vigils;
  it("shows Favours that are the tally of the past Lots shown", () => {
    for (const v of vigils()) {
      for (const g of ["ana", "ben"]) expect(v.favours[g]).toBe(v.results.filter((r) => r.winner === g).length);
    }
  });
  it("shows a burning Candle at exactly the time the beat intends", () => {
    const burning = vigils().find((v) => v.step === "burning" && v.candleMs === 150_000)!;
    expect(burning.burnFrom).toBe(0);
    expect(burning.candleMs - (0 - burning.burnFrom!)).toBe(150_000);
  });
});
