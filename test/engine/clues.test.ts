import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { clues } from "../../src/engine/cipher/clues";

const g = "green", y = "yellow", r = "red";
const c = (guess: string, secret: string) => clues([...guess], [...secret]);

describe("clues", () => {
  it.each([
    ["77", "17", [r, g]],
    ["77", "71", [g, r]],
    ["77", "12", [r, r]],
    ["77", "27", [r, g]],
    ["7x", "x7", [y, y]],
    ["777", "7a7", [g, r, g]],
    ["a77", "77a", [y, g, y]],
    ["aab", "baa", [y, g, y]],
    ["1234", "1234", [g, g, g, g]],
    ["1234", "5678", [r, r, r, r]],
    ["1122", "2211", [y, y, y, y]],
    ["7771", "1777", [y, g, g, y]],
  ])("clues %s against %s", (guess, secret, expected) => {
    expect(c(guess, secret)).toEqual(expected);
  });

  it("makes a guess equal to the secret all green", () => {
    fc.assert(fc.property(fc.array(fc.constantFrom(..."0123456789+−×÷^="), { minLength: 1, maxLength: 9 }), (s) => {
      expect(clues(s, s).every((x) => x === "green")).toBe(true);
    }));
  });
});
