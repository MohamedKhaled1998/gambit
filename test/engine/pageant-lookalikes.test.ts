import { describe, expect, it } from "vitest";
import { PAGEANT_EXAMPLE } from "../../src/content/pageant-examples";
import { FLAG_BANK, LOOKALIKE_GROUPS } from "../../src/engine/pageant/data";
import { drawProcessions } from "../../src/engine/pageant/procession";
import { SHOW_GRID, SHOW_SEQUENCE } from "./fixtures/pageant-show";

const COUNTS = [
  { sequence: 8, grid: 12, trueFlags: 3 },
  { sequence: 10, grid: 16, trueFlags: 4 },
  { sequence: 12, grid: 20, trueFlags: 5 },
];

describe("The Pageant's lookalikes", () => {
  it("classifies each lookalike group and names at least two different flags from the bank", () => {
    const bank = new Set(Object.keys(FLAG_BANK));

    for (const group of LOOKALIKE_GROUPS) {
      expect(["hue-only", "shape"]).toContain(group.kind);
      expect(new Set(group.flags).size).toBeGreaterThanOrEqual(2);
      expect(group.flags.filter((flag) => !bank.has(flag))).toEqual([]);
    }
  });

  it("fills all three Processions without pairing hue-only lookalikes over 10,000 seeds", () => {
    const hueOnlyGroups = LOOKALIKE_GROUPS.filter((group) => group.kind === "hue-only");

    for (let seed = 0; seed < 10_000; seed++) {
      const { processions } = drawProcessions(seed);
      expect(processions, `seed ${seed}`).toHaveLength(COUNTS.length);

      for (const [index, expected] of COUNTS.entries()) {
        const { sequence, grid, trueFlags } = processions[index]!;
        const context = `seed ${seed}, Procession ${index + 1}`;
        const sequenceFlags = new Set(sequence);
        const gridFlags = new Set(grid);
        const shownFlags = new Set([...sequenceFlags, ...gridFlags]);

        expect([sequence.length, sequenceFlags.size], context).toEqual([expected.sequence, expected.sequence]);
        expect([grid.length, gridFlags.size], context).toEqual([expected.grid, expected.grid]);
        expect([trueFlags.length, new Set(trueFlags).size], context).toEqual([expected.trueFlags, expected.trueFlags]);
        expect(new Set(grid.filter((flag) => sequenceFlags.has(flag))), context).toEqual(new Set(trueFlags));

        for (const group of hueOnlyGroups) {
          const present = group.flags.filter((flag) => shownFlags.has(flag));
          if (present.length > 1) {
            throw new Error(`${context} pairs hue-only lookalikes ${present.join(", ")}`);
          }
        }
      }
    }
  }, 30_000);
});

describe("The Pageant's flags and the broadcast example", () => {
  it("counts Canada's flag and the Peruvian decoy in the Explainer as shape lookalikes", () => {
    expect(LOOKALIKE_GROUPS).toContainEqual({
      kind: "shape", flags: expect.arrayContaining(["CA", "PE"]),
    });
  });

  it("uses no broadcast flags or hue-only pairs in the Explainer's worked example", () => {
    const exampleFlags = new Set<string>([...PAGEANT_EXAMPLE.sequence, ...PAGEANT_EXAMPLE.grid]);
    expect([...new Set([...SHOW_SEQUENCE, ...SHOW_GRID])].filter((flag) => exampleFlags.has(flag))).toEqual([]);
    for (const group of LOOKALIKE_GROUPS) {
      if (group.kind === "hue-only") {
        expect(group.flags.filter((flag) => exampleFlags.has(flag)).length, group.flags.join(", ")).toBeLessThan(2);
      }
    }
  });
  it("draws no more than four flags from the broadcast sequence over 10,000 seeds", () => {
    const broadcastFlags = new Set(SHOW_SEQUENCE);

    for (let seed = 0; seed < 10_000; seed++) {
      const { processions } = drawProcessions(seed);
      for (const [index, { sequence }] of processions.entries()) {
        const shared = sequence.filter((flag) => broadcastFlags.has(flag));
        if (shared.length >= 5) {
          throw new Error(`seed ${seed}, Procession ${index + 1} shares ${shared.join(", ")} with the broadcast sequence`);
        }
      }
    }
  }, 30_000);
});
