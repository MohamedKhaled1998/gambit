import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkGarland, drawGarland, padFor } from "../../src/engine/lanterns/garland";
import type { LanternsSettings } from "../../src/shared/types";

/** The Lanterns' settings, from match-library.md. */
export const RULES: LanternsSettings = {
  glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
  fortunes: { min: 0, max: 9 },
  copies: 2,
  total: 30,
  buildSeconds: 180,
  playSeconds: 20,
  resultSeconds: 3,
  showings: 7,
};

describe("a Garland is valid only if it keeps every rule", () => {
  it("takes the library's example, 0 1 3 4 5 8 9 = 30", () => {
    expect(checkGarland(RULES, [0, 1, 3, 4, 5, 8, 9])).toEqual({ ok: true });
  });

  const broken: [string, unknown, string][] = [
    ["a Garland that goes down", [0, 1, 3, 2, 5, 8, 9], "goes down"],
    ["a Fortune three times", [1, 1, 1, 2, 3, 4, 5], "too many copies"],
    ["a total over 30", [1, 2, 3, 4, 5, 8, 9], "over the total"],
    ["a Fortune out of range", [0, 1, 2, 3, 4, 5, 10], "out of range"],
    ["a negative Fortune", [-1, 1, 2, 3, 4, 5, 6], "out of range"],
    ["a Fortune that isn't a whole number", [0, 1, 2, 3, 4, 5, 5.5], "out of range"],
    ["six Lanterns", [0, 1, 2, 3, 4, 5], "wrong length"],
    ["eight Lanterns", [0, 0, 1, 1, 2, 2, 3, 3], "wrong length"],
    ["no list at all", "0123456", "wrong length"],
  ];
  for (const [name, garland, code] of broken) {
    it(`rejects ${name} as "${code}"`, () => {
      expect(checkGarland(RULES, garland)).toEqual({ ok: false, code });
    });
  }

  it("allows equal neighbours, a Fortune twice, and exactly 30", () => {
    expect(checkGarland(RULES, [2, 2, 4, 4, 5, 6, 7])).toEqual({ ok: true });
  });
});

describe("the pad greys every Fortune that would break a rule in the chosen Lantern, with its reason", () => {
  const _ = null;
  const reasonsAt = (pending: (number | null)[], lantern: number) => padFor(RULES, pending, lantern).map((c) => (c.ok ? "ok" : c.code));

  it("allows every Fortune that still leaves a valid Garland on an empty one, in the first Lantern", () => {
    // Seven Lanterns at least the first Fortune each, never more than two alike: 0 0 1 1 2 2 3 = 9 at the least, 4 4 5 5 6 6 7 = 37 too much.
    const pad = reasonsAt([_, _, _, _, _, _, _], 0);
    expect(pad.slice(0, 4)).toEqual(["ok", "ok", "ok", "ok"]);
    expect(pad.slice(4)).toEqual(Array(6).fill("no way to stay within the total"));
  });

  it("greys a Fortune below the Lantern to its left", () => {
    expect(reasonsAt([_, 3, _, _, _, _, _], 2).slice(0, 3)).toEqual(Array(3).fill("below the Lantern to its left"));
  });

  it("greys a Fortune above the Lantern to its right, even past an empty one", () => {
    expect(reasonsAt([_, _, _, _, 4, _, _], 2).slice(5)).toEqual(Array(5).fill("above the Lantern to its right"));
  });

  it("greys a Fortune already used twice elsewhere, but not the chosen Lantern's own", () => {
    expect(reasonsAt([1, 1, _, _, _, _, _], 2)[1]).toBe("no copies left");
    expect(reasonsAt([1, 1, _, _, _, _, _], 1)[1]).toBe("ok");
  });

  it("greys a Fortune that leaves no way to stay at 30 or less", () => {
    // 0 1 3 4 5 8 _ = 21: the last Lantern can be 8 (29) or 9 (30).
    expect(reasonsAt([0, 1, 3, 4, 5, 8, _], 6)).toEqual([
      ...Array(8).fill("below the Lantern to its left"),
      "ok",
      "ok",
    ]);
    // 2 2 3 3 4 _ _ = 14: the last two must be at least 4 and 5; 4 is still free once, so 4 5 (= 23) fits and 9 9 (= 32) doesn't.
    const pad = reasonsAt([2, 2, 3, 3, 4, _, _], 5);
    expect(pad.slice(4)).toEqual(["ok", "ok", "ok", "ok", "ok", "no way to stay within the total"]);
  });

  it("says why for a Fortune out of the order first, then copies, then the total", () => {
    expect(reasonsAt([5, 5, _, _, _, _, _], 2)[5]).toBe("no copies left");
    expect(reasonsAt([5, 5, _, _, _, _, _], 2)[4]).toBe("below the Lantern to its left");
  });
});

describe("a drawn Garland", () => {
  it("is always valid", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), (seed) => checkGarland(RULES, drawGarland(RULES, seed)[0]).ok));
  });

  it("comes from the seed alone, and advances it", () => {
    const [a, next] = drawGarland(RULES, 42);
    expect(drawGarland(RULES, 42)).toEqual([a, next]);
    expect(next).not.toBe(42);
  });

  it("can be any valid Garland, from the lowest to the highest", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 20_000; seed++) seen.add(drawGarland(RULES, seed)[0].join(" "));
    expect(seen).toContain("0 0 1 1 2 2 3");
    expect(seen).toContain("2 2 3 3 4 7 9");
  });
});
