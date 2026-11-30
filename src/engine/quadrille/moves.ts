import type { LegalMove, Piece, QuadrilleFigure } from "../../shared/types";

/** The standard board: 6 rows by 5 columns. */
export const ROWS = 6;
export const COLUMNS = 5;

/**
 * Every legal move of `owner`'s pieces with `figure`. Every Figure jumps; a piece can't leave the board or land on
 * its own side's piece; landing on an opponent's piece takes it.
 */
export function legalMoves(pieces: readonly Piece[], owner: string, figure: QuadrilleFigure, rows = ROWS, columns = COLUMNS): LegalMove[] {
  const moves: LegalMove[] = [];
  for (const piece of pieces) {
    if (piece.owner !== owner) continue;
    for (const [dr, dc] of figure.offsets) {
      const row = piece.row + dr;
      const column = piece.column + dc;
      if (row < 0 || row >= rows || column < 0 || column >= columns) continue;
      const there = pieces.find((p) => p.row === row && p.column === column);
      if (there && there.owner === owner) continue;
      moves.push({ piece: piece.id, row, column, takes: there?.id ?? null });
    }
  }
  return moves;
}
