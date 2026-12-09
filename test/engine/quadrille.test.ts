import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { QuadrilleState } from "../../src/engine/quadrille/quadrille";
import type { LegalMove, QuadrilleDef, QuadrilleView } from "../../src/shared/types";

const quadrille = MATCH_TYPES.quadrille as unknown as MatchType<QuadrilleDef, QuadrilleState>;
const G: [string, string] = ["g0", "g1"];
const T0 = 1_000;
const secs = (n: number) => n * 1000;
type Act = Parameters<typeof quadrille.apply>[1];

const start = (seed = 7, def: QuadrilleDef = THE_QUADRILLE) => quadrille.start(def, G, seed, T0).state;
const ok = (s: QuadrilleState, action: Act, guest: string, now = T0 + 1): QuadrilleState => {
  const r = quadrille.apply(s, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const refused = (s: QuadrilleState, action: Act, guest: string, now = T0 + 1): string => {
  const r = quadrille.apply(s, action, guest, now);
  if (r.ok) throw new Error("accepted");
  return r.reason;
};
const view = (s: QuadrilleState, guest: string) => quadrille.viewFor(s, guest) as QuadrilleView;
const otherOf = (g: string) => (g === "g0" ? "g1" : "g0");
const ready = (s: QuadrilleState, now = T0 + 1) => ok(ok(s, { type: "ready" }, "g0", now), { type: "ready" }, "g1", now);
/** Both guests ready in the Routine: play begins. */
const played = (seed = 7) => ready(start(seed));
const who = (s: QuadrilleState) => view(s, "g0").mover!;
const nextFigure = (s: QuadrilleState, guest: string) => view(s, guest).routines[guest]!.find((x) => x.status === "next")?.figure ?? null;
/** The first legal move that doesn't end the round, preferring a quiet square. */
const anyMove = (s: QuadrilleState): LegalMove => {
  const legal = view(s, who(s)).legal;
  const kind = (m: LegalMove) => s.pieces.find((p) => p.id === m.piece)!.kind;
  return legal.find((m) => m.takes === null && kind(m) === "escort") ?? legal.find((m) => m.takes === null) ?? legal[0]!;
};
const step = (s: QuadrilleState, now = T0 + 1): QuadrilleState => {
  const m = anyMove(s);
  return ok(s, { type: "move", piece: m.piece, row: m.row, column: m.column }, who(s), now);
};
/** A hand-built state: pieces and the order of play, for rules that need a position. */
const setUp = (s: QuadrilleState, patch: Partial<QuadrilleState>): QuadrilleState => ({ ...structuredClone(s), ...patch });

describe("The Quadrille's definition", () => {
  it("is data: the 6×5 board, five Figures, the cap, first to 2 rounds, the timings and the think times", () => {
    expect(THE_QUADRILLE).toMatchObject({ rows: 6, columns: 5, cycleCap: 6, roundsToWin: 2, routineSeconds: 120, moveSeconds: 90, penaltySeconds: 30, thinkSeconds: { first: 120, later: 30 } });
    expect(THE_QUADRILLE.figures.map((f) => f.name)).toEqual(["Glide", "Turn", "Leap", "Sweep", "Gallop"]);
  });
});

describe("Starting a round", () => {
  it("puts a Crown on each Throne with three Escorts, mirrored", () => {
    const v = view(start(), "g0");
    expect(v.pieces).toHaveLength(8);
    expect(v.thrones).toEqual({ g0: { row: 0, column: 2 }, g1: { row: 5, column: 2 } });
    expect(v.pieces.filter((p) => p.owner === "g0").map((p) => [p.kind, p.row, p.column])).toEqual([["crown", 0, 2], ["escort", 0, 1], ["escort", 0, 3], ["escort", 1, 2]]);
    expect(v.pieces.filter((p) => p.owner === "g1").map((p) => [p.kind, p.row, p.column])).toEqual([["crown", 5, 2], ["escort", 5, 3], ["escort", 5, 1], ["escort", 4, 2]]);
  });

  it("picks the first player by a seeded coin toss, the same for the same seed", () => {
    const firsts = new Set([...Array(20).keys()].map((seed) => view(start(seed), "g0").first));
    expect(firsts).toEqual(new Set(G));
    expect(view(start(5), "g0").first).toBe(view(start(5), "g1").first);
  });

  it("opens a 2-minute Routine, showing each guest their dealt order and the rival's nothing", () => {
    const s = start();
    const mine = view(s, "g0");
    expect(mine).toMatchObject({ step: "routine", deadline: T0 + secs(120), round: 1 });
    expect([...mine.draft!].sort()).toEqual(["gallop", "glide", "leap", "sweep", "turn"]);
    expect(mine.routines.g1!.every((x) => x.figure === null)).toBe(true);
    expect(view(s, "g1").draft).not.toBe(mine.draft);
  });
});

describe("Setting the Routine", () => {
  it("keeps the order a guest submitted, and rejects anything but the five Figures once each", () => {
    const s = ok(start(), { type: "submitRoutine", order: ["leap", "gallop", "glide", "turn", "sweep"] }, "g0");
    expect(view(s, "g0").draft).toEqual(["leap", "gallop", "glide", "turn", "sweep"]);
    expect(refused(s, { type: "submitRoutine", order: ["leap", "leap", "glide", "turn", "sweep"] }, "g0")).toBe("a Routine holds each of the five Figures once");
    expect(refused(s, { type: "submitRoutine", order: ["leap"] }, "g0")).toBe("a Routine holds each of the five Figures once");
  });

  it("ends early once both are ready, revealing both first Figures together", () => {
    let s = ok(start(), { type: "submitRoutine", order: ["leap", "gallop", "glide", "turn", "sweep"] }, "g0");
    s = ok(s, { type: "submitRoutine", order: ["sweep", "turn", "glide", "gallop", "leap"] }, "g1");
    s = ok(s, { type: "ready" }, "g0");
    expect(view(s, "g1")).toMatchObject({ step: "routine", ready: ["g0"] });
    expect(nextFigure(s, "g0")).toBeNull();
    s = ok(s, { type: "ready" }, "g1");
    expect(view(s, "g0").step).toBe("moves");
    expect(nextFigure(s, "g0")).toBe("leap");
    expect(view(s, "g1").routines.g0![0]).toEqual({ figure: "leap", status: "next" });
    expect(view(s, "g0").routines.g1![0]).toEqual({ figure: "sweep", status: "next" });
    expect(view(s, "g0").routines.g1![1]).toEqual({ figure: null, status: "waiting" });
  });

  it("keeps the current order on timeout, which at the start is the dealt order", () => {
    const s = start();
    const dealt = { g0: view(s, "g0").draft!, g1: view(s, "g1").draft! };
    const s2 = quadrille.tick(s, T0 + secs(120));
    expect(view(s2, "g0").step).toBe("moves");
    expect(view(s2, "g0").routines.g0!.map((x) => x.figure)).toEqual(dealt.g0);
    expect(view(s2, "g1").routines.g1!.map((x) => x.figure)).toEqual(dealt.g1);
    expect(quadrille.tick(s, T0 + secs(120) - 1)).toBe(s);
  });

  it("keeps a submitted order on timeout too", () => {
    const s = quadrille.tick(ok(start(), { type: "submitRoutine", order: ["leap", "gallop", "glide", "turn", "sweep"] }, "g0"), T0 + secs(120));
    expect(nextFigure(s, "g0")).toBe("leap");
  });
});

describe("The opening", () => {
  it("has the first player dance 5 Figures and the second 4, then the second re-orders, the first plays a 5th and re-orders, then 5 each", () => {
    let s = played();
    const first = view(s, "g0").first;
    const pattern: string[] = [];
    // F = a move by the first player, S = by the second, rF and rS = their re-orders.
    for (let i = 0; i < 80 && pattern.length < 36; i++) {
      const v = view(s, "g0");
      if (v.step === "reorder") {
        pattern.push(v.reorderer === first ? "rF" : "rS");
        s = ok(s, { type: "ready" }, v.reorderer!);
      } else {
        pattern.push(v.mover === first ? "F" : "S");
        s = step(s);
      }
    }
    const text = pattern.join(" ");
    expect(text.startsWith("F S F S F S F S rS F rF " + "S F S F S F S F S rS F rF " + "S F S F S F S F S rS F rF")).toBe(true);
  });

  it("marks the second player's fifth Figure as sitting out", () => {
    const s = played();
    const first = view(s, "g0").first;
    expect(view(s, first).routines[otherOf(first)]![4]).toMatchObject({ status: "out", figure: null });
    expect(view(s, first).routines[first]![4]).toMatchObject({ status: "waiting" });
  });

  it("starts the first player's move clock only when the second player's re-order ends", () => {
    let s = played();
    const first = view(s, "g0").first;
    const second = otherOf(first);
    expect(view(s, first).deadline).toBe(T0 + 1 + secs(90));
    for (let i = 0; i < 8; i++) s = step(s, T0 + 5);
    expect(view(s, first)).toMatchObject({ step: "reorder", reorderer: second, mover: null, deadline: T0 + 5 + secs(120) });
    s = ok(s, { type: "ready" }, second, T0 + 60_000);
    expect(view(s, first)).toMatchObject({ step: "moves", mover: first, deadline: T0 + 60_000 + secs(90) });
    expect(view(s, first).routines[second]![0]).toMatchObject({ status: "next" });
    expect(view(s, first).routines[second]![0]!.figure).not.toBeNull();
  });

  it("keeps the order of a re-order that times out, and lets only the re-orderer act", () => {
    let s = played();
    const first = view(s, "g0").first;
    const second = otherOf(first);
    for (let i = 0; i < 8; i++) s = step(s);
    const before = view(s, second).draft;
    expect(refused(s, { type: "ready" }, first)).toBe("it isn't your turn");
    s = quadrille.tick(s, view(s, second).deadline!);
    expect(view(s, first).step).toBe("moves");
    expect(view(s, second).routines[second]!.map((x) => x.figure)).toEqual(before);
  });

  it("shows the second player the first player's pending 5th Figure while they re-order", () => {
    let s = played();
    const first = view(s, "g0").first;
    const second = otherOf(first);
    for (let i = 0; i < 8; i++) s = step(s);
    expect(view(s, second)).toMatchObject({ step: "reorder", reorderer: second });
    expect(view(s, second).draft).not.toBeNull();
    const seen = view(s, second).routines[first]![4]!;
    expect(seen.status).toBe("next");
    expect(seen.figure).not.toBeNull();
  });

  it("shows a re-orderer's used Figures face up to the rival while they re-order, not their draft", () => {
    let s = played();
    const first = view(s, "g0").first;
    const second = otherOf(first);
    for (let i = 0; i < 8; i++) s = step(s);
    s = ok(s, { type: "submitRoutine", order: ["glide", "turn", "leap", "sweep", "gallop"] }, second);
    const seen = view(s, first).routines[second]!;
    expect(seen.slice(0, 4).every((x) => x.status === "used" && x.figure !== null)).toBe(true);
    expect(seen[4]).toMatchObject({ figure: null, status: "out" });
    expect(view(s, first).draft).toBeNull();
  });
});

describe("Moving", () => {
  it("accepts only the mover's own piece to a lit square", () => {
    const s = played();
    const mover = who(s);
    const m = view(s, mover).legal[0]!;
    expect(view(s, otherOf(mover)).legal).toEqual([]);
    expect(refused(s, { type: "move", piece: m.piece, row: m.row, column: m.column }, otherOf(mover))).toBe("it isn't your turn");
    expect(refused(s, { type: "move", piece: m.piece, row: 3, column: 3 }, mover)).toBe("that move isn't legal for your Figure");
    const s2 = ok(s, { type: "move", piece: m.piece, row: m.row, column: m.column }, mover);
    expect(who(s2)).toBe(otherOf(mover));
    expect(view(s2, "g0").last).toMatchObject({ guest: mover, skipped: false, piece: m.piece, to: { row: m.row, column: m.column } });
    expect(view(s2, "g0").routines[mover]![0]!.status).toBe("used");
  });

  it("takes an opponent's piece and records it beside the taker", () => {
    const s0 = played();
    const mover = who(s0);
    const foe = otherOf(mover);
    const s = setUp(s0, {
      routines: { ...s0.routines, [mover]: ["glide", "turn", "leap", "sweep", "gallop"] },
      pieces: [
        { id: "c0", owner: mover, kind: "crown", row: 0, column: 2 }, { id: "e0", owner: mover, kind: "escort", row: 2, column: 2 },
        { id: "c1", owner: foe, kind: "crown", row: 5, column: 2 }, { id: "e1", owner: foe, kind: "escort", row: 3, column: 2 },
      ],
    });
    const s2 = ok(s, { type: "move", piece: "e0", row: 3, column: 2 }, mover);
    expect(view(s2, foe).pieces.map((p) => p.id)).not.toContain("e1");
    expect(view(s2, foe).taken[mover]).toEqual(["escort"]);
    expect(view(s2, foe).last).toMatchObject({ takes: "escort" });
  });

  it("skips the turn and spends the Figure when no piece has a legal square, with the reason", () => {
    // A Glide that only goes toward row -1 has no square for pieces on the first row.
    const def: QuadrilleDef = { ...THE_QUADRILLE, figures: THE_QUADRILLE.figures.map((f) => (f.id === "glide" ? { ...f, offsets: [[-1, 0]] } : f)) };
    const s0 = ready(start(7, def));
    const mover = who(s0);
    const foe = otherOf(mover);
    const s = setUp(s0, {
      routines: { ...s0.routines, [mover]: ["glide", "turn", "leap", "sweep", "gallop"] },
      pieces: [
        { id: "c0", owner: mover, kind: "crown", row: 0, column: 2 }, { id: "e0", owner: mover, kind: "escort", row: 0, column: 3 },
        { id: "c1", owner: foe, kind: "crown", row: 5, column: 2 },
      ],
    });
    // Re-enter the turn through the previous mover's move: put the foe on the move with a Figure to spend.
    const before = setUp(s, { mover: foe, pos: { ...s.pos, [foe]: 0 }, routines: { ...s.routines, [foe]: ["turn", "glide", "leap", "sweep", "gallop"] } });
    const after = ok(before, { type: "move", piece: "c1", row: 4, column: 2 }, foe);
    expect(view(after, "g0").last).toMatchObject({ guest: mover, figure: "glide", skipped: true, piece: null });
    expect(view(after, "g0").routines[mover]![0]).toMatchObject({ status: "used", figure: "glide" });
    expect(view(after, "g0").routines[mover]![1]).toMatchObject({ status: "next", figure: "turn" });
    expect(who(after)).toBe(foe);
  });
});

describe("Winning a round", () => {
  const win = (why: string) => {
    const s0 = played();
    const mover = who(s0);
    const foe = otherOf(mover);
    const row = (g: string) => (g === "g0" ? 0 : 5);
    const base = { routines: { ...s0.routines, [mover]: ["glide", "turn", "leap", "sweep", "gallop"] } };
    // The mover's Crown stands next to the foe's Throne (or Crown) and Glides onto it.
    const throneRow = row(foe);
    const near = throneRow === 0 ? 1 : 4;
    const pieces =
      why === "throne"
        ? [{ id: "c0", owner: mover, kind: "crown" as const, row: near, column: 2 }, { id: "c1", owner: foe, kind: "crown" as const, row: 3, column: 0 }]
        : [{ id: "c0", owner: mover, kind: "crown" as const, row: 2, column: 2 }, { id: "c1", owner: foe, kind: "crown" as const, row: 3, column: 2 }];
    const s = setUp(s0, { ...base, pieces });
    const target = why === "throne" ? { row: throneRow, column: 2 } : { row: 3, column: 2 };
    return { mover, s: ok(s, { type: "move", piece: "c0", ...target }, mover) };
  };

  it("goes to a guest whose Crown lands on the other Throne, and the next round's Routine opens", () => {
    const { mover, s } = win("throne");
    expect(quadrille.result(s)).toBeNull();
    expect(view(s, "g0")).toMatchObject({ step: "routine", round: 2, points: { [mover]: 1 }, won: { winner: mover, why: "reached-throne" }, mover: null });
  });

  it("goes to a guest who takes the other Crown", () => {
    const { mover, s } = win("crown");
    expect(view(s, "g0").won).toEqual({ winner: mover, why: "took-crown" });
  });

  it("does nothing for an Escort on the other Throne", () => {
    const s0 = played();
    const mover = who(s0);
    const foe = otherOf(mover);
    const row = foe === "g0" ? 0 : 5;
    const s = setUp(s0, {
      routines: { ...s0.routines, [mover]: ["glide", "turn", "leap", "sweep", "gallop"] },
      pieces: [{ id: "c0", owner: mover, kind: "crown", row: 3, column: 0 }, { id: "e0", owner: mover, kind: "escort", row: foe === "g0" ? 1 : 4, column: 2 }, { id: "c1", owner: foe, kind: "crown", row: 3, column: 4 }],
    });
    const s2 = ok(s, { type: "move", piece: "e0", row, column: 2 }, mover);
    expect(quadrille.result(s2)).toBeNull();
  });
});

describe("What a guest sees", () => {
  it("never shows the hidden part of a rival's Routine or a draft, whatever it is", () => {
    const ids = THE_QUADRILLE.figures.map((f) => f.id);
    const orderOf = fc.shuffledSubarray(ids, { minLength: 5, maxLength: 5 });
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 0, max: 14 }), orderOf, orderOf, (seed, plays, hiddenA, draftA) => {
        let s = ready(start(seed));
        for (let i = 0; i < plays; i++) {
          const v = view(s, "g0");
          if (v.step === "done") break;
          s = v.step === "reorder" ? ok(s, { type: "ready" }, v.reorderer!) : step(s);
        }
        const v0 = view(s, "g0");
        if (v0.step === "done") return;
        // Replace g1's order beyond what is public, and any draft of theirs, and g0 must see no difference.
        const g1 = structuredClone(s);
        const shown = view(s, "g0").routines.g1!.map((x) => x.figure);
        const visible = shown.filter((f): f is string => f !== null);
        const rest = hiddenA.filter((f) => !visible.includes(f));
        const order = shown.map((f) => f ?? rest.shift()!);
        if (new Set(order).size === 5 && v0.step !== "routine" && !(v0.step === "reorder" && v0.reorderer === "g1")) g1.routines.g1 = order;
        g1.draft.g1 = draftA;
        expect(view(g1, "g0")).toEqual(v0);
      }),
    );
  });

  it("shows a guest their own Routine whole and the rival's only its used and next Figures", () => {
    const s = played();
    const first = view(s, "g0").first;
    const v = view(s, first);
    expect(v.routines[first]!.every((x) => x.figure !== null)).toBe(true);
    const rival = v.routines[otherOf(first)]!;
    expect(rival.filter((x) => x.figure !== null)).toHaveLength(1);
    expect(rival[0]).toMatchObject({ status: "next" });
  });
});

