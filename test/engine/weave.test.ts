import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { THE_WEAVE } from "../../src/content/weave";
import { apply, nextDeadline, viewFor } from "../../src/engine/game";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { WeaveState } from "../../src/engine/weave/weave";
import type { Action, GameState, GuestView, Thread, WeaveDef, WeaveView } from "../../src/shared/types";
import { foyerWith, must } from "./sim";
import { anchorsCanAllBeJoined } from "./weave-solver";

const weave = MATCH_TYPES.weave as unknown as MatchType<WeaveDef, WeaveState>;
const G: [string, string] = ["g0", "g1"];
const T0 = 1_000;
const secs = (n: number) => n * 1000;

type Act = Parameters<typeof weave.apply>[1];
const start = (seed = 7, def: WeaveDef = THE_WEAVE) => weave.start(def, G, seed, T0).state;
const ok = (s: WeaveState, action: Act, guest: string, now = T0 + 1): WeaveState => {
  const r = weave.apply(s, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const refused = (s: WeaveState, action: Act, guest: string, now = T0 + 1): string => {
  const r = weave.apply(s, action, guest, now);
  if (r.ok) throw new Error("accepted");
  return r.reason;
};
const view = (s: WeaveState, guest: string) => weave.viewFor(s, guest) as WeaveView;
const otherOf = (g: string) => (g === "g0" ? "g1" : "g0");
/** Empty playable squares of the state's board. */
const free = (s: WeaveState): number[] => {
  const v = view(s, "g0");
  const cols = v.board.rows[0]!.length;
  const out: number[] = [];
  v.board.rows.forEach((row, r) => [...row].forEach((ch, c) => ch === "." && !v.threads.some((t) => t.cell === r * cols + c) && out.push(r * cols + c)));
  return out;
};
const th = (cell: number, colour: string): Thread => ({ cell, colour });
/** The chooser says "I go first": returns the state and who moves. */
const chosenFirstMover = (s: WeaveState) => {
  const chooser = view(s, "g0").chooser!;
  return { s: ok(s, { type: "chooseFirst", first: "me" }, chooser), mover: chooser };
};
/** One guest places the first turn's single Thread, and the other the second turn's two. */
const afterTwoTurns = (s0: WeaveState) => {
  const { s, mover } = chosenFirstMover(s0);
  const f = free(s);
  const s1 = ok(s, { type: "placeThreads", threads: [th(f[0]!, "A")] }, mover);
  return { s: ok(s1, { type: "placeThreads", threads: [th(f[1]!, "A"), th(f[2]!, "B")] }, otherOf(mover)), mover };
};

describe("The Weave's boards", () => {
  it("has the five boards, first to 2 rounds, and the timings of the design", () => {
    expect(THE_WEAVE.boards.map((b) => b.name)).toEqual(["The Staircase", "The Rings", "The Open Floor", "The Little Hall", "The Empty Room"]);
    expect(THE_WEAVE.boards.map((b) => [b.rows.length, b.rows[0]!.length])).toEqual([[11, 11], [11, 11], [9, 9], [7, 7], [7, 7]]);
    for (const b of THE_WEAVE.boards) expect(b.rows.every((r) => r.length === b.rows[0]!.length)).toBe(true);
    expect(THE_WEAVE).toMatchObject({ roundsToWin: 2, chooseSeconds: 60, turnSeconds: 180, unravelSeconds: 300, thinkSeconds: { first: 120, later: 30 } });
  });

  for (const b of THE_WEAVE.boards) {
    it(`has a way to join every starting Anchor pair on ${b.name}`, () => {
      expect(anchorsCanAllBeJoined(b)).toBe(true);
    });
  }

  it("is caught by the CI solver when a board's Anchors can't be joined", () => {
    expect(anchorsCanAllBeJoined({ id: "x", name: "Boxed in", rows: ["X#X"] })).toBe(false);
    expect(anchorsCanAllBeJoined({ id: "y", name: "Too close", rows: ["XX...."] })).toBe(false);
  });
});

describe("Starting a round", () => {
  it("shows both guests the board, and the chooser a 60 s clock", () => {
    const s = start();
    for (const g of G) expect(view(s, g)).toMatchObject({ step: "choose", round: 1, points: { g0: 0, g1: 0 }, roundsToWin: 2, threads: [], deadline: T0 + secs(60) });
    expect(view(s, "g0").board).toEqual(view(s, "g1").board);
    expect(nextDeadline({ ...foyerWith(0), deadline: weave.nextDeadline(s) } as GameState)).toBe(T0 + secs(60));
  });

  it("makes the winner of a seeded coin toss the chooser in round 1, the same for the same seed", () => {
    expect(view(start(7), "g0").chooser).toBe(view(start(7), "g1").chooser);
    const choosers = new Set([...Array(40).keys()].map((seed) => view(start(seed), "g0").chooser));
    expect(choosers).toEqual(new Set(["g0", "g1"]));
  });

  it("lets only the chooser choose, and only while choosing", () => {
    const s = start();
    const chooser = view(s, "g0").chooser!;
    expect(refused(s, { type: "chooseFirst", first: "me" }, otherOf(chooser))).toBe("it isn't your turn");
    expect(refused(s, { type: "placeThreads", threads: [th(free(s)[0]!, "A")] }, chooser)).toBe("no such step is running");
    const chosen = ok(s, { type: "chooseFirst", first: "me" }, chooser);
    expect(refused(chosen, { type: "chooseFirst", first: "you" }, chooser)).toBe("no such step is running");
  });

  it("lets the chooser go first with 'I go first'", () => {
    const s = start();
    const chooser = view(s, "g0").chooser!;
    const v = view(ok(s, { type: "chooseFirst", first: "me" }, chooser), "g0");
    expect(v).toMatchObject({ step: "turns", mover: chooser, place: 1, chooser: null });
  });

  it("lets the chooser hand the first turn over with 'You go first'", () => {
    const s = start();
    const chooser = view(s, "g0").chooser!;
    const v = view(ok(s, { type: "chooseFirst", first: "you" }, chooser), "g0");
    expect(v).toMatchObject({ step: "turns", mover: otherOf(chooser) });
    expect(v.deadline).toBe(T0 + 1 + secs(180));
  });

  it("makes the chooser go first when they don't choose in time, and leaves them 3 minutes", () => {
    const s = start();
    const chooser = view(s, "g0").chooser!;
    expect(weave.tick(s, T0 + secs(60) - 1)).toBe(s);
    const v = view(weave.tick(s, T0 + secs(60)), otherOf(chooser));
    expect(v).toMatchObject({ step: "turns", mover: chooser, deadline: T0 + secs(60) + secs(180) });
  });

  it("refuses a choice once the 60 s are up", () => {
    const s = start();
    expect(refused(s, { type: "chooseFirst", first: "me" }, view(s, "g0").chooser!, T0 + secs(60))).toBe("time is up");
  });
});

describe("Placing Threads", () => {
  const begun = () => chosenFirstMover(start());

  it("places 1 Thread on a round's first turn, and rejects 2 or none", () => {
    const { s, mover } = begun();
    const [a, b] = free(s) as [number, number];
    expect(refused(s, { type: "placeThreads", threads: [th(a, "A"), th(b, "B")] }, mover)).toBe("that turn places the wrong number of Threads");
    expect(refused(s, { type: "placeThreads", threads: [] }, mover)).toBe("that turn places the wrong number of Threads");
    const placed = ok(s, { type: "placeThreads", threads: [th(a, "A")] }, mover);
    expect(view(placed, "g1").threads).toEqual([th(a, "A")]);
  });

  it("then passes the turn, with a fresh 3 minutes, for exactly 2 Threads of different colours", () => {
    const { s, mover } = begun();
    const f = free(s);
    const placed = ok(s, { type: "placeThreads", threads: [th(f[0]!, "A")] }, mover, T0 + 5_000);
    expect(view(placed, "g0")).toMatchObject({ mover: otherOf(mover), place: 2, deadline: T0 + 5_000 + secs(180) });
    const them = otherOf(mover);
    expect(refused(placed, { type: "placeThreads", threads: [th(f[1]!, "A")] }, them)).toBe("that turn places the wrong number of Threads");
    expect(refused(placed, { type: "placeThreads", threads: [th(f[1]!, "B"), th(f[2]!, "B")] }, them)).toBe("a turn's Threads must be different colours");
    expect(view(ok(placed, { type: "placeThreads", threads: [th(f[1]!, "A"), th(f[2]!, "B")] }, them), "g0").threads).toHaveLength(3);
  });

  it("only lets the guest whose turn it is place", () => {
    const { s, mover } = begun();
    expect(refused(s, { type: "placeThreads", threads: [th(free(s)[0]!, "A")] }, otherOf(mover))).toBe("it isn't your turn");
  });

  it("rejects a third Thread of a colour, in one turn or across turns", () => {
    const { s: s0, mover } = begun();
    const f = free(s0);
    const s1 = ok(s0, { type: "placeThreads", threads: [th(f[0]!, "A")] }, mover);
    const s2 = ok(s1, { type: "placeThreads", threads: [th(f[1]!, "A"), th(f[2]!, "B")] }, otherOf(mover));
    // Both A Threads are down.
    expect(refused(s2, { type: "placeThreads", threads: [th(f[3]!, "A"), th(f[4]!, "C")] }, mover)).toBe("that colour already has both Threads down");
    // A second B is fine.
    expect(view(ok(s2, { type: "placeThreads", threads: [th(f[3]!, "B"), th(f[4]!, "C")] }, mover), "g0").threads).toHaveLength(5);
  });

  it("rejects a Thread on a blocked square, an Anchor, an occupied square, off the board, or twice on one square", () => {
    const def: WeaveDef = { ...THE_WEAVE, boards: [{ id: "tiny", name: "Tiny", rows: ["#X.", "...", "X.."] }] };
    const s0 = start(7, def);
    const chooser = view(s0, "g0").chooser!;
    const s = ok(s0, { type: "chooseFirst", first: "me" }, chooser);
    for (const cell of [0, 1, 6, -1, 9, 2.5]) {
      expect(refused(s, { type: "placeThreads", threads: [th(cell, "A")] }, chooser), `square ${cell}`).toBe("that square can't take a Thread");
    }
    const placed = ok(s, { type: "placeThreads", threads: [th(2, "A")] }, chooser);
    const them = otherOf(chooser);
    expect(refused(placed, { type: "placeThreads", threads: [th(2, "B"), th(4, "C")] }, them)).toBe("that square can't take a Thread");
    expect(refused(placed, { type: "placeThreads", threads: [th(4, "B"), th(4, "C")] }, them)).toBe("that square can't take a Thread");
  });

  it("rejects a colour outside A to N", () => {
    const { s, mover } = begun();
    expect(refused(s, { type: "placeThreads", threads: [th(free(s)[0]!, "X")] }, mover)).toBe("that colour already has both Threads down");
    expect(refused(s, { type: "placeThreads", threads: [th(free(s)[0]!, "O")] }, mover)).toBe("that colour already has both Threads down");
  });

  it("refuses a placement once the turn's 3 minutes are up", () => {
    const { s, mover } = begun();
    const at = (view(s, "g0").deadline ?? 0);
    expect(refused(s, { type: "placeThreads", threads: [th(free(s)[0]!, "A")] }, mover, at)).toBe("time is up");
  });

  it("lets a placement complete a pair", () => {
    const { s } = afterTwoTurns(start());
    expect(view(s, "g0").threads.filter((t) => t.colour === "A")).toHaveLength(2);
  });
});

describe("A turn's timeout", () => {
  it("loses the round for the guest who didn't place, scoring it for the other, who then picks who goes first on a new board", () => {
    const { s, mover } = chosenFirstMover(start());
    const first = view(s, "g0");
    const lost = weave.tick(s, first.deadline!);
    const v = view(lost, "g0");
    expect(v.points).toEqual({ [mover]: 0, [otherOf(mover)]: 1 });
    expect(v).toMatchObject({ round: 2, step: "choose", chooser: mover, threads: [] });
    expect(v.board.id).not.toBe(first.board.id);
    expect(weave.result(lost)).toBeNull();
  });

  it("is also the loss on a later turn, when the guest on turn lets it run out", () => {
    const { s, mover } = afterTwoTurns(start());
    expect(view(s, "g0").mover).toBe(mover);
    const lost = weave.tick(s, view(s, "g0").deadline!);
    expect(view(lost, "g0").points[otherOf(mover)]).toBe(1);
  });

  it("ends the match when a guest has won 2 rounds, never tying", () => {
    let s = start();
    for (let round = 1; round <= 2; round++) {
      const chooser = view(s, "g0").chooser!;
      // The chooser always hands over the first turn, and so loses on the clock if the other lets it run out.
      s = ok(s, { type: "chooseFirst", first: "me" }, chooser);
      const loser = chooser;
      s = weave.tick(s, view(s, "g0").deadline!);
      if (round === 1) expect(view(s, "g0").chooser).toBe(loser);
    }
    const result = weave.result(s);
    const winner = view(s, "g0").points.g0 === 2 ? "g0" : "g1";
    expect(result).toEqual([[winner], [winner === "g0" ? "g1" : "g0"]]);
    expect(view(s, "g0")).toMatchObject({ step: "done", mover: null, chooser: null, deadline: null });
    expect(weave.nextDeadline(s)).toBeNull();
  });

  it("goes to a third round when each guest has won one", () => {
    // Round 1: the chooser (c) loses; round 2: c again chooses, so the other loses.
    let s = start();
    const c = view(s, "g0").chooser!;
    s = weave.tick(ok(s, { type: "chooseFirst", first: "me" }, c), T0 + secs(300)); // c's turn runs out
    expect(view(s, "g0")).toMatchObject({ round: 2, chooser: c });
    s = weave.tick(ok(s, { type: "chooseFirst", first: "you" }, c, T0 + secs(301)), T0 + secs(301) + secs(180)); // the other's runs out
    expect(view(s, "g0")).toMatchObject({ round: 3, step: "choose", points: { g0: 1, g1: 1 }, chooser: otherOf(c) });
    expect(weave.result(s)).toBeNull();
  });

  it("makes the previous round's loser the chooser, and lets a timed-out chooser go first and lose again", () => {
    let s = start();
    const c = view(s, "g0").chooser!;
    s = weave.tick(s, T0 + secs(60)); // c didn't choose, so goes first
    expect(view(s, "g0")).toMatchObject({ step: "turns", mover: c });
    s = weave.tick(s, view(s, "g0").deadline!); // and doesn't place
    expect(view(s, "g0").chooser).toBe(c);
  });
});

describe("No board repeats within a match", () => {
  it("draws a board from the seed that no earlier round used", () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        let s = start(seed);
        const seen = [view(s, "g0").board.id];
        while (!weave.result(s)) {
          const chooser = view(s, "g0").chooser!;
          s = ok(s, { type: "chooseFirst", first: "me" }, chooser);
          s = weave.tick(s, view(s, "g0").deadline!);
          if (!weave.result(s)) seen.push(view(s, "g0").board.id);
        }
        expect(new Set(seen).size).toBe(seen.length);
        expect(seen.every((id) => THE_WEAVE.boards.some((b) => b.id === id))).toBe(true);
      }),
    );
  });

  it("draws different boards for different seeds", () => {
    expect(new Set([...Array(30).keys()].map((seed) => view(start(seed), "g0").board.id)).size).toBeGreaterThan(1);
  });
});

