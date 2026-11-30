import { describe, expect, it } from "vitest";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { LIBRARY } from "../../src/content/library";
import { entryProblems } from "../../src/content/entry-checks";
import { narrationScript } from "../../src/content/narration-script";
import { viewFor } from "../../src/engine/game";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { QuadrilleState } from "../../src/engine/quadrille/quadrille";
import type { GameState, GuestView, QuadrilleDef, QuadrilleView } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;
const started = (seed: number) => must(foyerWith(2, seed), { type: "start", guest: "g0" }, T0);
const match = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;
/** A seed whose series opens on The Quadrille. */
const quadrilleSeed = () => {
  for (let seed = 1; seed < 200; seed++) if (match(started(seed)).name === "The Quadrille") return seed;
  throw new Error("no seed draws The Quadrille first");
};

describe("The Quadrille in the library", () => {
  it("is in the library and passes the entry checks", () => {
    expect(LIBRARY.map((m) => m.name)).toContain("The Quadrille");
    expect(entryProblems(THE_QUADRILLE)).toEqual([]);
    expect(entryProblems({ ...THE_QUADRILLE, prelude: THE_QUADRILLE.prelude.map((b) => ({ seconds: b.seconds, caption: b.caption })) })).toContain("Prelude pictures");
  });

  it("draws three different matches when a series goes to three", () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = started(seed);
      const names = [match(s).name];
      s = playMatch(s, "g0", 2_000);
      s = must(s, { type: "tick" }, s.deadline!);
      names.push(match(s).name);
      s = playMatch(s, "g1", 50_000);
      s = must(s, { type: "tick" }, s.deadline!);
      names.push(match(s).name);
      expect(new Set(names).size, `seed ${seed}: ${names}`).toBe(3);
      expect(names).toContain("The Quadrille");
    }
  });
});

describe("The Quadrille's Prelude and think time", () => {
  const preludeMs = THE_QUADRILLE.prelude.reduce((n, b) => n + b.seconds, 0) * 1000;
  const prelude = () => match(started(quadrilleSeed())).intro!.prelude!;

  it("opens the first play with the Prelude, then 2 minutes of think time, and 30 s later", () => {
    const s = started(quadrilleSeed());
    expect(match(s).intro).toMatchObject({ step: "prelude", deadline: T0 + preludeMs });
    expect(preludeMs).toBeGreaterThanOrEqual(90_000);
    expect(preludeMs).toBeLessThanOrEqual(300_000);
    expect(match(must(s, { type: "tick" }, T0 + preludeMs)).intro).toMatchObject({ step: "think", deadline: T0 + preludeMs + 120_000 });
    expect(match(intoPlay(s, 5_000)).view).toMatchObject({ type: "quadrille", step: "routine" });
    expect(THE_QUADRILLE.thinkSeconds).toEqual({ first: 120, later: 30 });
  });

  it("teaches in the order of the ticket, one real-screen picture per beat", () => {
    const p = prelude();
    expect(p.quadrilles).toHaveLength(p.beats.length);
    const said = p.beats.map((b) => b.caption.toLowerCase());
    const at = (re: RegExp) => said.findIndex((c) => re.test(c));
    const order = [
      /crown.*escort|escort.*crown/, /throne/, /reach|take the other crown|takes? the other crown/,
      /glide/, /turn/, /leap/, /sweep/, /gallop/, /jump/, /own piece|your own/, /off the board/, /captur/, /skip/,
      /routine/, /face up/, /coin/, /five against four|5 against 4/, /re-order/, /90 seconds|ninety/, /penalty/, /\bcap\b/, /two rounds/, /worked example/,
    ].map(at);
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(p.beats.every((b) => b.seconds > 0 && b.caption.trim().length > 0)).toBe(true);
  });

  it("lights each of the five Figures' patterns on the board in turn", () => {
    const { beats, quadrilles } = prelude();
    for (const name of ["glide", "turn", "leap", "sweep", "gallop"]) {
      const i = beats.findIndex((b) => b.caption.toLowerCase().includes(name));
      const { view, light } = quadrilles[i]!;
      const figure = view.routines.ana!.find((x) => x.status === "next")!.figure;
      expect(figure, name).toBe(name);
      expect(light, name).not.toBeNull();
      expect(view.legal.filter((m) => m.piece === light).length, name).toBeGreaterThan(0);
    }
  });

  it("draws every beat as a view the real engine built, with Ana as the first player", () => {
    const { quadrilles } = prelude();
    for (const { view } of quadrilles) {
      expect(view.type).toBe("quadrille");
      expect(view.first).toBe("ana");
      expect(view.rows).toBe(6);
    }
  });

  it("puts narration for every Prelude beat in the narration script", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    THE_QUADRILLE.prelude.forEach((_, i) => expect(lines).toContain(`prelude-the-quadrille-${i + 1}`));
  });
});