describe("Move timeouts", () => {
  const FIG = ["glide", "turn", "leap", "sweep", "gallop"];
  const timedOut = () => {
    const s0 = played();
    const late = who(s0);
    const s = setUp(s0, { routines: { ...s0.routines, [late]: FIG } });
    const at = s.clockEnds!;
    return { late, foe: otherOf(late), s, at, penalised: quadrille.tick(s, at) };
  };

  it("hands the opponent a 30 s penalty move with the timed-out guest's Figure", () => {
    const { late, foe, penalised, at } = timedOut();
    expect(view(penalised, foe)).toMatchObject({ penalty: late, mover: foe, deadline: at + secs(30) });
    const legal = view(penalised, foe).legal;
    expect(legal.length).toBeGreaterThan(0);
    expect(legal.every((m) => penalised.pieces.find((p) => p.id === m.piece)!.owner === late)).toBe(true);
    expect(view(penalised, late).legal).toEqual([]);
    expect(quadrille.nextDeadline(penalised)).toBe(at + secs(30));
  });

  it("plays the penalty move for the timed-out guest, spends their Figure and goes on to the opponent", () => {
    const { late, foe, penalised, at } = timedOut();
    const m = view(penalised, foe).legal.find((x) => x.takes === null)!;
    const s = ok(penalised, { type: "move", piece: m.piece, row: m.row, column: m.column }, foe, at + 5);
    expect(view(s, late).last).toMatchObject({ guest: late, figure: "glide", timeout: "penalty", piece: m.piece });
    expect(view(s, late).routines[late]![0]!.status).toBe("used");
    expect(view(s, late)).toMatchObject({ penalty: null, mover: foe });
    expect(refused(penalised, { type: "move", piece: m.piece, row: m.row, column: m.column }, late, at + 5)).toBe("it isn't your turn");
  });

  it("plays a random legal move from the seed if the penalty move times out too", () => {
    const { late, foe, penalised } = timedOut();
    const end = penalised.clockEnds!;
    const a = quadrille.tick(penalised, end);
    expect(view(a, late).last).toMatchObject({ guest: late, figure: "glide", timeout: "random", skipped: false });
    expect(view(a, late)).toMatchObject({ penalty: null, mover: foe });
    expect(quadrille.tick(penalised, end)).toEqual(a);
    const m = view(a, late).last!;
    expect(view(penalised, foe).legal.some((l) => l.piece === m.piece && l.row === m.to!.row && l.column === m.to!.column)).toBe(true);
  });

  it("refuses a move that arrives after the clock ran out, even before the tick", () => {
    const { late, s, at } = timedOut();
    const m = view(s, late).legal[0]!;
    expect(refused(s, { type: "move", piece: m.piece, row: m.row, column: m.column }, late, at)).toBe("time is up");
  });

  it("counts a late tick's penalty from when the move clock ran out, not from the tick", () => {
    const { late, foe, s, at } = timedOut();
    const a = quadrille.tick(s, at + secs(10));
    expect(view(a, foe)).toMatchObject({ penalty: late, mover: foe, deadline: at + secs(30) });
    // Past the penalty too: the random move is played, and the next mover's clock starts when it fell due.
    const b = quadrille.tick(s, at + secs(45));
    expect(view(b, late).last).toMatchObject({ guest: late, timeout: "random" });
    expect(view(b, late)).toMatchObject({ penalty: null, mover: foe, deadline: at + secs(30) + secs(90) });
  });

  it("does nothing before the move clock runs out", () => {
    const { s, at } = timedOut();
    expect(quadrille.tick(s, at - 1)).toBe(s);
  });
});