describe("What each guest sees", () => {
  it("shows both guests the same board and the same confirmed Threads, and nothing else", () => {
    const { s } = afterTwoTurns(start());
    expect(view(s, "g0").threads).toEqual(view(s, "g1").threads);
    expect(JSON.stringify(weave.viewFor(s, "g1"))).not.toContain("seed");
  });

  it("leaks no pending Thread: a refused placement changes nothing the opponent sees", () => {
    fc.assert(
      fc.property(fc.integer({ min: -3, max: 130 }), fc.string({ maxLength: 2 }), fc.string({ maxLength: 2 }), (cell, colour, other) => {
        const { s, mover } = chosenFirstMover(start(3));
        const before = JSON.stringify(view(s, otherOf(mover)));
        const r = weave.apply(s, { type: "placeThreads", threads: [th(cell, colour), th(cell + 1, other)] }, mover, T0 + 1);
        expect(JSON.stringify(view(s, otherOf(mover)))).toBe(before);
        if (r.ok) expect(view(r.state, otherOf(mover)).threads.length).toBeGreaterThan(0);
      }),
    );
  });

  it("shows the opponent only confirmed Threads, and a placement reveals exactly what was placed", () => {
    const { s, mover } = chosenFirstMover(start());
    const cell = free(s)[3]!;
    const seenBefore = view(s, otherOf(mover)).threads;
    expect(seenBefore).toEqual([]);
    expect(view(ok(s, { type: "placeThreads", threads: [th(cell, "K")] }, mover), otherOf(mover)).threads).toEqual([th(cell, "K")]);
  });
});

