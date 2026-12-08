import { describe, expect, it } from "vitest";
import { THE_CIPHER } from "../../src/content/library";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { THE_WEAVE } from "../../src/content/weave";
import type { CipherState } from "../../src/engine/cipher/cipher";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { QuadrilleState } from "../../src/engine/quadrille/quadrille";
import type { WeaveState } from "../../src/engine/weave/weave";
import type { CipherDef, CipherUnmasking, QuadrilleDef, QuadrilleUnmasking, WeaveDef, WeaveUnmasking } from "../../src/shared/types";

const G: [string, string] = ["g0", "g1"];
const cipher = MATCH_TYPES.cipher as unknown as MatchType<CipherDef, CipherState>;
const weave = MATCH_TYPES.weave as unknown as MatchType<WeaveDef, WeaveState>;
const quadrille = MATCH_TYPES.quadrille as unknown as MatchType<QuadrilleDef, QuadrilleState>;

describe("The Cipher's unmasking", () => {
  /** Both secrets set by the clock, then each turn's guesses from `turns` (a guest's tiles, or "secret:g0" / "secret:g1"). */
  const play = (turns: Record<string, string[] | "secret:g0" | "secret:g1">[]) => {
    let s = cipher.start(THE_CIPHER, G, 5, 0).state;
    s = cipher.tick(s, cipher.nextDeadline(s)!);
    const at = cipher.nextDeadline(s)! - 1;
    for (const turn of turns) {
      for (const g of G) {
        const guess = turn[g]!;
        const tiles = guess === "secret:g0" ? s.secrets.g0! : guess === "secret:g1" ? s.secrets.g1! : guess;
        const r = cipher.apply(s, { type: "submitGuess", tiles }, g, at);
        if (!r.ok) throw new Error(r.reason);
        s = r.state;
      }
    }
    return s;
  };
  const wrong = Array(9).fill("0");

  it("is nothing while the match is running", () => {
    expect(cipher.unmasking(play([]))).toBeNull();
  });

  it("shows both secrets, the winning guess and each guest's closest guess, with clues", () => {
    const s = play([{ g0: wrong, g1: wrong }, { g0: "secret:g1", g1: wrong }]);
    const u = cipher.unmasking(s) as CipherUnmasking;
    expect(u.secrets).toEqual({ g0: s.secrets.g0, g1: s.secrets.g1 });
    expect(u.winning).toHaveLength(1);
    expect(u.winning[0]).toMatchObject({ guest: "g0", turn: 2, row: { tiles: s.secrets.g1 } });
    expect(u.winning[0]!.row.clues.every((c) => c === "green")).toBe(true);
    expect(u.closest.g0).toEqual(u.winning[0]);
    expect(u.closest.g1).toMatchObject({ guest: "g1", row: { tiles: wrong } });
  });

  it("picks the guess with most greens as the closest, the earliest on a level", () => {
    const g0Secret = (s: CipherState) => s.secrets.g0!;
    const probe = play([]);
    const near = [...g0Secret(probe)];
    near[8] = "0";
    const s = play([{ g0: wrong, g1: wrong }, { g0: wrong, g1: near }, { g0: wrong, g1: wrong }, { g0: "secret:g1", g1: wrong }]);
    const u = cipher.unmasking(s) as CipherUnmasking;
    expect(u.closest.g1).toMatchObject({ turn: 2, row: { tiles: near } });
    expect(u.closest.g0).toEqual(u.winning[0]);
  });

  it("shows both winning guesses after a tie, and no closest guess for a guest who never guessed", () => {
    const tie = play([{ g0: "secret:g1", g1: "secret:g0" }]);
    expect((cipher.unmasking(tie) as CipherUnmasking).winning.map((w) => w.guest)).toEqual(["g0", "g1"]);
    let s = play([]);
    // g0 guesses, g1 lets the clock reveal an empty row, then g0 cracks it.
    s = cipher.apply(s, { type: "submitGuess", tiles: wrong }, "g0", cipher.nextDeadline(s)! - 1).ok ? (cipher.apply(s, { type: "submitGuess", tiles: wrong }, "g0", cipher.nextDeadline(s)! - 1) as { state: CipherState }).state : s;
    s = cipher.tick(s, cipher.nextDeadline(s)!);
    const at = cipher.nextDeadline(s)! - 1;
    s = (cipher.apply(s, { type: "submitGuess", tiles: s.secrets.g1! }, "g0", at) as { state: CipherState }).state;
    s = cipher.tick(s, cipher.nextDeadline(s)!);
    const u = cipher.unmasking(s) as CipherUnmasking;
    expect(u.closest.g1).toBeNull();
    expect(u.winning[0]!.guest).toBe("g0");
  });
});

