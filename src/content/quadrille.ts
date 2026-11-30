import type { QuadrilleDef, QuadrilleFigure } from "../shared/types";

const straight: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const diagonal: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/** The five Figures both guests dance: every one jumps. Offsets are (rows, columns). */
export const FIGURES: QuadrilleFigure[] = [
  { id: "glide", name: "Glide", emblem: "✚", offsets: straight },
  { id: "turn", name: "Turn", emblem: "✱", offsets: [...straight, ...diagonal] },
  { id: "leap", name: "Leap", emblem: "⇉", offsets: straight.map(([r, c]) => [r * 2, c * 2] as [number, number]) },
  { id: "sweep", name: "Sweep", emblem: "✖", offsets: [...diagonal, ...diagonal.map(([r, c]) => [r * 2, c * 2] as [number, number])] },
  { id: "gallop", name: "Gallop", emblem: "♞", offsets: [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] },
];

/**
 * The Quadrille: each guest leads a Crown and three Escorts on a 6×5 board with five Figures danced in a secret Routine.
 * It has no Prelude, Rules card or worked example yet, so it stays out of the library until ticket 12.
 */
export const THE_QUADRILLE: QuadrilleDef = {
  id: "the-quadrille",
  name: "The Quadrille",
  type: "quadrille",
  rulesSummary: "",
  workedExample: "",
  rulesCard: "",
  prelude: [],
  thinkSeconds: { first: 120, later: 30 },
  rows: 6,
  columns: 5,
  // The first guest's side: the Crown on the middle square of the back row, Escorts beside it and in front of it.
  start: [
    { kind: "crown", row: 0, column: 2 },
    { kind: "escort", row: 0, column: 1 },
    { kind: "escort", row: 0, column: 3 },
    { kind: "escort", row: 1, column: 2 },
  ],
  figures: FIGURES,
  cycleCap: 6,
  roundsToWin: 2,
  routineSeconds: 120,
  moveSeconds: 90,
  penaltySeconds: 30,
};
