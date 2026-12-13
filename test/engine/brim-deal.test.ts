import fc from "fast-check";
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
const start = (seed = 7, def: BrimDef = DEF) => brim.start(def, G, seed, T0).state;
/** Past the 3 s the Deal and brim are shown: the Pick is open. */
const toPick = (s: BrimState) => tick(s);
/** Both guests pick their first card: the Pick reveals and the first betting round opens. */
const toBetting = (s: BrimState, now = T0 + 3_000) => act(act(toPick(s), { type: "pick", card: 0 }, G[0], now), { type: "pick", card: 0 }, G[1], now);

describe("a Deal of the Brim", () => {
  it("shows the brim and deals each guest three face-down cards, anted, for 3 s", () => {
    const s = start();
    for (const g of G) {
      const v = view(s, g);
      expect(v.step).toBe("dealt");
      expect(v.deal).toBe(1);
      expect(v.brim).toBeGreaterThanOrEqual(5);
      expect(v.brim).toBeLessThanOrEqual(12);
      expect(v.mine.down).toHaveLength(3);
      expect(v.mine.up).toEqual([]);
      expect(v.stacks).toEqual({ ana: 59, ben: 59 });
      expect(v.pot).toBe(2);
      expect(v.up).toEqual({ ana: [], ben: [] });
    }
    expect(brim.nextDeadline(s)).toBe(T0 + 3_000);
  });

  it("deals the same Deal from the same seed, and another from another", () => {
    expect(view(start(7), "ana")).toEqual(view(start(7), "ana"));
    const hands = new Set([1, 2, 3, 4, 5, 6].map((seed) => JSON.stringify([view(start(seed), "ana").brim, view(start(seed), "ana").mine.down])));
    expect(hands.size).toBeGreaterThan(1);
  });

  it("draws the first guest from the seed, then alternates each Deal", () => {
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => view(start(seed), "ana").first));
    expect(firsts).toEqual(new Set(G));
    const s = start(7);
    const first = view(s, "ana").first;
    const other = G.find((g) => g !== first)!;
    // Deal 1 ends as soon as the first to act folds; Deal 2 starts with the other.
    const folded = foldFirst(s);
    expect(view(folded, "ana").deal).toBe(2);
    expect(view(folded, "ana").first).toBe(other);
    expect(view(foldFirst(folded), "ana").first).toBe(first);
  });

  it("deals a fresh brim and deck every Deal", () => {
    const s = start(7);
    const next = foldFirst(s);
    expect(next.deck.length + 6).toBe(35);
    expect(next.dealIndex).toBe(1);
  });

  it("every brim is 5 to 12 and every Deal starts from the full 35-card deck", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), (seed) => {
        let s = start(seed);
        for (let deal = 0; deal < 3; deal++) {
          expect(s.brim).toBeGreaterThanOrEqual(5);
          expect(s.brim).toBeLessThanOrEqual(12);
          const all = [...s.deck, ...Object.values(s.dealt).flat()].sort((a, b) => a - b);
          expect(all).toEqual([...Array(7).fill(-1), ...Array(7).fill(1), ...Array(6).fill(2), ...Array(5).fill(3), ...Array(4).fill(4), ...Array(3).fill(5), ...Array(2).fill(6), 7]);
          s = foldFirst(s);
        }
      }),
    );
  });
});