describe("The cap and rounds", () => {
  type P = QuadrilleState["pieces"][number];
  const pc = (id: string, owner: string, kind: "crown" | "escort", row: number, column: number): P => ({ id, owner, kind, row, column });
  const throneRow = (g: string) => (g === "g0" ? 0 : 5);

  /**
   * The first player is about to dance their 5th Figure of cycle 6. Each side is a Crown `away` Glide moves from the
   * other Throne plus `escorts` Escorts; the first player's Escort `fe` quietly steps aside with a Turn.
   */
  const atCap = (o: { firstAway: number; secondAway: number; firstEscorts: number; secondEscorts: number }) => {
    const s0 = played();
    const first = s0.first;
    const second = otherOf(first);
    const pieces = [
      pc("fc", first, "crown", throneRow(second), 2 + o.firstAway),
      pc("sc", second, "crown", throneRow(first), 2 + o.secondAway),
      ...Array.from({ length: o.firstEscorts }, (_, i) => pc(`fe${i}`, first, "escort", 2, i * 2)),
      ...Array.from({ length: o.secondEscorts }, (_, i) => pc(`se${i}`, second, "escort", 4, i * 2)),
    ];
    const s = setUp(s0, {
      cycle: 6, step: "moves", mover: first, pieces, clockEnds: T0 + secs(90), pos: { [first]: 4, [second]: 5 },
      routines: { ...s0.routines, [first]: ["glide", "leap", "sweep", "gallop", "turn"] },
    });
    return { first, second, s, end: () => ok(s, { type: "move", piece: "fe0", row: 2, column: 1 }, first) };
  };

  it("gives a capped round to the guest with more pieces left", () => {
    const a = atCap({ firstAway: 2, secondAway: 2, firstEscorts: 2, secondEscorts: 1 });
    expect(view(a.end(), "g0")).toMatchObject({ points: { [a.first]: 1, [a.second]: 0 }, won: { winner: a.first, why: "more-pieces" }, round: 2 });
    const b = atCap({ firstAway: 1, secondAway: 2, firstEscorts: 1, secondEscorts: 2 });
    expect(view(b.end(), "g0")).toMatchObject({ points: { [b.second]: 1 }, won: { winner: b.second, why: "more-pieces" } });
  });

  it("gives it, with pieces level, to the Crown fewer Glide moves from the other Throne", () => {
    const a = atCap({ firstAway: 1, secondAway: 2, firstEscorts: 1, secondEscorts: 1 });
    expect(view(a.end(), "g0").won).toEqual({ winner: a.first, why: "nearer-throne" });
    const b = atCap({ firstAway: 2, secondAway: 1, firstEscorts: 1, secondEscorts: 1 });
    expect(view(b.end(), "g0").won).toEqual({ winner: b.second, why: "nearer-throne" });
  });

  it("keeps the move that decided a round on show through the next Routine", () => {
    const a = atCap({ firstAway: 1, secondAway: 2, firstEscorts: 1, secondEscorts: 1 });
    expect(view(a.end(), "g1").last).toMatchObject({ guest: a.first, piece: "fe0", skipped: false });
  });

  it("replays a level round with the same first player, and it doesn't count", () => {
    const a = atCap({ firstAway: 2, secondAway: 2, firstEscorts: 1, secondEscorts: 1 });
    const s = a.end();
    expect(view(s, "g0")).toMatchObject({ step: "routine", round: 1, points: { g0: 0, g1: 0 }, first: a.first, cycle: 1, won: { winner: null, why: "level" } });
    expect(view(s, "g0").pieces).toHaveLength(8);
    expect(quadrille.result(s)).toBeNull();
  });

  it("does not cap the round before the first player finishes cycle 6", () => {
    const a = atCap({ firstAway: 1, secondAway: 2, firstEscorts: 1, secondEscorts: 1 });
    const early = setUp(a.s, { cycle: 5 });
    expect(view(ok(early, { type: "move", piece: "fe0", row: 2, column: 1 }, a.first), "g0")).toMatchObject({ step: "reorder", cycle: 6, won: null });
  });

  /** Plays the round out so `winner` wins it: their Crown glides onto the other Throne. */
  const decide = (s: QuadrilleState, winner: string): QuadrilleState => {
    const foe = otherOf(winner);
    const playing = s.step === "routine" ? ready(s) : s;
    const near = throneRow(foe) === 0 ? 1 : 4;
    const rigged = setUp(playing, {
      mover: winner, pieces: [pc("w", winner, "crown", near, 2), pc("l", foe, "crown", 3, 0)],
      routines: { ...playing.routines, [winner]: ["glide", "turn", "leap", "sweep", "gallop"] }, pos: { ...playing.pos, [winner]: 0 },
    });
    return ok(rigged, { type: "move", piece: "w", row: throneRow(foe), column: 2 }, winner);
  };

  it("alternates the first player by round, so round 3 starts as round 1 did", () => {
    const s1 = played();
    const first1 = s1.first;
    const s2 = decide(s1, first1);
    expect(view(s2, "g0")).toMatchObject({ round: 2, first: otherOf(first1) });
    const s3 = decide(s2, otherOf(first1));
    expect(view(s3, "g0")).toMatchObject({ round: 3, first: first1, points: { g0: 1, g1: 1 } });
    expect(quadrille.result(s3)).toBeNull();
  });

  it("ends the match at 2 round wins, with no third round", () => {
    const s1 = played();
    const w = s1.first;
    const s3 = decide(decide(s1, w), w);
    expect(quadrille.result(s3)).toEqual([[w], [otherOf(w)]]);
    expect(view(s3, "g0")).toMatchObject({ step: "done", points: { [w]: 2 } });
    expect(quadrille.nextDeadline(s3)).toBeNull();
  });

  it("ends a match 2-1 in round 3", () => {
    const s1 = played();
    const w = s1.first;
    const s3 = decide(decide(decide(s1, w), otherOf(w)), otherOf(w));
    expect(quadrille.result(s3)).toEqual([[otherOf(w)], [w]]);
  });
});
