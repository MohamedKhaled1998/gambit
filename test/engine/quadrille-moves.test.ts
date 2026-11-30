import { describe, expect, it } from "vitest";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { legalMoves } from "../../src/engine/quadrille/moves";
import type { Piece } from "../../src/shared/types";

const fig = (id: string) => THE_QUADRILLE.figures.find((f) => f.id === id)!;
const at = (owner: string, row: number, column: number, kind: Piece["kind"] = "escort", id = `${owner}-${row}${column}`): Piece => ({ id, owner, kind, row, column });
const squares = (pieces: Piece[], figure: string, owner = "a") =>
  legalMoves(pieces, owner, fig(figure))
    .map((m) => `${m.row},${m.column}`)
    .sort();

describe("legalMoves", () => {
  it("lets Glide go one square straight, and nowhere off the board", () => {
    expect(squares([at("a", 2, 2)], "glide")).toEqual(["1,2", "2,1", "2,3", "3,2"]);
    expect(squares([at("a", 0, 0)], "glide")).toEqual(["0,1", "1,0"]);
  });

  it("lets Turn go one square in any of eight directions, closing a square held by your own piece", () => {
    expect(squares([at("a", 2, 2)], "turn")).toHaveLength(8);
    expect(squares([at("a", 2, 2), at("a", 3, 3)], "turn")).not.toContain("3,3");
    expect(squares([at("a", 5, 4)], "turn")).toEqual(["4,3", "4,4", "5,3"]);
  });

  it("lets Leap go exactly two squares straight, jumping the piece between", () => {
    const pieces = [at("a", 2, 2, "escort", "x"), at("b", 2, 3), at("b", 3, 2), at("b", 1, 2), at("b", 2, 1)];
    const x = legalMoves(pieces, "a", fig("leap")).map((m) => `${m.row},${m.column}`).sort();
    expect(x).toEqual(["0,2", "2,0", "2,4", "4,2"]);
  });

  it("lets Sweep go one or two squares along a diagonal, and not off the board", () => {
    expect(squares([at("a", 2, 2)], "sweep")).toEqual(["0,0", "0,4", "1,1", "1,3", "3,1", "3,3", "4,0", "4,4"]);
    expect(squares([at("a", 0, 0)], "sweep")).toEqual(["1,1", "2,2"]);
  });

  it("lets Gallop go two squares one way and one to the side, jumping everything between", () => {
    expect(squares([at("a", 2, 2)], "gallop")).toEqual(["0,1", "0,3", "1,0", "1,4", "3,0", "3,4", "4,1", "4,3"]);
    expect(squares([at("a", 0, 0)], "gallop")).toEqual(["1,2", "2,1"]);
  });

  it("takes an opponent's piece by landing on it, and names it", () => {
    const moves = legalMoves([at("a", 2, 2, "escort", "mine"), at("b", 3, 2, "crown", "theirs")], "a", fig("glide"));
    expect(moves.find((m) => m.row === 3 && m.column === 2)).toEqual({ piece: "mine", row: 3, column: 2, takes: "theirs" });
    expect(moves.find((m) => m.row === 1 && m.column === 2)!.takes).toBeNull();
  });

  it("lists only the owner's pieces' moves, and none when no piece has a square", () => {
    expect(legalMoves([at("a", 0, 0, "escort", "p"), at("b", 4, 4)], "a", fig("glide")).every((m) => m.piece === "p")).toBe(true);
    const west = { ...fig("glide"), offsets: [[0, -1]] as [number, number][] };
    expect(legalMoves([at("a", 0, 0), at("a", 0, 1)], "a", west)).toEqual([]);
  });
});
