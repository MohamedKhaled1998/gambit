import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FLAG_BANK, LOOKALIKE_GROUPS } from "../../src/engine/pageant/data";
import { drawProcessions } from "../../src/engine/pageant/procession";

describe("drawing the Pageant's Processions", () => {
  it("draws the same three Processions from the same match seed", () => {
    expect(drawProcessions(19).processions).toHaveLength(3);
    expect(drawProcessions(19)).toEqual(drawProcessions(19));
  });

  it("gives each Search its own grid of true flags and decoys", () => {
    fc.assert(fc.property(fc.integer(), (seed) => {
      const { processions } = drawProcessions(seed);
      expect(processions.map(({ sequence, grid, trueFlags }) => [
        sequence.length, grid.length, trueFlags.length,
      ])).toEqual([[8, 12, 3], [10, 16, 4], [12, 20, 5]]);

      const seen = new Set<string>();
      for (const { sequence, grid, trueFlags } of processions) {
        const decoys = grid.filter((flag) => !trueFlags.includes(flag));
        expect(new Set(grid).size).toBe(grid.length);
        expect(grid.filter((flag) => sequence.includes(flag)).sort()).toEqual([...trueFlags].sort());

        for (const flag of [...sequence, ...decoys]) {
          expect(seen.has(flag)).toBe(false);
          seen.add(flag);
        }
      }
    }));
  });

  it("uses lookalikes up to the Search's share and fills any gap", () => {
    fc.assert(fc.property(fc.integer(), (seed) => {
      const { processions } = drawProcessions(seed);
      const shareLimits = [3, 6, 10];
      for (const [{ sequence, grid, trueFlags }, limit] of processions.map((p, i) => [p, shareLimits[i]!] as const)) {
        const lookalikes = new Set(LOOKALIKE_GROUPS
          .filter((group) => group.kind === "shape" && group.flags.some((flag) => sequence.includes(flag)))
          .flatMap((group) => group.flags));
        const decoys = grid.filter((flag) => !trueFlags.includes(flag));
        expect(decoys.filter((flag) => lookalikes.has(flag)).length).toBeLessThanOrEqual(limit);
      }
    }));
  });

  it("draws fresh Processions from the seed advanced by the tied match", () => {
    const first = drawProcessions(19);
    const replay = drawProcessions(first.seed);
    expect(replay.processions.map(({ sequence }) => sequence))
      .not.toEqual(first.processions.map(({ sequence }) => sequence));
  });
});

describe("The Pageant flag bank", () => {
  it("has 195 bilingual flags including both UN observer states", () => {
    expect(Object.keys(FLAG_BANK)).toHaveLength(195);
    expect(FLAG_BANK.PS.names.en).toBe("Palestine");
    expect(FLAG_BANK.VA.names.en).toBe("Vatican City");
    for (const [code, { names, width, height }] of Object.entries(FLAG_BANK)) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(names.en).toMatch(/\S/);
      expect(names.ar).toMatch(/\p{Script=Arabic}/u);
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
    }
  });
});
