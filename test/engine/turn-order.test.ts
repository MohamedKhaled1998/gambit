import { describe, expect, it } from "vitest";
import { GRACE_MS, nextInTurn, startTurn, turnDeadline, turnExpired, turnPresence } from "../../src/engine/turn-order";

const seats = ["a", "b", "c", "d"];

describe("turn order", () => {
  it("rotates in seat order and wraps round", () => {
    expect(nextInTurn(seats, "a", () => true)).toBe("b");
    expect(nextInTurn(seats, "d", () => true)).toBe("a");
  });

  it("skips guests no longer in", () => {
    expect(nextInTurn(seats, "a", (g) => g !== "b")).toBe("c");
    expect(nextInTurn(seats, "c", (g) => g === "a" || g === "c")).toBe("a");
  });

  it("rotates between two in a Duel", () => {
    expect(nextInTurn(["a", "b"], "a", () => true)).toBe("b");
    expect(nextInTurn(["a", "b"], "b", () => true)).toBe("a");
  });

  it("returns the guest themself when nobody else is in, and null when nobody is", () => {
    expect(nextInTurn(seats, "a", (g) => g === "a")).toBe("a");
    expect(nextInTurn(seats, "a", () => false)).toBeNull();
  });

  it("gives a guest who is here the turn's full time", () => {
    const turn = startTurn("a", true, 1000, 20_000);
    expect(turnDeadline(turn)).toBe(21_000);
    expect(turnExpired(turn, 20_999)).toBe(false);
    expect(turnExpired(turn, 21_000)).toBe(true);
  });

  it("gives a guest who is absent at the start a Grace of 5 s", () => {
    const turn = startTurn("a", false, 1000, 20_000);
    expect(GRACE_MS).toBe(5000);
    expect(turnDeadline(turn)).toBe(6000);
  });

  it("starts the Grace when the guest drops mid-turn, never past the turn's end", () => {
    let turn = startTurn("a", true, 0, 20_000);
    turn = turnPresence(turn, false, 4000);
    expect(turnDeadline(turn)).toBe(9000);
    const late = turnPresence(startTurn("a", true, 0, 20_000), false, 18_000);
    expect(turnDeadline(late)).toBe(20_000);
  });

  it("restores the full time when the guest returns within the Grace", () => {
    let turn = startTurn("a", true, 0, 20_000);
    turn = turnPresence(turn, false, 4000);
    turn = turnPresence(turn, true, 6000);
    expect(turnDeadline(turn)).toBe(20_000);
  });
});
