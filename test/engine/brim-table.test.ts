import { describe, expect, it } from "vitest";
import { brim, type BrimAct, type BrimState } from "../../src/engine/brim/brim";
import { BRIM_SETTINGS, BRIMMING_TABLE_SETTINGS } from "../../src/engine/brim/deal";
import type { BrimDef, BrimUnmasking, BrimView } from "../../src/shared/types";

const T0 = 1_000;
const NAMES = ["ana", "ben", "cy", "dee", "eli", "fay"];
const seats = (n: number) => NAMES.slice(0, n);

const COMMON = {
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "brim", durationSeconds: 52, script: { en: "Brim." }, captions: { en: [{ startSeconds: 0, endSeconds: 52, text: "Brim." }] } },
  thinkSeconds: { first: 120, later: 30 },
};
const DEF: BrimDef = { id: "the-brimming-table", name: "The Brimming Table", type: "brim", kind: "salon", guestCounts: [3, 4, 5, 6], ...COMMON, ...BRIMMING_TABLE_SETTINGS };
const DUEL: BrimDef = { id: "the-brim", name: "The Brim", type: "brim", kind: "duel", guestCounts: [2], ...COMMON, ...BRIM_SETTINGS };

const view = (s: BrimState, g: string) => brim.viewFor(s, g) as BrimView;
const act = (s: BrimState, a: BrimAct, g: string, now: number): BrimState => {
  const r = brim.apply(s, a, g, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const tick = (s: BrimState) => brim.tick(s, brim.nextDeadline(s)!);
const start = (n: number, seed = 7) => brim.start(DEF, seats(n), seed, T0).state;
const away = (s: BrimState, g: string, now = T0) => brim.presence(s, g, false, now);

/** Every present guest at the table picks card 0 at `now`; the first betting round opens. */
function toBetting(s: BrimState, now = T0 + 3_000): BrimState {
  s = brim.tick(s, now);
  for (const g of s.atTable) if (s.here[g]) s = act(s, { type: "pick", card: 0 }, g, now);
  return s;
}
const turnOf = (s: BrimState) => s.betting!.turn!.guest;
/** The first actor bets `to`; everyone else in calls. */
function betAndCall(s: BrimState, to: number, now: number): BrimState {
  s = act(s, { type: "bet", to }, turnOf(s), now);
  while (s.step === "betting") s = act(s, { type: "call" }, turnOf(s), now);
  return s;
}
/** Everyone still in settles. */
function settleAll(s: BrimState, now: number): BrimState {
  for (const g of s.refill!.guests) if (s.refill!.here[g]) s = act(s, { type: "refill", choice: "settle" }, g, now);
  return s;
}
/** Folds round the table, each guest just before their turn runs out, until the Deal is over. */
function foldAround(s: BrimState): BrimState {
  const deal = s.dealIndex;
  while (s.step === "betting" && s.dealIndex === deal) s = act(s, { type: "fold" }, turnOf(s), brim.nextDeadline(s)! - 1);
  return s;
}
const rig = (s: BrimState, brimValue: number, goblets: Record<string, { down: number[]; up: number[] }>): BrimState => ({
  ...s,
  brim: brimValue,
  down: Object.fromEntries(Object.entries(goblets).map(([g, c]) => [g, c.down])),
  up: Object.fromEntries(Object.entries(goblets).map(([g, c]) => [g, c.up])),
});

describe("The Brimming Table's seats", () => {
  it("deals every guest in, the first seat acting first in Deal 1 and the next guest at the table acting first in each Deal after", () => {
    for (const n of [3, 4, 5, 6]) {
      let s = start(n);
      expect(s.def.deals).toBe(8);
      expect(Object.keys(s.dealt)).toEqual(seats(n));
      expect(view(s, "ana").first).toBe("ana");
      for (let deal = 1; deal <= n + 1; deal++) {
        s = foldAround(toBetting(s, brim.nextDeadline(s)!));
        expect(s.step).toBe("dealt");
        expect(view(s, "ana").first).toBe(seats(n)[deal % n]);
      }
    }
  });

  it("starts only with 3 to 6 guests", () => {
    expect(() => brim.start(DEF, seats(2), 7, T0)).toThrow();
    expect(() => brim.start(DEF, [...seats(6), "gus"], 7, T0)).toThrow();
  });
});

describe("The Brimming Table's cap and pot", () => {
  it("caps the Deal at the smallest stack after the ante among every guest dealt in, an absent guest's included", () => {
    let s = start(4);
    s.chips = { ana: 60, ben: 40, cy: 50, dee: 60 };
    s = away(s, "ben");
    s = toBetting(s);
    expect(view(s, "ana").cap).toBe(39);
    expect(view(s, "ana").pot).toBe(4);
    expect(view(s, "ana").stacks).toMatchObject({ ana: 59, ben: 39 });
  });

  it("gives the odd chips of a split one each in seat order from the guest who acts first", () => {
    for (const [first, lucky] of [["ana", "ana"], ["cy", "cy"], ["dee", "ana"]] as const) {
      let s = start(4);
      s.first = first;
      s = betAndCall(toBetting(s), 1, T0 + 3_000);
      s = betAndCall(settleAll(s, T0 + 3_000), 2, T0 + 3_000);
      expect(s.step).toBe("showdown");
      expect(view(s, "ana").pot).toBe(16);
      s = rig(s, 9, { ana: { down: [3, 3], up: [3] }, ben: { down: [3, 3], up: [3] }, cy: { down: [3, 3], up: [3] }, dee: { down: [9, 9], up: [9] } });
      expect(view(s, "ana").winners).toEqual(["ana", "ben", "cy"]);
      const done = tick(s);
      // each paid 1 + 1 + 2 = 4; three winners share 16: 5 each, the odd chip to the first of them in seat order from `first`
      const chips = Object.fromEntries(seats(4).map((g) => [g, done.chips[g]! - 56]));
      expect(chips).toEqual({ ana: 5, ben: 5, cy: 5, dee: 0, [lucky]: 6 });
    }
  });
});

describe("The Brimming Table's absent guests", () => {
  it("gives an absent guest the 5 s Grace on their betting turn, then folds them", () => {
    let s = start(3);
    s.first = "ben";
    s = toBetting(away(s, "ben"));
    expect(view(s, "ana").turn).toEqual({ guest: "ben", deadline: T0 + 3_000 + 5_000 });
    expect(brim.tick(s, T0 + 7_999)).toBe(s);
    const folded = tick(s);
    expect(view(folded, "ana").folded).toEqual(["ben"]);
    expect(view(folded, "ana").turn).toEqual({ guest: "cy", deadline: T0 + 8_000 + 20_000 });
  });

  it("cuts a turn to the Grace when its guest drops, and restores it when they return", () => {
    let s = toBetting(start(3));
    expect(view(s, "ana").turn!.deadline).toBe(T0 + 23_000);
    s = brim.presence(s, "ana", false, T0 + 5_000);
    expect(view(s, "ana").turn!.deadline).toBe(T0 + 10_000);
    expect(view(s, "ben").absent).toEqual(["ana"]);
    s = brim.presence(s, "ana", true, T0 + 6_000);
    expect(view(s, "ana").turn!.deadline).toBe(T0 + 23_000);
    expect(view(s, "ben").absent).toEqual([]);
  });

  it("closes the Pick once every guest who is here has picked, and turns up an absent guest's first card", () => {
    let s = away(start(3), "ben");
    s = brim.tick(s, T0 + 3_000);
    s = act(s, { type: "pick", card: 2 }, "ana", T0 + 3_000);
    expect(view(s, "ana").step).toBe("picking");
    expect(view(s, "ana").ready).toEqual({ ready: 1, of: 2 });
    s = act(s, { type: "pick", card: 1 }, "cy", T0 + 3_000);
    expect(view(s, "ana").step).toBe("betting");
    expect(s.up.ben).toEqual([s.dealt.ben![0]]);
    expect(s.up.ana).toEqual([s.dealt.ana![2]]);
  });

  it("closes a Refill once every guest who is here has chosen, and settles an absent guest", () => {
    let s = start(3);
    s.chips = { ana: 60, ben: 1, cy: 60 }; // ben's stack is spent by the ante, so the cap leaves no betting
    s = toBetting(away(s, "ben"));
    expect(view(s, "ana").step).toBe("refilling");
    expect(view(s, "ana").ready).toEqual({ ready: 0, of: 2 });
    s = act(s, { type: "refill", choice: "pour" }, "ana", T0 + 3_000);
    s = act(s, { type: "refill", choice: "pour" }, "cy", T0 + 3_000);
    expect(view(s, "cy").settled).toEqual(["ben"]);
    expect(view(s, "cy").up.ana).toHaveLength(2);
    expect(view(s, "cy").up.ben).toHaveLength(1);
  });

  it("keeps an absent guest dealt in, paying the ante, in every Deal", () => {
    let s = start(3);
    s = away(s, "ben");
    s = foldAround(toBetting(s));
    expect(Object.keys(s.dealt)).toEqual(["ana", "ben", "cy"]);
    expect(s.chips.ben).toBeLessThanOrEqual(59);
  });

  it("does nothing for a Duel: no Grace, and presence leaves the state as it was", () => {
    let s = brim.start(DUEL, ["ana", "ben"], 7, T0).state;
    expect(brim.presence(s, "ana", false, T0)).toBe(s);
    s = brim.tick(s, T0 + 3_000);
    s = act(act(s, { type: "pick", card: 0 }, "ana", T0 + 3_000), { type: "pick", card: 0 }, "ben", T0 + 3_000);
    expect(view(s, "ana").turn!.deadline).toBe(T0 + 23_000);
    expect(brim.leave(s, "ana", T0 + 4_000)).toBe(s);
  });
});

describe("The Brimming Table's out guests", () => {
  /** Ana and ben settle round a table where cy has one chip: cy spills at the showdown and can't pay the next ante. */
  function cyGoesOut() {
    let s = start(3);
    s.chips = { ana: 60, ben: 60, cy: 1 };
    s = settleAll(toBetting(s), T0 + 3_000);
    expect(s.step).toBe("showdown");
    s = rig(s, 5, { ana: { down: [2, 1], up: [1] }, ben: { down: [1, 1], up: [1] }, cy: { down: [6, 6], up: [6] } });
    return { s, showdownEnds: brim.nextDeadline(s)! };
  }

  it("shows a guest who can't pay the ante going out for 3 s, then deals the table without them", () => {
    const { s, showdownEnds } = cyGoesOut();
    const shown = tick(s);
    expect(shown.step).toBe("announced");
    expect(view(shown, "ana").step).toBe("announced");
    expect(view(shown, "ana").out).toEqual(["cy"]);
    expect(view(shown, "ana").announced).toEqual(["cy"]);
    expect(brim.nextDeadline(shown)).toBe(showdownEnds + 3_000);
    expect(brim.tick(shown, showdownEnds + 2_999)).toBe(shown);
    const next = tick(shown);
    expect(next.step).toBe("dealt");
    expect(Object.keys(next.dealt)).toEqual(["ana", "ben"]);
    expect(view(next, "cy").out).toEqual(["cy"]);
    expect(view(next, "cy").announced).toBeNull();
    expect(view(next, "ana").first).toBe("ben");
    expect(view(next, "ana").pot).toBe(2);
  });

  it("ends the match once one guest is left at the table, ranking the out guests below them", () => {
    let s = start(3);
    s.chips = { ana: 60, ben: 1, cy: 1 };
    s = settleAll(toBetting(s), T0 + 3_000);
    s = rig(s, 5, { ana: { down: [2, 1], up: [1] }, ben: { down: [6, 6], up: [6] }, cy: { down: [6, 6], up: [6] } });
    s = tick(tick(s));
    expect(s.step).toBe("ended");
    expect(brim.result(s)).toEqual([["ana"], ["ben", "cy"]]);
    const u = brim.unmasking(s) as BrimUnmasking;
    expect(u.out).toEqual([{ guest: "ben", deal: 1 }, { guest: "cy", deal: 1 }]);
    expect(u.winner).toBeNull();
    expect(u.why).toBe("ante");
  });
});

describe("The Brimming Table's ending and Ranking", () => {
  /** Deal 8 of a table already thinned: `out` went out earlier, `chips` are the stacks of the others. */
  function lastDeal(n: number, out: { guest: string; deal: number; chips: number }[], chips: Record<string, number>, first: string): BrimState {
    let s = start(n);
    const gone = out.map((o) => o.guest);
    s.atTable = s.atTable.filter((g) => !gone.includes(g));
    s.out = out;
    s.dealIndex = 7;
    s.dealt = Object.fromEntries(s.atTable.map((g) => [g, s.dealt[g]!]));
    s.down = structuredClone(s.dealt);
    s.up = Object.fromEntries(s.atTable.map((g) => [g, []]));
    s.chips = { ...Object.fromEntries(seats(n).map((g) => [g, 0])), ...chips };
    s.first = first;
    return s;
  }

  it("ends after the 8th Deal, ranking the table by chips with equal chips sharing a place", () => {
    let s = lastDeal(4, [], { ana: 70, ben: 70, cy: 50, dee: 60 }, "cy");
    s = foldAround(toBetting(s)); // cy, dee and ana fold: ben takes the three antes
    expect(s.step).toBe("ended");
    expect(brim.nextDeadline(s)).toBeNull();
    expect(brim.result(s)).toEqual([["ben"], ["ana"], ["dee"], ["cy"]]);
  });

  it("places out guests below the table, last out highest, level in the same Deal by chips at its start, then still level sharing", () => {
    let s = lastDeal(6, [{ guest: "dee", deal: 1, chips: 50 }, { guest: "fay", deal: 1, chips: 30 }, { guest: "eli", deal: 2, chips: 1 }], { ana: 70, ben: 70, cy: 50 }, "cy");
    s = foldAround(toBetting(s));
    expect(brim.result(s)).toEqual([["ben"], ["ana"], ["cy"], ["eli"], ["dee"], ["fay"]]);
    s = lastDeal(6, [{ guest: "dee", deal: 1, chips: 1 }, { guest: "fay", deal: 1, chips: 1 }, { guest: "eli", deal: 1, chips: 1 }], { ana: 70, ben: 70, cy: 50 }, "cy");
    s = foldAround(toBetting(s));
    expect(brim.result(s)!.slice(-1)).toEqual([["dee", "eli", "fay"]]);
  });

  it("places guests who left below everyone, later leavers above earlier ones", () => {
    let s = start(5);
    s = toBetting(s);
    s = brim.leave(s, "ben", T0 + 3_100);
    s = brim.leave(s, "dee", T0 + 3_200);
    s.dealIndex = 7;
    s = foldAround(s);
    expect(s.step).toBe("ended");
    const ranking = brim.result(s)!;
    expect(ranking.slice(-2)).toEqual([["dee"], ["ben"]]);
    expect(ranking.flat()).toHaveLength(5);
  });
});

describe("The Brimming Table's own goblet and raise limit in the view", () => {
  it("gives a guest their own goblet's total and spill, and the round's raise limit, from the engine", () => {
    let s = toBetting(start(3));
    s = rig(s, 5, { ana: { down: [4, 2], up: [1] }, ben: { down: [1, 1], up: [1] }, cy: { down: [1, 1], up: [1] } });
    expect(view(s, "ana").mine).toMatchObject({ total: 7, spilled: true });
    expect(view(s, "ben").mine).toMatchObject({ total: 3, spilled: false });
    expect(view(s, "ben").raises).toBe(4);
  });
});

describe("The Brimming Table's leavers", () => {
  it("folds a guest who leaves at once, their bets staying in the pot, with no Gift of their stack", () => {
    let s = toBetting(start(4));
    s = act(s, { type: "bet", to: 3 }, "ana", T0 + 3_100);
    s = act(s, { type: "call" }, "ben", T0 + 3_100);
    // cy is up; dee leaves out of turn, ben (who bet 3) leaves too
    s = brim.leave(s, "dee", T0 + 3_200);
    expect(view(s, "ana").folded).toEqual(["dee"]);
    expect(view(s, "ana").turn!.guest).toBe("cy");
    s = brim.leave(s, "ben", T0 + 3_300);
    expect(view(s, "ana").folded).toEqual(["ben", "dee"]);
    expect(view(s, "ana").pot).toBe(4 + 3 + 3);
    s = act(s, { type: "call" }, "cy", T0 + 3_400); // cy and ana remain, bets level: the Refill opens
    expect(view(s, "ana").step).toBe("refilling");
    expect(view(s, "ana").ready).toEqual({ ready: 0, of: 2 });
    s = settleAll(s, T0 + 3_500);
    s = betAndCall(s, 2, T0 + 3_600);
    s = tick(s);
    expect(s.step).toBe("dealt");
    expect(s.atTable).toEqual(["ana", "cy"]);
    expect(s.chips.ben).toBe(0);
    expect(s.chips.dee).toBe(0);
    // 240 chips began: ben and dee's stacks left with them, and nothing was handed to anyone
    expect(s.chips.ana! + s.chips.cy!).toBe(240 - (60 - 1 - 3) - (60 - 1));
  });

  it("gives the pot to the last guest in at once when everyone else has left", () => {
    let s = toBetting(start(3));
    s = brim.leave(s, "ben", T0 + 3_100);
    s = brim.leave(s, "cy", T0 + 3_200);
    expect(s.step).toBe("ended"); // Deal 1 closed at the second leave, with one guest left at the table
    expect(s.chips.ana).toBe(62);
    expect(brim.result(s)).toEqual([["ana"], ["cy"], ["ben"]]);
  });

  it("folds a guest who left before betting opened as soon as it opens", () => {
    let s = brim.tick(start(4), T0 + 3_000);
    s = brim.leave(s, "cy", T0 + 3_100);
    s = away(s, "cy", T0 + 3_100);
    for (const g of ["ana", "ben", "dee"]) s = act(s, { type: "pick", card: 0 }, g, T0 + 3_200);
    expect(view(s, "ana").folded).toEqual(["cy"]);
    expect(view(s, "ana").pot).toBe(4);
  });

  it("takes a guest who leaves while the Deal is shown out of the Pick that follows", () => {
    let s = brim.leave(start(4), "cy", T0 + 1_000);
    s = brim.tick(s, T0 + 3_000);
    expect(s.step).toBe("picking");
    expect(view(s, "ana").ready).toEqual({ ready: 0, of: 3 });
    for (const g of ["ana", "ben", "dee"]) s = act(s, { type: "pick", card: 0 }, g, T0 + 3_100);
    expect(view(s, "ana").step).toBe("betting");
    expect(view(s, "ana").folded).toEqual(["cy"]);
  });

  it("folds a guest who leaves during the Pick without making the others wait for them", () => {
    let s = brim.tick(start(4), T0 + 3_000);
    for (const g of ["ana", "ben", "dee"]) s = act(s, { type: "pick", card: 0 }, g, T0 + 3_100);
    expect(view(s, "ana").step).toBe("picking");
    s = brim.leave(s, "cy", T0 + 3_200);
    expect(view(s, "ana").step).toBe("betting");
    expect(view(s, "ana").folded).toEqual(["cy"]);
  });

  it("excludes a guest who leaves during the showdown from its winners, the pot going to a guest still in", () => {
    let s = toBetting(start(3));
    s = betAndCall(s, 2, T0 + 3_100);
    s = settleAll(s, T0 + 3_200);
    s = betAndCall(s, 2, T0 + 3_300);
    expect(s.step).toBe("showdown");
    s = rig(s, 10, { ana: { down: [4, 3], up: [2] }, ben: { down: [1, 1], up: [1] }, cy: { down: [2, 2], up: [1] } });
    s = brim.leave(s, "ana", T0 + 3_400); // ana would have won
    expect(s.step).toBe("showdown");
    expect(Object.keys(view(s, "ben").showdown!)).toEqual(["ben", "cy"]);
    expect(view(s, "ben").winners).toEqual(["cy"]);
    s = tick(s);
    expect(s.past.at(-1)!.winners).toEqual(["cy"]);
    // ana's stack left with them; what ana bet stayed in the pot, and cy took it
    expect(s.chips.ana).toBe(0);
    expect(s.chips.ben! + s.chips.cy!).toBe(120 + 5);
  });

  it("leaves a Duel's state as it was", () => {
    const s = brim.start(DUEL, ["ana", "ben"], 7, T0).state;
    expect(brim.leave(s, "ana", T0)).toBe(s);
  });
});

describe("The Brimming Table's views", () => {
  it("name every seat's stack, bet, face-up cards, folded, settled, out and absent markers in seat order, to guests and onlookers alike", () => {
    for (const n of [3, 4, 5, 6]) {
      const s = away(toBetting(start(n)), seats(n)[n - 1]!, T0 + 3_100);
      for (const who of [...seats(n), "watcher"]) {
        const v = view(s, who);
        for (const record of [v.stacks, v.bets, v.up, v.downs]) expect(Object.keys(record)).toEqual(seats(n));
        expect(v.absent).toEqual([seats(n)[n - 1]]);
        expect(v.out).toEqual([]);
      }
      expect(view(s, "watcher").mine).toEqual({ down: [], up: [], total: 0, spilled: false });
    }
  });
});
