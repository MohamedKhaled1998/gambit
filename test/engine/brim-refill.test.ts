import { describe, expect, it } from "vitest";
import { brim, type BrimAct, type BrimState } from "../../src/engine/brim/brim";
import { BRIM_SETTINGS } from "../../src/engine/brim/deal";
import type { BrimDef, BrimView } from "../../src/shared/types";

const G: [string, string] = ["ana", "ben"];
const T0 = 1_000;

const DEF: BrimDef = {
  id: "the-brim", name: "The Brim", type: "brim", kind: "duel", guestCounts: [2],
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "brim", durationSeconds: 52, script: { en: "Brim." }, captions: { en: [{ startSeconds: 0, endSeconds: 52, text: "Brim." }] } },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIM_SETTINGS,
};

const view = (s: BrimState, g: string) => brim.viewFor(s, g) as BrimView;
const act = (s: BrimState, a: BrimAct, g: string, now: number): BrimState => {
  const r = brim.apply(s, a, g, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const reject = (s: BrimState, a: BrimAct, g: string, now: number) => {
  const r = brim.apply(s, a, g, now);
  if (r.ok) throw new Error("accepted");
  return r.reason;
};
const tick = (s: BrimState) => brim.tick(s, brim.nextDeadline(s)!);
const other = (s: BrimState, g: string) => G.find((x) => x !== g)!;

interface Rig {
  brim?: number;
  /** Each guest's three dealt cards: the first is picked face up, the other two stay face down. */
  hand?: Record<string, number[]>;
  deck?: number[];
}

/** A Deal with both guests picked (card 0 up) and the first betting round bet 1 and called: the first Refill is open at T0 + 4 000. */
function toRefill(seed = 7, rig: Rig = {}): BrimState {
  let s = tick(brim.start(DEF, G, seed, T0).state);
  s = { ...s, brim: rig.brim ?? s.brim, dealt: { ...s.dealt, ...rig.hand }, deck: rig.deck ?? s.deck };
  s = act(act(s, { type: "pick", card: 0 }, "ana", T0 + 3_000), { type: "pick", card: 0 }, "ben", T0 + 3_000);
  const first = view(s, "ana").first;
  s = act(s, { type: "bet", to: 1 }, first, T0 + 4_000);
  return act(s, { type: "call" }, other(s, first), T0 + 4_000);
}

const NOW = T0 + 4_000;
const pour = (s: BrimState, g: string, now = NOW) => act(s, { type: "refill", choice: "pour" }, g, now);
const settle = (s: BrimState, g: string, now = NOW) => act(s, { type: "refill", choice: "settle" }, g, now);
/** Both settle: the second betting round opens (bet 2 and call), then the showdown is up. */
function toShowdown(s: BrimState, now = NOW): BrimState {
  const first = view(s, "ana").first;
  let r = act(s, { type: "bet", to: 2 }, first, now);
  r = act(r, { type: "call" }, other(r, first), now);
  return r;
}

describe("a Refill", () => {
  it("opens as a sealed step of 10 s among guests still in, each choice hidden until revealed", () => {
    const s = toRefill();
    expect(view(s, "ana").step).toBe("refilling");
    expect(view(s, "ana").ready).toEqual({ ready: 0, of: 2 });
    expect(brim.nextDeadline(s)).toBe(NOW + 10_000);
    const p = pour(s, "ana");
    expect(view(p, "ben").ready).toEqual({ ready: 1, of: 2 });
    expect(view(p, "ana").sealed).toBe(true);
    expect(view(p, "ben").sealed).toBe(false);
    expect(view(p, "ben").up.ana).toHaveLength(1);
    expect(view(p, "ben").settled).toEqual([]);
    expect(reject(p, { type: "refill", choice: "settle" }, "ana", NOW)).toBe("you have already submitted");
    expect(reject(p, { type: "refill", choice: "swim" as "pour" }, "ben", NOW)).toBe("no such choice");
  });

  it("reveals the choices together and gives each pourer one face-up card from the deck", () => {
    const s = toRefill(7, { deck: [3, 4, 5, 6, 7] });
    const r = settle(pour(s, "ana"), "ben");
    expect(view(r, "ana").up.ana).toEqual([s.dealt.ana![0], 3]);
    expect(view(r, "ben").up.ben).toEqual([s.dealt.ben![0]]);
    expect(view(r, "ana").settled).toEqual(["ben"]);
    // Only ana still pours: the next Refill is hers alone.
    expect(view(r, "ana").step).toBe("refilling");
    expect(view(r, "ana").ready).toEqual({ ready: 0, of: 1 });
    expect(reject(r, { type: "refill", choice: "pour" }, "ben", NOW)).toBe("no such step is running");
    expect(brim.nextDeadline(r)).toBe(NOW + 10_000);
  });

  it("settles a guest who misses it, at exactly 10 s, and reveals the other's choice", () => {
    const s = pour(toRefill(7, { deck: [3, 4, 5, 6, 7] }), "ana");
    expect(brim.tick(s, NOW + 10_000 - 1)).toBe(s);
    const r = brim.tick(s, NOW + 10_000);
    expect(view(r, "ana").up.ana).toHaveLength(2);
    expect(view(r, "ana").settled).toEqual(["ben"]);
    expect(brim.nextDeadline(r)).toBe(NOW + 20_000);
  });

  it("keeps Refilling until every guest still in has settled, with no limit on cards but the deck", () => {
    let s = toRefill(7, { deck: [1, 1, 1, 1, 1, 1] });
    for (let i = 0; i < 3; i++) s = pour(pour(s, "ana"), "ben");
    // Three Refills of two pourers each, until the deck ran dry: everyone settled, and the second round opened.
    expect(view(s, "ana").up.ana).toHaveLength(4);
    expect(s.deck).toEqual([]);
    expect(view(s, "ana").step).toBe("betting");
  });

  it("lets a spilled goblet keep pouring, showing nothing automatically", () => {
    const s = toRefill(7, { brim: 5, hand: { ana: [7, 6, 5], ben: [1, 1, 1] }, deck: [2, 2, 2] });
    expect(view(s, "ana").mine.up).toEqual([7]);
    const r = pour(pour(s, "ana"), "ben");
    expect(view(r, "ana").step).toBe("refilling");
    expect(view(r, "ben").showdown).toBeNull();
    expect(view(r, "ben").up.ana).toEqual([7, 2]);
  });

  it("deals a short deck in seat order from the guest who acts first, and settles the pourer left without", () => {
    const base = toRefill(7, { deck: [4] });
    const first = view(base, "ana").first;
    const second = other(base, first);
    const r = pour(pour(base, "ana"), "ben");
    expect(view(r, "ana").up[first]).toEqual([base.dealt[first]![0], 4]);
    expect(view(r, "ana").up[second]).toEqual([base.dealt[second]![0]]);
    // The deck is now empty, so everyone settles: no more Refills, the second betting round opens.
    expect(view(r, "ana").settled.sort()).toEqual(["ana", "ben"]);
    expect(view(r, "ana").step).toBe("betting");
  });

  it("settles everyone once the deck is empty, without another Refill", () => {
    const s = toRefill(7, { deck: [] });
    expect(view(s, "ana").step).toBe("betting");
    expect(view(s, "ana").settled.sort()).toEqual(["ana", "ben"]);
  });
});

describe("the second betting round", () => {
  it("opens when every guest still in has settled, from the first guest to act, with a minimum of 2", () => {
    const s = settle(settle(toRefill(), "ana"), "ben");
    const v = view(s, "ana");
    expect(v.step).toBe("betting");
    expect(v.turn).toEqual({ guest: v.first, deadline: NOW + 20_000 });
    expect(v.bets).toEqual({ ana: 0, ben: 0 });
    expect(reject(s, { type: "bet", to: 1 }, v.first, NOW)).toBe("below the minimum bet");
    expect(v.pot).toBe(2 + 2);
    expect(v.raisesLeft).toBe(4);
  });

  it("folding in it hands the pot over at once, with no showdown", () => {
    const s = settle(settle(toRefill(), "ana"), "ben");
    const first = view(s, "ana").first;
    const r = act(act(s, { type: "bet", to: 3 }, first, NOW), { type: "fold" }, other(s, first), NOW);
    expect(view(r, "ana").step).toBe("dealt");
    expect(r.chips[first]).toBe(60 + 1 + 1);
    expect(r.past.at(-1)).toMatchObject({ showdown: false, winners: [first], folded: [other(s, first)] });
  });

  it("is skipped when the cap is already in, though Refills still happen", () => {
    let s = tick(brim.start(DEF, G, 7, T0).state);
    s = act(act(s, { type: "pick", card: 0 }, "ana", T0 + 3_000), { type: "pick", card: 0 }, "ben", T0 + 3_000);
    const first = view(s, "ana").first;
    s = act(s, { type: "bet", to: 59 }, first, NOW);
    s = act(s, { type: "call" }, other(s, first), NOW);
    expect(view(s, "ana").step).toBe("refilling");
    const r = settle(settle(s, "ana"), "ben");
    expect(view(r, "ana").step).toBe("showdown");
    expect(view(r, "ana").turn).toBeNull();
  });
});

describe("the showdown", () => {
  /** Plays to the showdown with the given goblets (the first card of each hand is up) and brim. */
  function showdown(brimValue: number, ana: number[], ben: number[]): BrimState {
    const s = settle(settle(toRefill(7, { brim: brimValue, hand: { ana, ben }, deck: [1, 1, 1] }), "ana"), "ben");
    return toShowdown(s);
  }
  const paid = (s: BrimState) => ({ ana: s.chips.ana, ben: s.chips.ben });
  /** A Deal with a pot of 2 + 2 + 4 = 8 after the antes and bets: 8 - 4 = 4 in each, so winning nets +4 and losing -4. */
  const WIN = { ana: 64, ben: 56 };

  it("shows every goblet whole for 5 s, face-down cards included, with its total", () => {
    const s = showdown(9, [4, 3, 1], [5, 2, -1]);
    const v = view(s, "ana");
    expect(v.step).toBe("showdown");
    expect(v.showdown).toEqual({
      ana: { down: [3, 1], up: [4], total: 8, spilled: false },
      ben: { down: [2, -1], up: [5], total: 6, spilled: false },
    });
    expect(view(s, "ben").showdown).toEqual(v.showdown);
    expect(v.winners).toEqual(["ana"]);
    expect(brim.nextDeadline(s)).toBe(NOW + 5_000);
    expect(brim.tick(s, NOW + 4_999)).toBe(s);
  });

  it("pays the pot to the total closest to the brim, and opens the next Deal", () => {
    const r = tick(showdown(9, [4, 3, 1], [5, 2, -1]));
    expect(paid(r)).toEqual(WIN);
    expect(view(r, "ana").step).toBe("dealt");
    expect(view(r, "ana").deal).toBe(2);
    expect(r.past.at(-1)).toMatchObject({ showdown: true, winners: ["ana"], payouts: { ana: 8 }, totals: { ana: 8, ben: 6 }, spilled: [], pot: 8, brim: 9 });
    expect(brim.nextDeadline(r)).toBe(NOW + 5_000 + 3_000);
  });

  it("makes a goblet over the brim spill and lose to every goblet that didn't", () => {
    const r = tick(showdown(9, [7, 6, 1], [2, 1, 1]));
    expect(r.past.at(-1)).toMatchObject({ winners: ["ben"], spilled: ["ana"] });
    expect(view(showdown(9, [7, 6, 1], [2, 1, 1]), "ben").showdown!.ana!.spilled).toBe(true);
    expect(paid(r)).toEqual({ ana: 56, ben: 64 });
  });

  it("doesn't spill a goblet exactly at the brim", () => {
    const r = tick(showdown(9, [4, 3, 2], [2, 1, 1]));
    expect(r.past.at(-1)).toMatchObject({ winners: ["ana"], spilled: [] });
  });

  it("breaks equal totals by more cards, from the pours", () => {
    // Ana 2+2+1 and a poured 1 = 6 with four cards; Ben 3+2+1 = 6 with three.
    let t = toRefill(7, { brim: 9, hand: { ana: [2, 2, 1], ben: [3, 2, 1] }, deck: [1, 5] });
    t = settle(pour(t, "ana"), "ben");
    t = settle(t, "ana");
    const r = tick(toShowdown(t));
    expect(r.past.at(-1)).toMatchObject({ winners: ["ana"], totals: { ana: 6, ben: 6 } });
    expect(paid(r)).toEqual(WIN);
  });

  it("prefers the closer total over more cards", () => {
    // Ana pours a -1 to 4 with four cards; Ben stays on 6 with three: Ben is closer to 9.
    let t = toRefill(7, { brim: 9, hand: { ana: [2, 2, 1], ben: [3, 2, 1] }, deck: [-1, 5] });
    t = settle(pour(t, "ana"), "ben");
    t = settle(t, "ana");
    const r = tick(toShowdown(t));
    expect(r.past.at(-1)).toMatchObject({ winners: ["ben"], totals: { ana: 4, ben: 6 } });
  });

  it("splits the pot between goblets level on total and on cards", () => {
    const r = tick(showdown(9, [4, 3, 1], [4, 3, 1]));
    expect(r.past.at(-1)).toMatchObject({ pot: 8, payouts: { ana: 4, ben: 4 } });
    expect(r.past.at(-1)!.winners.sort()).toEqual(["ana", "ben"]);
    expect(paid(r)).toEqual({ ana: 60, ben: 60 });
  });

  it("splits the pot when every goblet spilled", () => {
    const r = tick(showdown(5, [7, 6, 1], [6, 5, 4]));
    expect(r.past.at(-1)).toMatchObject({ spilled: ["ana", "ben"], pot: 8, payouts: { ana: 4, ben: 4 } });
    expect(r.past.at(-1)!.winners.sort()).toEqual(["ana", "ben"]);
    expect(paid(r)).toEqual({ ana: 60, ben: 60 });
  });

  it("counts negative totals, and a goblet below 0 is not spilled", () => {
    // Ana: -1 + -1 + -1 = -3; Ben: 2 + 1 + 1 = 4 -> Ben is closer to 9.
    const r = tick(showdown(9, [-1, -1, -1], [2, 1, 1]));
    expect(r.past.at(-1)).toMatchObject({ totals: { ana: -3, ben: 4 }, spilled: [], winners: ["ben"] });
    // Negative against negative: the nearer to the brim is the higher.
    const q = tick(showdown(5, [-1, -1, -1], [-1, -1, 1]));
    expect(q.past.at(-1)).toMatchObject({ totals: { ana: -3, ben: -1 }, winners: ["ben"] });
  });

  it("shows only its goblets once the next Deal is up, keeping the pot from the old Deal out of the view", () => {
    const r = tick(showdown(9, [4, 3, 1], [5, 2, -1]));
    expect(view(r, "ana").showdown).toBeNull();
    expect(view(r, "ana").up).toEqual({ ana: [], ben: [] });
    expect(view(r, "ana").pot).toBe(2);
  });

  it("plays whole Deals on the clock alone, Refills settling and showdowns paying out", () => {
    let s = brim.start(DEF, G, 11, T0).state;
    for (let i = 0; i < 500 && brim.nextDeadline(s) !== null; i++) s = tick(s);
    expect(view(s, "ana").step).toBe("ended");
    expect(view(s, "ana").stacks.ana! + view(s, "ana").stacks.ben!).toBe(120);
  });
});