describe("The Weave's unmasking", () => {
  const timeout = (s: WeaveState) => weave.tick(s, weave.nextDeadline(s)!);
  /** The chooser picks "me", then the clock runs the mover's turn out: the other guest scores. Repeats until done. */
  it("is nothing while the match is running", () => {
    expect(weave.unmasking(weave.start(THE_WEAVE, G, 3, 0).state)).toBeNull();
  });

  it("shows the deciding round's board and Threads and who won each round and how", () => {
    let s = weave.start(THE_WEAVE, G, 3, 0).state;
    const boards: string[] = [];
    while (!weave.result(s)) {
      boards.push(s.board.id);
      s = timeout(timeout(s));
    }
    const u = weave.unmasking(s) as WeaveUnmasking;
    expect(u.board.id).toBe(boards.at(-1));
    expect(u.threads).toEqual(s.threads);
    expect(u.rounds.map((r) => r.round)).toEqual([1, 2]);
    expect(u.rounds.every((r) => r.why === "turn-timeout")).toBe(true);
    expect(u.rounds.map((r) => r.winner)).toEqual(boards.map(() => (weave.result(s) as { winner: string }).winner));
  });

  it("ends a round of a match saved before rounds were kept", () => {
    const old = weave.start(THE_WEAVE, G, 3, 0).state as Partial<WeaveState>;
    delete old.rounds;
    let s = old as WeaveState;
    while (!weave.result(s)) s = timeout(timeout(s));
    expect((weave.unmasking(s) as WeaveUnmasking).rounds).toHaveLength(2);
  });

  it("shows no solution after a failed Unravelling", () => {
    let s = weave.start(THE_WEAVE, G, 3, 0).state;
    while (!weave.result(s)) {
      s = timeout(s); // the chooser goes first
      const mover = s.mover!;
      const free = [...s.board.rows.join("")].flatMap((ch, i) => (ch === "." ? [i] : []));
      s = (weave.apply(s, { type: "placeThreads", threads: [{ cell: free[0]!, colour: "A" }] }, mover, weave.nextDeadline(s)! - 1) as { state: WeaveState }).state;
      const caller = s.mover!;
      s = (weave.apply(s, { type: "callKnot" }, caller, weave.nextDeadline(s)! - 1) as { state: WeaveState }).state;
      s = timeout(s); // the prover runs out of time
    }
    const u = weave.unmasking(s) as WeaveUnmasking;
    expect(u.rounds.every((r) => r.why === "unravel-timeout")).toBe(true);
    expect(JSON.stringify(u)).not.toMatch(/paths|solution/);
    expect(u.threads).toHaveLength(1);
  });
});

describe("The Quadrille's unmasking", () => {
  const setUp = (s: QuadrilleState, patch: Partial<QuadrilleState>): QuadrilleState => ({ ...structuredClone(s), ...patch });
  const played = () => {
    let s = quadrille.start(THE_QUADRILLE, G, 7, 1_000).state;
    for (const g of G) s = (quadrille.apply(s, { type: "ready" }, g, 1_001) as { state: QuadrilleState }).state;
    return s;
  };
  /** A match one round from won, with the mover's Crown one square from taking the foe's Crown. */
  const lastRound = () => {
    const s0 = played();
    const mover = s0.mover!;
    const foe = mover === "g0" ? "g1" : "g0";
    const s = setUp(s0, {
      points: { [mover]: 1, [foe]: 0 },
      routines: { ...s0.routines, [mover]: ["glide", "turn", "leap", "sweep", "gallop"] },
      pieces: [{ id: "c0", owner: mover, kind: "crown", row: 2, column: 2 }, { id: "c1", owner: foe, kind: "crown", row: 3, column: 2 }],
    });
    return { mover, s: (quadrille.apply(s, { type: "move", piece: "c0", row: 3, column: 2 }, mover, 1_002) as { state: QuadrilleState }).state };
  };

  it("is nothing while the match is running", () => {
    expect(quadrille.unmasking(played())).toBeNull();
  });

  it("shows the winning move, the final position and why the round ended", () => {
    const { mover, s } = lastRound();
    const u = quadrille.unmasking(s) as QuadrilleUnmasking;
    expect(u).toMatchObject({ type: "quadrille", winner: mover, why: "took-crown", move: { guest: mover, piece: "c0", from: { row: 2, column: 2 }, to: { row: 3, column: 2 }, takes: "crown" } });
    expect(u.pieces).toEqual([{ id: "c0", owner: mover, kind: "crown", row: 3, column: 2 }]);
    expect(u.taken[mover]).toEqual(["crown"]);
  });

  it("shows no winning move when the cycle cap ended the round", () => {
    const { s } = lastRound();
    const u = quadrille.unmasking({ ...s, won: { winner: s.outcome && "winner" in s.outcome ? s.outcome.winner : "g0", why: "more-pieces" } }) as QuadrilleUnmasking;
    expect(u).toMatchObject({ why: "more-pieces", move: null });
  });
});
