import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dealCards, MASKED_HAND_SETTINGS } from "../../src/engine/masked-hand/deal";
import { bestHand, compareGuests, HAND_RANKS } from "../../src/engine/masked-hand/hands";

const hand = (hidden: number[], table: number[]) => bestHand(hidden, table);

describe("the Masked Hand's hands", () => {
  it.each([
    ["four of a kind", [4, 4], [4, 4, 1, 9], "four-of-a-kind", [4]],
    ["full house", [4, 4], [4, 9, 9, 1], "full-house", [4, 9]],
    ["straight, named by its top number", [6, 7], [8, 9, 10, 1], "straight", [10]],
    ["three of a kind", [4, 4], [4, 9, 2, 1], "three-of-a-kind", [4]],
    ["two pair", [4, 4], [9, 9, 2, 1], "two-pair", [9, 4]],
    ["pair", [4, 4], [9, 7, 2, 1], "pair", [4]],
    ["high card", [4, 10], [8, 6, 2, 1], "high-card", [10]],
  ] as const)("makes a %s from the best five of six", (_n, h, t, rank, numbers) => {
    const got = hand([...h], [...t]);
    expect(got.rank).toBe(rank);
    expect(got.numbers).toEqual(numbers);
  });

  it("ranks hands from four of a kind down to high card", () => {
    expect([...HAND_RANKS].reverse()[0]).toBe("four-of-a-kind");
    expect(HAND_RANKS).toHaveLength(7);
  });

  it("makes a hand from exactly five cards", () => {
    expect(hand([9, 9], [9, 6, 10])).toMatchObject({ rank: "three-of-a-kind", numbers: [9] });
  });

  it("refuses fewer than five cards", () => {
    expect(() => hand([9, 9], [9, 6])).toThrow();
  });

  it("finds a full house among two triples", () => {
    expect(hand([3, 3], [3, 5, 5, 5])).toMatchObject({ rank: "full-house", numbers: [5, 3] });
  });

  it("finds the best of three pairs", () => {
    expect(hand([3, 3], [9, 9, 6, 6])).toMatchObject({ rank: "two-pair", numbers: [9, 6] });
  });

  it("has no wrap-around straights and no flushes", () => {
    expect(hand([9, 10], [1, 2, 3, 5]).rank).toBe("high-card");
    expect(hand([1, 2], [3, 4, 5, 9]).numbers).toEqual([5]);
  });

  it("takes the highest straight of six in a row", () => {
    expect(hand([5, 6], [7, 8, 9, 10])).toMatchObject({ rank: "straight", numbers: [10] });
  });

  describe("tie-breaks", () => {
    const wins = (a: number[], b: number[], table: number[]) =>
      Math.sign(compareGuests({ hidden: a, table }, { hidden: b, table }));

    it("ranks a higher rank first", () => expect(wins([4, 4], [9, 10], [4, 2, 6, 1])).toBe(1));
    it("then compares the hand's numbers", () => expect(wins([9, 2], [8, 2], [9, 8, 5, 1])).toBe(1));
    it("compares a full house by its three, then its pair", () => {
      expect(wins([9, 9], [8, 8], [9, 8, 2, 3])).toBe(1);
      expect(wins([3, 3], [2, 2], [9, 9, 9, 7])).toBe(1);
    });
    it("compares two pair by the higher pair, then the lower", () => {
      expect(wins([9, 3], [8, 7], [9, 8, 7, 3])).toBe(1);
      expect(wins([9, 7], [9, 3], [9, 7, 3, 1])).toBe(1);
    });
    it("then the higher hidden card", () => {
      // Both play a pair of 9s; the kickers are decided by the hidden cards.
      expect(wins([8, 1], [7, 6], [9, 9, 2, 3])).toBe(1);
    });
    it("then the other hidden card", () => {
      expect(wins([7, 2], [7, 1], [9, 9, 3, 4])).toBe(1);
      expect(wins([7, 1], [7, 2], [3, 4, 5, 6])).toBe(-1);
    });
    it("then splits", () => {
      expect(wins([10, 3], [3, 10], [5, 5, 7, 7])).toBe(0);
      expect(wins([6, 1], [6, 1], [9, 9, 2, 3])).toBe(0);
      expect(wins([1, 2], [1, 2], [5, 5, 7, 7])).toBe(0);
    });
    it("is antisymmetric", () => {
      fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 10 }), { minLength: 8, maxLength: 8 }), (c) => {
        const a = { hidden: c.slice(0, 2), table: c.slice(4) };
        const b = { hidden: c.slice(2, 4), table: c.slice(4) };
        expect(Math.sign(compareGuests(a, b)) + 0).toBe(-Math.sign(compareGuests(b, a)) + 0);
      }));
    });
  });
});

describe("dealing the Masked Hand", () => {
  const deal = (seed: number) => dealCards(MASKED_HAND_SETTINGS, 2, seed);

  it("deals two hidden cards each and four table cards from the seed", () => {
    const d = deal(7);
    expect(d.hidden.map((h) => h.length)).toEqual([2, 2]);
    expect(d.table).toHaveLength(4);
    expect(deal(7)).toEqual(d);
    expect(deal(8)).not.toEqual(d);
  });

  it("never deals more than four of a number, from 1 to 10", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), (seed) => {
      const d = deal(seed);
      const all = [...d.hidden.flat(), ...d.table];
      for (const c of all) expect(c >= 1 && c <= 10).toBe(true);
      for (let n = 1; n <= 10; n++) expect(all.filter((c) => c === n).length).toBeLessThanOrEqual(4);
    }));
  });

  it("follows the settings: a variant deck and table need no code change", () => {
    const d = dealCards({ ...MASKED_HAND_SETTINGS, numbers: 6, copies: 2, tableCards: [1, 1, 1] }, 2, 3);
    expect(d.table).toHaveLength(3);
    expect([...d.hidden.flat(), ...d.table].every((c) => c >= 1 && c <= 6)).toBe(true);
  });
});
