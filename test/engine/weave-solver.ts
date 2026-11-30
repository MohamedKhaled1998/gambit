import type { WeaveBoard } from "../../src/shared/types";

/** A path must be at least this many squares long, counting both ends. */
const MIN_PATH = 6;
const MAX_PATH = 30;

/**
 * A one-off solver for CI: can every pair of Anchors on the board be joined by its own path, through
 * empty playable squares, never through a piece, sharing no square, each at least 6 squares long?
 * It is not the game's: the game has no solver at play time.
 */
export function anchorsCanAllBeJoined(board: WeaveBoard): boolean {
  const rows = board.rows.length;
  const cols = board.rows[0]!.length;
  const at = (c: number) => board.rows[Math.floor(c / cols)]![c % cols]!;
  const open = (c: number) => at(c) === ".";
  const near = (c: number): number[] => {
    const r = Math.floor(c / cols);
    const k = c % cols;
    const out: number[] = [];
    if (r > 0) out.push(c - cols);
    if (r < rows - 1) out.push(c + cols);
    if (k > 0) out.push(c - 1);
    if (k < cols - 1) out.push(c + 1);
    return out;
  };
  const ends = new Map<string, number[]>();
  for (let c = 0; c < rows * cols; c++) {
    const ch = at(c);
    if (ch !== "." && ch !== "#") ends.set(ch, [...(ends.get(ch) ?? []), c]);
  }
  const pairs = [...ends.values()];
  if (pairs.some((p) => p.length !== 2)) return false;
  const used = new Set<number>();
  const join = (i: number): boolean => {
    if (i === pairs.length) return true;
    const [from, to] = pairs[i]!;
    const path = [from!];
    // Squares nearer the far end first, and none too far to reach it within the cap.
    const dist = new Map<number, number>([[to!, 0]]);
    for (const queue = [to!]; queue.length; ) {
      const c = queue.shift()!;
      for (const n of near(c)) if (open(n) && !dist.has(n)) (dist.set(n, dist.get(c)! + 1), queue.push(n));
    }
    const walk = (c: number): boolean => {
      for (const n of near(c).sort((a, b) => (dist.get(a) ?? 1e9) - (dist.get(b) ?? 1e9))) {
        if (n === to) {
          if (path.length + 1 >= MIN_PATH && join(i + 1)) return true;
          continue;
        }
        if (!open(n) || used.has(n) || path.length + (dist.get(n) ?? 1e9) >= MAX_PATH) continue;
        used.add(n);
        path.push(n);
        if (walk(n)) return true;
        path.pop();
        used.delete(n);
      }
      return false;
    };
    return walk(from!);
  };
  return join(0);
}
