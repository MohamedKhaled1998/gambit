import { describe, expect, it } from "vitest";
import {
  actBetting, bettingDeadline, bettingPresence, firstToAct, foldAtOnce, openBetting, openRound, putIn, tickBetting, type BettingAction, type BettingState,
} from "../../src/engine/betting";

const S = { minimumBet: [1, 2], raises: 4, turnMs: 20_000 };
const seats = ["ana", "ben"];
const open = (stacks = { ana: 59, ben: 59 }, first = "ana", now = 0) => openBetting(S, seats, stacks, first, () => true, now);
const act = (s: BettingState, guest: string, action: BettingAction, now = 0) => {
  const r = actBetting(s, guest, action, now);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const reason = (s: BettingState, guest: string, action: BettingAction) => {
  const r = actBetting(s, guest, action, 0);
  return r.ok ? null : r.reason;
};

describe("the shared betting", () => {
  it("fixes the cap at the smaller stack after the ante", () => {
    expect(open({ ana: 59, ben: 20 }).cap).toBe(20);
  });

  it("lets the guest who acts first begin, and nobody else", () => {
    const s = open();
    expect(s.turn?.guest).toBe("ana");
    expect(reason(s, "ben", { type: "bet", to: 1 })).toBe("not your turn");
  });

  it("alternates who acts first by Deal, from a drawn first seat", () => {
    expect(firstToAct(seats, "ana", 0, () => true)).toBe("ana");
    expect(firstToAct(seats, "ana", 1, () => true)).toBe("ben");
    expect(firstToAct(seats, "ana", 2, () => true)).toBe("ana");
    expect(firstToAct(seats, "ben", 1, () => true)).toBe("ana");
  });

  it("allows no checking: the first action is a bet or a fold", () => {
    const s = open();
    expect(reason(s, "ana", { type: "call" })).toBe("no checking: bet or fold");
  });

  it("rejects a bet below the round's minimum, 1 in the first round and 2 in the second", () => {
    expect(reason(open(), "ana", { type: "bet", to: 0 })).toBe("below the minimum bet");
    let s = act(open(), "ana", { type: "bet", to: 1 });
    s = act(s, "ben", { type: "call" });
    s = openRound(s, 0);
    expect(s.round).toBe(1);
    expect(reason(s, "ana", { type: "bet", to: 1 })).toBe("below the minimum bet");
    expect(reason(s, "ana", { type: "bet", to: 2 })).toBeNull();
  });

  it("rejects a bet above the cap, counting the first round in the second", () => {
    expect(reason(open({ ana: 10, ben: 10 }), "ana", { type: "bet", to: 11 })).toBe("above the cap");
    let s = act(open({ ana: 10, ben: 10 }), "ana", { type: "bet", to: 6 });
    s = act(s, "ben", { type: "call" });
    s = openRound(s, 0);
    expect(reason(s, "ana", { type: "bet", to: 5 })).toBe("above the cap");
    expect(reason(s, "ana", { type: "bet", to: 4 })).toBeNull();
  });

  it("lets a guest bet less than the minimum only with the whole of what the cap leaves", () => {
    let s = act(open({ ana: 10, ben: 10 }), "ana", { type: "bet", to: 9 });
    s = act(s, "ben", { type: "call" });
    s = openRound(s, 0);
    expect(reason(s, "ana", { type: "bet", to: 1 })).toBeNull();
  });

  it("makes a raise at least 1 more than the current bet", () => {
    const s = act(open(), "ana", { type: "bet", to: 3 });
    expect(reason(s, "ben", { type: "bet", to: 3 })).toBe("a raise must beat the current bet");
    expect(reason(s, "ben", { type: "bet", to: 4 })).toBeNull();
  });

  it("ends the round once bets are level and both guests have acted", () => {
    let s = act(open(), "ana", { type: "bet", to: 3 });
    s = act(s, "ben", { type: "bet", to: 6 });
    expect(s.status).toBe("betting");
    s = act(s, "ana", { type: "call" });
    expect(s.status).toBe("round over");
    expect(s.turn).toBeNull();
    expect(reason(s, "ben", { type: "fold" })).toBe("the betting round is over");
  });

  it("allows 4 raises a round between both guests, then only a call or fold", () => {
    let s = act(open(), "ana", { type: "bet", to: 1 });
    s = act(s, "ben", { type: "bet", to: 2 });
    s = act(s, "ana", { type: "bet", to: 3 });
    s = act(s, "ben", { type: "bet", to: 4 });
    s = act(s, "ana", { type: "bet", to: 5 });
    expect(s.raises).toBe(4);
    expect(reason(s, "ben", { type: "bet", to: 6 })).toBe("no raises left");
    expect(reason(s, "ben", { type: "call" })).toBeNull();
    expect(reason(s, "ben", { type: "fold" })).toBeNull();
  });

  it("gives the raise allowance back in the second round", () => {
    let s = act(open(), "ana", { type: "bet", to: 1 });
    s = act(s, "ben", { type: "call" });
    expect(openRound(s, 0).raises).toBe(0);
  });

  it("turns the second round's first turn to the guest who acted first", () => {
    let s = act(open(), "ana", { type: "bet", to: 1 });
    s = act(s, "ben", { type: "call" });
    expect(openRound(s, 0).turn?.guest).toBe("ana");
  });

  it("ends the Deal on a fold, giving the pot to the other guest", () => {
    const s = act(open(), "ana", { type: "bet", to: 2 });
    const done = act(s, "ben", { type: "fold" });
    expect(done.status).toBe("won");
    expect(done.winner).toBe("ana");
    expect(done.turn).toBeNull();
  });

  it("totals what each guest has put in across the rounds", () => {
    let s = act(open(), "ana", { type: "bet", to: 3 });
    s = act(s, "ben", { type: "bet", to: 6 });
    s = act(s, "ana", { type: "call" });
    s = openRound(s, 0);
    s = act(s, "ana", { type: "bet", to: 2 });
    s = act(s, "ben", { type: "bet", to: 10 });
    s = act(s, "ana", { type: "call" });
    expect([putIn(s, "ana"), putIn(s, "ben")]).toEqual([16, 16]);
  });

  it("skips a round when the cap is already in", () => {
    let s = act(open({ ana: 10, ben: 10 }), "ana", { type: "bet", to: 10 });
    s = act(s, "ben", { type: "call" });
    expect(openRound(s, 0).status).toBe("round over");
  });

  it("folds a guest who misses their 20 s turn", () => {
    const s = open(undefined, "ana", 1000);
    expect(bettingDeadline(s)).toBe(21_000);
    expect(tickBetting(s, 20_999)).toEqual(s);
    const t = tickBetting(s, 21_000);
    expect(t.status).toBe("won");
    expect(t.winner).toBe("ben");
  });

  it("folds an absent guest's turn after the Grace of 5 s", () => {
    let s = open(undefined, "ana", 0);
    s = bettingPresence(s, "ana", false, 3000);
    expect(bettingDeadline(s)).toBe(8000);
    expect(tickBetting(s, 8000).winner).toBe("ben");
  });

  it("gives the next guest a fresh turn, with the Grace at once if they are away", () => {
    const s = openBetting(S, seats, { ana: 59, ben: 59 }, "ana", (g) => g === "ana", 0);
    const next = act(s, "ana", { type: "bet", to: 1 }, 4000);
    expect(next.turn?.guest).toBe("ben");
    expect(bettingDeadline(next)).toBe(9000);
  });

  it("rotates among any guest list, skipping guests who folded", () => {
    const three = ["a", "b", "c"];
    let s = openBetting(S, three, { a: 59, b: 59, c: 59 }, "a", () => true, 0);
    s = act(s, "a", { type: "bet", to: 1 });
    s = act(s, "b", { type: "fold" });
    expect(s.turn?.guest).toBe("c");
    s = act(s, "c", { type: "call" });
    expect(s.status).toBe("round over");
  });
});

describe("the shared betting, round a table of three", () => {
  const table = ["ana", "ben", "cy"];
  const openThree = () => openBetting(S, table, { ana: 59, ben: 59, cy: 59 }, "ana", () => true, 0);

  it("keeps what a guest bet before folding in the pot when the next round opens", () => {
    let s = act(openThree(), "ana", { type: "bet", to: 1 });
    s = act(s, "ben", { type: "bet", to: 3 });
    s = act(s, "cy", { type: "call" });
    s = act(s, "ana", { type: "fold" });
    expect(s.status).toBe("round over");
    s = openRound(s, 0);
    expect(putIn(s, "ana")).toBe(1);
    expect(putIn(s, "ben")).toBe(3);
  });

  it("drops a guest out of turn at once, their bets staying in, and leaves the turn where it was", () => {
    let s = act(openThree(), "ana", { type: "bet", to: 2 });
    s = foldAtOnce(s, "ana", 5);
    expect(s.inDeal).toEqual(["ben", "cy"]);
    expect(s.turn?.guest).toBe("ben");
    expect(putIn(s, "ana")).toBe(2);
  });

  it("passes on the turn of a guest dropped on their own turn, and ends in a win when one is left", () => {
    let s = foldAtOnce(openThree(), "ana", 5);
    expect(s.turn).toMatchObject({ guest: "ben", endsAt: 5 + 20_000 });
    s = foldAtOnce(s, "cy", 6);
    expect(s).toMatchObject({ status: "won", winner: "ben", turn: null });
  });

  it("ends a round at once when the guests still in are level and have all acted", () => {
    let s = act(openThree(), "ana", { type: "bet", to: 1 });
    s = act(s, "ben", { type: "call" });
    s = foldAtOnce(s, "cy", 3);
    expect(s.status).toBe("round over");
  });
});