describe("The Weave in a game", () => {
  const inGame = (): GameState => {
    const base = must(must(foyerWith(2), { type: "start", guest: "g0" }, 0), { type: "endGame", guest: "g0" }, 0);
    const run = weave.start(THE_WEAVE, G, 11, 0).state;
    return { ...base, phase: "match", deadline: weave.nextDeadline(run), match: { def: THE_WEAVE, state: run, intro: null }, series: { taught: [], wins: { g0: 0, g1: 0 }, results: [], played: [], next: null, winner: null, forfeitedBy: null, rematch: [], breakReady: [] } };
  };
  const seen = (s: GameState, g: string) => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match.view as WeaveView;

  it("routes the chooser's choice and a guest's Threads to the match, and sets the game's clock", () => {
    let s = inGame();
    const chooser = seen(s, "g0").chooser!;
    s = must(s, { type: "chooseFirst", guest: chooser, first: "me" } as Action, 10);
    expect(s.deadline).toBe(10 + secs(180));
    const cell = free(s.match!.state as WeaveState)[0]!;
    s = must(s, { type: "placeThreads", guest: chooser, threads: [th(cell, "A")] }, 20);
    expect(seen(s, otherOf(chooser)).threads).toEqual([th(cell, "A")]);
    const r = apply(s, { type: "placeThreads", guest: chooser, threads: [th(cell, "A")] }, 21);
    expect(r).toEqual({ ok: false, reason: "it isn't your turn" });
  });

  it("routes a Knot, the prover's paths and giving up to the match", () => {
    let s = inGame();
    const chooser = seen(s, "g0").chooser!;
    s = must(s, { type: "chooseFirst", guest: chooser, first: "me" } as Action, 10);
    s = must(s, { type: "placeThreads", guest: chooser, threads: [th(free(s.match!.state as WeaveState)[0]!, "A")] }, 20);
    s = must(s, { type: "callKnot", guest: otherOf(chooser) }, 30);
    expect(s.deadline).toBe(30 + secs(300));
    s = must(s, { type: "setPaths", guest: chooser, paths: {} }, 40);
    s = must(s, { type: "giveUp", guest: chooser }, 50);
    expect(seen(s, "g0")).toMatchObject({ round: 2, points: { [otherOf(chooser)]: 1 } });
  });

  it("ends a round at the game's alarm", () => {
    let s = inGame();
    s = must(s, { type: "tick" }, 60_000);
    s = must(s, { type: "tick" }, 60_000 + secs(180));
    expect(seen(s, "g0").round).toBe(2);
  });
});