describe("the Pick", () => {
  it("opens when the Deal has been shown, counting ready guests", () => {
    const s = start();
    expect(brim.tick(s, T0 + 2_999)).toBe(s);
    const p = toPick(s);
    expect(view(p, "ana").step).toBe("picking");
    expect(view(p, "ana").ready).toEqual({ ready: 0, of: 2 });
    expect(brim.nextDeadline(p)).toBe(T0 + 3_000 + 15_000);
  });

  it("is final once made, and keeps the pick hidden until both have picked", () => {
    const p = act(toPick(start()), { type: "pick", card: 2 }, "ana", T0 + 4_000);
    expect(view(p, "ana").ready).toEqual({ ready: 1, of: 2 });
    expect(view(p, "ana").sealed).toBe(true);
    expect(view(p, "ben").sealed).toBe(false);
    expect(view(p, "ben").up).toEqual({ ana: [], ben: [] });
    expect(view(p, "ana").mine.up).toEqual([]);
    expect(reject(p, { type: "pick", card: 0 }, "ana", T0 + 5_000)).toBe("you have already submitted");
  });

  it("reveals every pick together once both have picked, and opens the first betting round", () => {
    const s = toPick(start());
    const dealt = s.dealt;
    const r = act(act(s, { type: "pick", card: 2 }, "ana", T0 + 4_000), { type: "pick", card: 1 }, "ben", T0 + 5_000);
    const v = view(r, "ana");
    expect(v.step).toBe("betting");
    expect(v.up).toEqual({ ana: [dealt.ana![2]], ben: [dealt.ben![1]] });
    expect(v.mine.up).toEqual([dealt.ana![2]]);
    expect(v.mine.down).toEqual([dealt.ana![0], dealt.ana![1]]);
    expect(view(r, "ben").mine.down).toEqual([dealt.ben![0], dealt.ben![2]]);
    expect(v.turn).toEqual({ guest: v.first, deadline: T0 + 5_000 + 20_000 });
  });

  it("turns up the first card dealt for a guest who misses it, at exactly 15 s", () => {
    const s = act(toPick(start()), { type: "pick", card: 2 }, "ben", T0 + 4_000);
    const deadline = T0 + 3_000 + 15_000;
    expect(brim.tick(s, deadline - 1)).toBe(s);
    const r = brim.tick(s, deadline);
    expect(view(r, "ana").up).toEqual({ ana: [s.dealt.ana![0]], ben: [s.dealt.ben![2]] });
    expect(view(r, "ana").step).toBe("betting");
    expect(view(r, "ana").turn!.deadline).toBe(deadline + 20_000);
  });

  it("turns up the first card dealt for both when neither picks", () => {
    const s = toPick(start());
    const r = tick(s);
    expect(view(r, "ana").up).toEqual({ ana: [s.dealt.ana![0]], ben: [s.dealt.ben![0]] });
  });

  it("refuses a card that isn't one of the three, and a pick out of step", () => {
    const p = toPick(start());
    expect(reject(p, { type: "pick", card: 3 }, "ana", T0 + 4_000)).toBe("no such card");
    expect(reject(p, { type: "pick", card: -1 }, "ana", T0 + 4_000)).toBe("no such card");
    expect(reject(p, { type: "pick", card: 0.5 }, "ana", T0 + 4_000)).toBe("no such card");
    expect(reject(start(), { type: "pick", card: 0 }, "ana", T0 + 1_000)).toBe("no such step is running");
    expect(reject(toBetting(start()), { type: "pick", card: 0 }, "ana", T0 + 4_000)).toBe("no such step is running");
    expect(reject(p, { type: "bet", to: 1 }, "ana", T0 + 4_000)).toBe("no such step is running");
  });

  it("never lets a guest's view show a rival's face-down cards or pending pick", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }), fc.constantFrom(-1, 1, 3, 7), (pickIndex, other, card) => {
        const s = act(toPick(start()), { type: "pick", card: pickIndex }, "ana", T0 + 4_000);
        const changed: BrimState = { ...s, dealt: { ...s.dealt, ana: s.dealt.ana!.map((c, i) => (i === other ? card : c)) }, down: { ...s.down, ana: s.down.ana!.map((c, i) => (i === other ? card : c)) } };
        expect(view(changed, "ben")).toEqual(view(s, "ben"));
        const otherPick = act(toPick(start()), { type: "pick", card: (pickIndex + 1) % 3 }, "ana", T0 + 4_000);
        expect(view(otherPick, "ben")).toEqual(view(s, "ben"));
      }),
    );
  });
});

