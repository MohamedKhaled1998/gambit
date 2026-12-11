import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkSecret, drawSecret } from "../../src/engine/cipher/secret";

const tiles = (s: string) => [...s];
const ok = { ok: true };
const bad = (reason: RegExp) => ({ ok: false, reason: expect.stringMatching(reason) });

describe("checkSecret gives a typed code for each rule broken, for the client to word in its own language", () => {
  const codes: [string, string, string][] = [
    ["fewer than 9 tiles", "1+1=2", "tile count"],
    ["a tile that isn't one", "12345678x", "not a tile"],
    ["no =", "12+34+46+", "one equals"],
    ["two operators side by side", "12++3=1+5", "adjacent operators"],
    ["an operator at the end", "1234=123+", "operator at an end"],
    ["unequal sides", "123+4=128", "unequal"],
    ["a leading zero", "08+73=9^2", "leading zero"],
    ["0^0", "0^0=1+0+0", "zero to the zero"],
    ["a huge power", "9^9^9^9=1", "power too large"],
    ["dividing by zero", "5÷0=1×5+0", "divide by zero"],
    ["an inexact division", "7÷2=1+2+0", "inexact division"],
  ];
  for (const [name, secret, code] of codes) {
    it(`codes ${name} as "${code}"`, () => {
      const r = checkSecret([...secret]);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe(code);
    });
  }

  it("says how many tiles were placed when the count is wrong", () => {
    const r = checkSecret([..."1+1=2"]);
    expect(r).toMatchObject({ ok: false, code: "tile count", tiles: 5 });
  });
});

describe("checkSecret", () => {
  const table: [string, string, object][] = [
    ["a plain equation", "123+4=127", ok],
    ["a lone 0", "0+5=1×5+0", ok],
    ["a lone zero on the right", "123−123=0", ok],
    ["9−9=0", "9−9×1+0=0", ok],
    ["a leading zero", "08+73=9^2", bad(/leading zero/)],
    ["a leading zero after an operator", "9+08=17+0", bad(/leading zero/)],
    ["a lone 0 in the middle", "1×0+5=5+0", ok],
    ["fewer than 9 tiles", "1+1=2", bad(/9 tiles/)],
    ["more than 9 tiles", "11+11=22+0", bad(/9 tiles/)],
    ["no =", "12+34+46+", bad(/one =/)],
    ["two =", "1+1=2=1+1", bad(/one =/)],
    ["= side by side with an operator", "12+3=+4+7", bad(/side by side/)],
    ["two operators side by side", "12++3=1+5", bad(/side by side/)],
    ["^ then − (2^-2)", "2^−2=1÷40", bad(/side by side/)],
    ["an operator at the start", "+1+23=1+2", bad(/at either end|start/)],
    ["an operator at the end", "1234=123+", bad(/at either end|end/)],
    ["an operator at the end (=)", "12345678=", bad(/at either end|end/)],
    ["unequal sides", "123+4=128", bad(/not equal/)],
    ["right-associative ^", "2^3^2=512", ok],
    ["left-associative reading is wrong", "2^3^2=511", bad(/not equal/)],
    ["precedence: × before +", "1+2×3=7", bad(/9 tiles/)],
    ["precedence: × before + (nine tiles)", "1+2×3=5+2", ok],
    ["^ before ×", "2×3^2=18", bad(/9 tiles/)],
    ["^ before × (nine tiles)", "2×3^2=9×2", ok],
    ["negative intermediates", "1−5+4=0+0", ok],
    ["a negative side", "1−9=0−8+0", ok],
    ["an exact ÷", "84÷12=3+4", ok],
    ["an inexact ÷", "7÷2=3+0+0", bad(/exactly/)],
    ["÷ by zero", "5÷0=1+1+1", bad(/zero/)],
    ["0^0", "0^0=1+1+1", bad(/0\^0/)],
    ["0^0 hidden in a longer sum", "5+0^0=6+0", bad(/0\^0/)],
    ["0^1 is fine", "0^1=0+0+0", ok],
    ["a huge exponent", "9^9^9=1+1", bad(/too large/)],
    ["a huge exponent that would hang", "9^99999=1", bad(/too large/)],
    ["1 to a huge power is fine", "1^99999=1", ok],
  ];
  for (const [name, secret, expected] of table) {
    it(`${expected === ok ? "accepts" : "rejects"} ${name}: ${secret}`, () => {
      expect(checkSecret(tiles(secret))).toMatchObject(expected);
    });
  }

  it("rejects a tile that isn't one of the sixteen", () => {
    expect(checkSecret(tiles("12+3x=46+0"))).toMatchObject({ ok: false });
  });
});

describe("drawSecret", () => {
  it("always draws a valid secret within a bounded number of attempts", () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const [secret, , attempts] = drawSecret(seed);
        expect(secret).toHaveLength(9);
        expect(checkSecret(secret)).toEqual({ ok: true });
        expect(attempts).toBeLessThanOrEqual(10_000);
      }),
      { numRuns: 300 },
    );
  });
});