describe("Calling a Knot and the Unravelling", () => {
  const room: WeaveDef = { ...THE_WEAVE, boards: [{ id: "room", name: "Room", rows: Array(7).fill(".......") }] };
  const sq = (r: number, c: number) => r * 7 + c;
  const rowPath = (r: number, from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => sq(r, from + Math.sign(to - from) * i));
  /** One lone Thread (A) placed by the first mover; the other guest is to move. */
  const afterFirstTurn = () => {
    const { s, mover } = chosenFirstMover(start(7, room));
    return { s: ok(s, { type: "placeThreads", threads: [th(sq(0, 0), "A")] }, mover), first: mover, second: otherOf(mover) };
  };
  const knotted = () => {
    const { s, first, second } = afterFirstTurn();
    return { s: ok(s, { type: "callKnot" }, second, T0 + 10), caller: second, prover: first };
  };

  it("rejects a Knot called before the opponent has moved in the round", () => {
    const { s, mover } = chosenFirstMover(start(7, room));
    expect(refused(s, { type: "callKnot" }, mover)).toBe("the opponent hasn't moved yet");
    expect(refused(s, { type: "callKnot" }, otherOf(mover))).toBe("it isn't your turn");
  });

  it("lets the guest on turn call a Knot once the opponent has moved, giving the other guest 5 minutes to unravel", () => {
    const { s, caller, prover } = knotted();
    expect(view(s, caller)).toMatchObject({ step: "unravel", mover: null, deadline: T0 + 10 + secs(300) });
    expect(view(s, caller).unravel).toMatchObject({ caller, prover, paths: {}, checklist: [{ colour: "A", lone: true, ok: false, reason: "not joined yet" }] });
    expect(weave.nextDeadline(s)).toBe(T0 + 10 + secs(300));
  });

  it("lets only the prover draw, and only during the Unravelling", () => {
    const { s, caller, prover } = knotted();
    expect(refused(s, { type: "setPaths", paths: {} }, caller)).toBe("it isn't your turn");
    expect(refused(s, { type: "placeThreads", threads: [th(sq(3, 3), "B")] }, prover)).toBe("no such step is running");
    expect(refused(afterFirstTurn().s, { type: "setPaths", paths: {} }, prover)).toBe("no such step is running");
    expect(refused(s, { type: "setPaths", paths: { A: ["x"] as unknown as number[] } }, prover)).toBe("those paths aren't valid squares");
  });

  it("shows the caller the prover's paths live, with the checklist per colour", () => {
    const { s, caller, prover } = knotted();
    const drawing = ok(s, { type: "setPaths", paths: { A: rowPath(0, 0, 3) } }, prover, T0 + 20);
    expect(view(drawing, caller).unravel).toMatchObject({ paths: { A: rowPath(0, 0, 3) }, checklist: [{ colour: "A", ok: false, reason: "shorter than 6 squares" }] });
    expect(view(drawing, caller).step).toBe("unravel");
    // Redrawing replaces the whole drawing.
    expect(view(ok(drawing, { type: "setPaths", paths: {} }, prover, T0 + 21), caller).unravel!.paths).toEqual({});
  });

  it("ends the Unravelling the moment every pair is joined, and the prover scores", () => {
    const { s, caller, prover } = knotted();
    const proved = ok(s, { type: "setPaths", paths: { A: rowPath(0, 0, 5) } }, prover, T0 + 30);
    const v = view(proved, caller);
    expect(v.points).toEqual({ [prover]: 1, [caller]: 0 });
    expect(v).toMatchObject({ round: 2, step: "choose", chooser: caller, lastRound: { winner: prover, why: "proved" }, unravel: null });
  });

  it("scores the round for the caller when the prover gives up", () => {
    const { s, caller, prover } = knotted();
    expect(refused(s, { type: "giveUp" }, caller)).toBe("it isn't your turn");
    const v = view(ok(s, { type: "giveUp" }, prover, T0 + 30), prover);
    expect(v).toMatchObject({ points: { [caller]: 1, [prover]: 0 }, round: 2, chooser: prover, lastRound: { winner: caller, why: "gave-up" } });
  });

  it("scores the round for the caller when the 5 minutes run out, showing no solution or paths afterwards", () => {
    const { s, caller, prover } = knotted();
    const drawing = ok(s, { type: "setPaths", paths: { A: rowPath(0, 0, 4) } }, prover, T0 + 20);
    expect(weave.tick(drawing, T0 + 10 + secs(300) - 1)).toBe(drawing);
    const lost = weave.tick(drawing, T0 + 10 + secs(300));
    expect(view(lost, caller)).toMatchObject({ points: { [caller]: 1 }, lastRound: { winner: caller, why: "unravel-timeout" }, unravel: null, threads: [] });
    expect(JSON.stringify(view(lost, caller))).not.toContain(JSON.stringify(rowPath(0, 0, 4)));
  });

  it("names a turn's timeout as the reason in the round-end", () => {
    const { s, mover } = chosenFirstMover(start());
    expect(view(weave.tick(s, view(s, "g0").deadline!), "g0").lastRound).toEqual({ winner: otherOf(mover), why: "turn-timeout" });
  });

  it("ends the match at 2 round points, with no solution in the final view", () => {
    let s = start(7, room);
    for (let round = 0; round < 2; round++) {
      const chooser = view(s, "g0").chooser!;
      s = ok(s, { type: "chooseFirst", first: "me" }, chooser);
      s = ok(s, { type: "placeThreads", threads: [th(sq(0, 0), "A")] }, chooser);
      s = ok(s, { type: "callKnot" }, otherOf(chooser));
      // The caller loses the round by proving: here the prover (the chooser) gives up, so the caller scores.
      s = ok(s, { type: "giveUp" }, chooser);
      // The room has one board, so later rounds reuse it.
    }
    const v = view(s, "g0");
    const wonBy = v.points.g0 === 2 ? "g0" : "g1";
    expect(weave.result(s)).toEqual([[wonBy], [wonBy === "g0" ? "g1" : "g0"]]);
    expect(v).toMatchObject({ step: "done", deadline: null, unravel: null });
  });
});