describe("The Quadrille's worked example", () => {
  const quad = MATCH_TYPES.quadrille as unknown as MatchType<QuadrilleDef, QuadrilleState>;
  const ex = THE_QUADRILLE.example;

  it("plays every scripted move legally on the real engine, Ana taking Ben's Escort at the end", () => {
    // Ana is g0, the first player: find a seed whose coin toss gives her the opening.
    let state!: QuadrilleState;
    for (let seed = 1; seed < 50; seed++) {
      state = quad.start(THE_QUADRILLE, ["g0", "g1"], seed, T0).state;
      if (state.first === "g0") break;
    }
    expect(state.first).toBe("g0");
    const id = { ana: "g0", ben: "g1" } as const;
    const ok = (r: ReturnType<typeof quad.apply>) => { if (!r.ok) throw new Error(r.reason); return r.state; };
    state = ok(quad.apply(state, { type: "submitRoutine", order: ex.ana }, "g0", T0 + 1));
    state = ok(quad.apply(state, { type: "submitRoutine", order: ex.ben }, "g1", T0 + 1));
    state = ok(quad.apply(state, { type: "ready" }, "g0", T0 + 1));
    state = ok(quad.apply(state, { type: "ready" }, "g1", T0 + 1));
    const play = (m: (typeof ex.moves)[number]) => {
      const piece = state.pieces.find((p) => p.owner === id[m.guest] && p.row === m.from[0] && p.column === m.from[1]);
      expect(piece, `${m.guest} has a piece on ${m.from}`).toBeDefined();
      const before = state.pieces.length;
      state = ok(quad.apply(state, { type: "move", piece: piece!.id, row: m.to[0], column: m.to[1] }, id[m.guest], T0 + 2));
      return before - state.pieces.length;
    };
    const first8 = ex.moves.slice(0, 8);
    expect(first8.map((m) => m.guest)).toEqual(["ana", "ben", "ana", "ben", "ana", "ben", "ana", "ben"]);
    expect(first8.map(play)).toEqual(Array(8).fill(0));
    expect(state.step).toBe("reorder");
    expect(state.reorderer).toBe("g1");
    state = ok(quad.apply(state, { type: "submitRoutine", order: ex.benReordered }, "g1", T0 + 3));
    state = ok(quad.apply(state, { type: "ready" }, "g1", T0 + 3));
    expect(state.mover).toBe("g0");
    // Ben's new first Figure is Leap, and it threatens Ana's Escort on (3,2).
    expect(ex.benReordered[0]).toBe("leap");
    const threat = quad.viewFor(state, "g1") as QuadrilleView;
    expect(threat.routines.g1!.find((x) => x.status === "next")!.figure).toBe("leap");
    expect(ex.moves).toHaveLength(9);
    expect(play(ex.moves[8]!)).toBe(1);
    expect(state.taken.g0).toEqual(["escort"]);
  });

  it("shows the worked example's last beats on the real screen: the opening, the threat and the take", () => {
    const { quadrilles } = match(started(quadrilleSeed())).intro!.prelude!;
    const last = quadrilles[quadrilles.length - 1]!.view as QuadrilleView;
    expect(last.round).toBe(1);
    const threatened = quadrilles.filter(({ view }) => view.step === "moves" && view.mover === "ana" && view.routines.ben!.find((x) => x.status === "next")?.figure === "leap" && view.routines.ana!.find((x) => x.status === "next")?.figure === "gallop").pop();
    expect(threatened).toBeDefined();
    expect(threatened!.view.legal.some((m) => m.row === 4 && m.column === 0 && m.takes !== null)).toBe(true);
  });

  it("draws the last beat's board after the Gallop capture, with no re-order step", () => {
    const { quadrilles } = match(started(quadrilleSeed())).intro!.prelude!;
    const last = quadrilles[quadrilles.length - 1]!.view as QuadrilleView;
    expect(last.step).toBe("moves");
    expect(last.taken.ana).toEqual(["escort"]);
    expect(last.pieces.some((p) => p.row === 4 && p.column === 0 && p.owner === "ana")).toBe(true);
  });
});
