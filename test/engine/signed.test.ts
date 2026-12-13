import { describe, expect, it } from "vitest";
import { signed, signedIsolated } from "../../src/shared/signed";

describe("a goblet total's sign", () => {
  it("shows a −1 with a true minus sign, never a hyphen or a bare 1", () => {
    expect(signed(-1)).toBe("−1");
    expect(signed(-3)).toBe("−3");
  });
  it("shows a positive total or a nought as plain Western digits", () => {
    expect(signed(7)).toBe("7");
    expect(signed(0)).toBe("0");
  });
  it("keeps the minus sign beside its digit when read right to left", () => {
    expect(signedIsolated(-1)).toBe("⁦−1⁩");
    expect(signedIsolated(12)).toBe("12");
  });
});
