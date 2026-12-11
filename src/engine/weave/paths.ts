import type { PathReason, Thread, WeaveBoard, WeaveCheck, WeavePaths } from "../../shared/types";

/** A path must be at least this many squares long, counting both ends. */
export const MIN_PATH = 6;

export type PathCheck = { ok: true } | { ok: false; reasons: Record<string, PathReason> };

/**
 * Whether `paths` join every pair on the board: the Anchors' pairs and each colour with a Thread down.
 * A pair with both pieces is joined by a path from one to the other; a lone Thread's partner is placed on
 * the last square of its path. A path is valid only if it runs through orthogonally adjacent playable squares,
 * never twice through one; never passes through a piece (Anchors included); shares no square with another
 * path; and is at least 6 squares long. Returns, per colour, why a pair isn't joined yet.
 */
export function checkPaths(board: WeaveBoard, threads: readonly Thread[], paths: WeavePaths): PathCheck {
  const cols = board.rows[0]!.length;
  const total = board.rows.length * cols;
  const at = (cell: number) => board.rows[Math.floor(cell / cols)]![cell % cols]!;

  // Every piece, by square, and each colour's pieces.
  const pieceAt = new Map<number, string>();
  const ends = new Map<string, number[]>();
  const add = (cell: number, colour: string) => {
    pieceAt.set(cell, colour);
    ends.set(colour, [...(ends.get(colour) ?? []), cell]);
  };
  for (let cell = 0; cell < total; cell++) if (at(cell) !== "." && at(cell) !== "#") add(cell, at(cell));
  for (const t of threads) add(t.cell, t.colour);

  const reasons: Record<string, PathReason> = {};
  const owners = new Map<number, string[]>();
  for (const colour of [...ends.keys()].sort()) {
    const path = paths[colour];
    if (!path || path.length === 0) {
      reasons[colour] = "not joined yet";
      continue;
    }
    const reason = pathProblem(colour, path, ends.get(colour)!);
    if (reason) reasons[colour] = reason;
    for (const cell of new Set(path)) owners.set(cell, [...(owners.get(cell) ?? []), colour]);
  }
  for (const colours of owners.values()) {
    if (colours.length > 1) for (const c of colours) reasons[c] ??= "shares a square with another path";
  }
  return Object.keys(reasons).length === 0 ? { ok: true } : { ok: false, reasons };

  function pathProblem(colour: string, path: number[], own: number[]): PathReason | null {
    if (path.some((c) => !Number.isInteger(c) || c < 0 || c >= total || at(c) === "#")) return "runs off the playable squares";
    if (new Set(path).size !== path.length) return "visits a square twice";
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!;
      const b = path[i]!;
      const sideways = Math.abs(a - b) === 1 && Math.floor(a / cols) === Math.floor(b / cols);
      if (!sideways && Math.abs(a - b) !== cols) return "isn't a line of adjacent squares";
    }
    const first = path[0]!;
    const last = path[path.length - 1]!;
    if (own.length === 2) {
      const joins = (first === own[0] && last === own[1]) || (first === own[1] && last === own[0]);
      if (!joins) return "doesn't join the pair";
    } else if (first !== own[0] && last !== own[0]) return "doesn't join the pair";
    // Only the pair's own ends may be pieces; a lone Thread's partner goes on a square no piece holds.
    for (const c of path) if (pieceAt.has(c) && !own.includes(c)) return "passes through a piece";
    if (path.length < MIN_PATH) return "shorter than 6 squares";
    void colour;
    return null;
  }
}

/** The pairs `paths` must join on this board, each with whether it is joined yet and, if not, why. */
export function checklistFor(board: WeaveBoard, threads: readonly Thread[], paths: WeavePaths): WeaveCheck[] {
  const checked = checkPaths(board, threads, paths);
  const reasons = checked.ok ? {} : checked.reasons;
  const colours = new Set<string>(threads.map((t) => t.colour));
  for (const ch of board.rows.join("")) if (ch !== "." && ch !== "#") colours.add(ch);
  return [...colours].sort().map((colour) => ({
    colour,
    lone: threads.filter((t) => t.colour === colour).length === 1,
    ok: reasons[colour] === undefined,
    reason: reasons[colour] ?? null,
  }));
}
