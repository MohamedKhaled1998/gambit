import { describe, expect, it } from "vitest";
import { duelRanking, rankingOf } from "../../src/engine/ranking";

describe("building a Ranking from scores and tie-breaks", () => {
  it("puts the highest score first", () => {
    expect(rankingOf(["a", "b", "c"], { a: 1, b: 3, c: 2 })).toEqual([["b"], ["c"], ["a"]]);
  });

  it("shares a place between guests level on the score when there is no tie-break", () => {
    expect(rankingOf(["a", "b", "c"], { a: 2, b: 2, c: 1 })).toEqual([["a", "b"], ["c"]]);
  });

  it("lets the first tie-break separate guests level on the score", () => {
    expect(rankingOf(["a", "b"], { a: 2, b: 2 }, [{ a: 1, b: 5 }])).toEqual([["b"], ["a"]]);
  });

  it("reads a later tie-break only when every earlier one is level", () => {
    const breaks = [{ a: 3, b: 3, c: 3 }, { a: 1, b: 2, c: 2 }];
    expect(rankingOf(["a", "b", "c"], { a: 0, b: 0, c: 0 }, breaks)).toEqual([["b", "c"], ["a"]]);
  });

  it("shares a place only when every tie-break is level, listing guests in seat order", () => {
    expect(rankingOf(["a", "b"], { a: 1, b: 1 }, [{ a: 4, b: 4 }, { a: 0, b: 0 }])).toEqual([["a", "b"]]);
  });
});

describe("a Duel match's Ranking", () => {
  it("is two places for a win and one shared place for a tie", () => {
    expect(duelRanking(["a", "b"], { winner: "b" })).toEqual([["b"], ["a"]]);
    expect(duelRanking(["a", "b"], { tie: true })).toEqual([["a", "b"]]);
  });

  it("is null while the match runs", () => {
    expect(duelRanking(["a", "b"], null)).toBeNull();
  });
});