describe("the first betting round", () => {
  const first = (s: BrimState) => view(s, "ana").first;
  const second = (s: BrimState) => G.find((g) => g !== first(s))!;

  it("starts with the guest who acts first, under the minimum bet of 1 and the cap", () => {
    const s = toBetting(start());
    const v = view(s, "ana");
    expect(v.turn!.guest).toBe(first(s));
    expect(v.cap).toBe(59);
    expect(reject(s, { type: "call" }, first(s), T0 + 4_000)).toBe("no checking: bet or fold");
    expect(reject(s, { type: "bet", to: 0 }, first(s), T0 + 4_000)).toBe("below the minimum bet");
    expect(reject(s, { type: "bet", to: 60 }, first(s), T0 + 4_000)).toBe("above the cap");
    expect(reject(s, { type: "bet", to: 1 }, second(s), T0 + 4_000)).toBe("it isn't your turn");
  });

  it("takes bets and raises in turn, 4 raises in all, and shows bets, pot and stacks", () => {
    let s = toBetting(start());
    const now = T0 + 4_000;
    s = act(s, { type: "bet", to: 3 }, first(s), now);
    expect(view(s, "ben").bets[first(s)]).toBe(3);
    expect(view(s, "ben").pot).toBe(2 + 3);
    expect(view(s, "ben").stacks[first(s)]).toBe(60 - 1 - 3);
    expect(view(s, "ben").turn!.guest).toBe(second(s));
    s = act(s, { type: "bet", to: 4 }, second(s), now);
    s = act(s, { type: "bet", to: 5 }, first(s), now);
    s = act(s, { type: "bet", to: 6 }, second(s), now);
    s = act(s, { type: "bet", to: 7 }, first(s), now);
    expect(view(s, "ana").raisesLeft).toBe(0);
    expect(reject(s, { type: "bet", to: 8 }, second(s), now)).toBe("no raises left");
  });

  it("ends the round when bets are level, ready for the Refills", () => {
    let s = toBetting(start());
    s = act(s, { type: "bet", to: 3 }, first(s), T0 + 4_000);
    s = act(s, { type: "call" }, second(s), T0 + 5_000);
    const v = view(s, "ana");
    expect(v.step).toBe("refilling");
    expect(v.turn).toBeNull();
    expect(v.pot).toBe(2 + 6);
    expect(v.folded).toEqual([]);
    expect(brim.nextDeadline(s)).toBe(T0 + 5_000 + 10_000);
  });

  it("gives the pot to the last guest in at once when the other folds, with no Refills or showdown, and opens the next Deal", () => {
    let s = toBetting(start());
    const [winner, loser] = [first(s), second(s)];
    s = act(s, { type: "bet", to: 5 }, winner, T0 + 4_000);
    s = act(s, { type: "fold" }, loser, T0 + 5_000);
    const v = view(s, "ana");
    expect(v.step).toBe("dealt");
    expect(v.deal).toBe(2);
    // Deal 1 settled: the winner is up the loser's ante, the loser down it.
    expect(s.chips).toEqual({ [winner]: 61, [loser]: 59 });
    expect(s.past.at(-1)).toMatchObject({ winners: [winner], folded: [loser], pot: 7 });
    expect(brim.nextDeadline(s)).toBe(T0 + 5_000 + 3_000);
  });

  it("folds a guest who misses their 20 s turn, at exactly the deadline, and pays the other", () => {
    const s = toBetting(start());
    const deadline = T0 + 3_000 + 20_000;
    expect(brim.tick(s, deadline - 1)).toBe(s);
    const r = brim.tick(s, deadline);
    expect(view(r, "ana").deal).toBe(2);
    expect(r.chips).toEqual({ [second(s)]: 61, [first(s)]: 59 });
  });

  it("settles whole Deals on the clock alone, a missed turn at a time", () => {
    let s = start();
    for (let i = 0; i < 100 && brim.nextDeadline(s) !== null; i++) s = tick(s);
    expect(view(s, "ana").step).toBe("ended");
    expect(view(s, "ana").deal).toBe(7);
    expect(view(s, "ana").stacks.ana! + view(s, "ana").stacks.ben!).toBe(120);
  });
});

/** The guest who acts first folds at once (after the Pick): the other takes the pot and the next Deal opens. */
function foldFirst(s: BrimState): BrimState {
  const b = toBetting(s, brim.nextDeadline(s)!);
  return act(b, { type: "fold" }, view(b, "ana").turn!.guest, brim.nextDeadline(b)! - 1);
}
