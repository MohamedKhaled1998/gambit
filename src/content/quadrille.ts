import type { PreludeBeat, QuadrilleDef, QuadrilleFigure, QuadrillePicture } from "../shared/types";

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

const IDS = FIGURES.map((f) => f.id);
/** Ana's order with `figure` first, so her next Figure is the one a beat teaches. */
const leading = (figure: string): string[] => [figure, ...IDS.filter((id) => id !== figure)];
const ana = (kind: "crown" | "escort", row: number, column: number) => ({ owner: "ana" as const, kind, row, column });
const ben = (kind: "crown" | "escort", row: number, column: number) => ({ owner: "ben" as const, kind, row, column });

const beat = (seconds: number, caption: string, quadrille: QuadrillePicture = {}): PreludeBeat => ({ seconds, caption, quadrille });
/** One Figure's pattern, lit from Ana's Escort on (2,2) unless the beat sets its own pieces. */
const figureBeat = (seconds: number, figure: string, caption: string): PreludeBeat =>
  beat(seconds, caption, { pieces: [ana("escort", 2, 2)], ana: leading(figure), light: { row: 2, column: 2 } });
const SQUARE = { row: 2, column: 2 };

/** The worked example: Ana is the first player. Coordinates are (row, column), row 0 being Ana's back row. */
const EXAMPLE: QuadrilleDef["example"] = {
  ana: ["glide", "leap", "turn", "sweep", "gallop"],
  ben: ["leap", "sweep", "glide", "turn", "gallop"],
  benReordered: ["leap", "turn", "gallop", "sweep", "glide"],
  moves: [
    { guest: "ana", from: [1, 2], to: [2, 2] },
    { guest: "ben", from: [5, 1], to: [3, 1] },
    { guest: "ana", from: [0, 1], to: [2, 1] },
    { guest: "ben", from: [5, 3], to: [4, 4] },
    { guest: "ana", from: [2, 2], to: [3, 2] },
    { guest: "ben", from: [4, 2], to: [4, 1] },
    { guest: "ana", from: [0, 3], to: [1, 4] },
    { guest: "ben", from: [3, 1], to: [4, 0] },
    { guest: "ana", from: [3, 2], to: [4, 0] },
  ],
};

/** The Prelude's script: our own words, played by Ana and Ben, the real Quadrille screen drawn at each beat. */
const PRELUDE: PreludeBeat[] = [
  beat(10, "Welcome to The Quadrille, played tonight by Ana and Ben. Each of you leads a Crown and three Escorts on a small board, six rows by five columns."),
  beat(10, "Each Crown starts on its own throne, the marked square in the middle of your back row. Your Escorts stand beside it and in front of it."),
  beat(10, "The goal: reach the other throne with your Crown, or take the other Crown. Either one wins the round at once."),
  figureBeat(9, "glide", "Five Figures move your pieces, and each move uses one piece. Glide: one square straight, in any of the four directions."),
  figureBeat(8, "turn", "Turn: one square in any of the eight directions, straight or diagonal."),
  figureBeat(8, "leap", "Leap: exactly two squares straight, in any of the four directions."),
  figureBeat(8, "sweep", "Sweep: one or two squares along a diagonal."),
  figureBeat(8, "gallop", "Gallop: two squares one way and one to the side, an L-shape in any direction."),
  beat(10, "Every Figure jumps. Pieces in between never block it: here Ana's Leap passes over Ben's Escort and lands behind it.", { pieces: [ana("escort", 2, 2), ben("escort", 3, 2)], ana: leading("leap"), light: SQUARE }),
  beat(9, "Now what is legal. A move may not land on your own piece: here Ana's Glide has no way onto the square held by her other Escort.", { pieces: [ana("escort", 2, 2), ana("escort", 3, 2)], ana: leading("glide"), light: SQUARE }),
  beat(9, "A move may not go off the board. In the corner, Ana's Glide has only two squares to go to.", { pieces: [ana("escort", 0, 0)], ana: leading("glide"), light: { row: 0, column: 0 } }),
  beat(9, "Landing on a rival's piece captures it, and the piece leaves the board. Ana's Glide here can capture Ben's Escort.", { pieces: [ana("escort", 2, 2), ben("escort", 3, 2)], ana: leading("glide"), light: SQUARE }),
  beat(10, "If a Figure has no legal square for any of your pieces, your turn is skipped, with a banner saying why, and the Figure is spent.", { pieces: [ana("crown", 0, 0), ana("escort", 2, 1), ana("escort", 1, 2), ben("crown", 5, 2)], ana: leading("gallop"), skipped: true }),
  beat(12, "The Routine. Before play, you each secretly put the five Figures in an order, with two minutes to do it. Your rival never sees the order, only the Figure you dance next, face up.", { routine: true }),
  beat(10, "So you can read your rival's next move, but not which piece will make it. The Figures already used stay visible, face up, for both of you.", { played: 4 }),
  beat(8, "The opening. A coin toss picks who goes first, and tonight it is Ana."),
  beat(10, "Then the first player dances five Figures and the second player only four: that is five against four. Ben's fifth Figure sits out."),
  beat(12, "After the fourth move, the second player re-orders all five Figures first. The first player then sees the new first Figure face up, before making the next move.", { played: 8 }),
  beat(8, "Each move has ninety seconds, and the clock never waits for anyone.", { played: 8, reordered: true }),
  beat(12, "Run out of time, and your rival makes a penalty move: thirty seconds to move one of your pieces, with your Figure. If that runs out too, a random legal move is played.", { pieces: [ana("crown", 0, 2), ana("escort", 1, 2), ben("crown", 5, 2), ben("escort", 3, 2)], ben: leading("leap"), penalty: true, light: { row: 3, column: 2 } }),
  beat(13, "A round lasts at most six cycles. At the cap, the guest with more pieces wins; if level, the Crown nearer the other throne; if still level, the round is played again and does not count.", { played: 8, won: { winner: "ana", why: "more-pieces" }, cycle: 6 }),
  beat(8, "The first guest to win two rounds wins the match, so a match is at most three rounds.", { points: [1, 0], routine: true }),
  beat(10, "Now the worked example. Ana dances Glide, Leap, Turn, Sweep, Gallop. Ben dances Leap, Sweep, Glide, Turn, and his Gallop sits out.", { routine: true }),
  beat(9, "Ana moves her front Escort forward with Glide. Ben leaps an Escort two squares up the left side.", { played: 2 }),
  beat(9, "Ana leaps an Escort out from her back row, and Ben sweeps an Escort to the right edge.", { played: 4 }),
  beat(9, "Ana turns her front Escort one more square forward. Ben glides his front Escort sideways.", { played: 6 }),
  beat(10, "Ana sweeps her last back-row Escort, and Ben turns his Escort to the corner. Ben has danced his four Figures.", { played: 8 }),
  beat(11, "Ben re-orders, and his new first Figure is Leap, which threatens Ana's Escort. Ana's next Figure is Gallop.", { played: 8, reordered: true, light: { row: 3, column: 2 } }),
  beat(12, "Ana gallops that Escort to the corner, saving it and taking the Escort that just moved. Now, a little time to think.", { played: 9 }),
];

/**
 * The Quadrille: each guest leads a Crown and three Escorts on a 6×5 board with five Figures danced in a secret Routine.
 */
export const THE_QUADRILLE: QuadrilleDef = {
  id: "the-quadrille",
  name: "The Quadrille",
  type: "quadrille",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Lead a Crown and three Escorts across a small board, moving them with five Figures that you dance in a secret order. Your next Figure is face up. Reach the other throne or take the other Crown. First to win two rounds wins.",
  workedExample:
    "Ana and Ben open with five Figures against four, Ana dancing Glide, Leap, Turn, Sweep, Gallop and Ben Leap, Sweep, Glide, Turn. Ben then re-orders, and his new first Figure, Leap, threatens Ana's Escort. Ana Gallops it to safety, taking the Escort that just moved.",
  rulesCard: [
    "The goal: land your Crown on the other guest's throne, or take their Crown.",
    "The five Figures: Glide (one square straight), Turn (one square in any of eight directions), Leap (two squares straight), Sweep (one or two squares along a diagonal), Gallop (two squares one way and one to the side). Each is shown as a small grid on the card.",
    "A move takes one piece with your current Figure. Every Figure jumps over pieces in between. A move may not leave the board or land on your own piece, which blocks it. Landing on a rival's piece captures it. With no legal square, your turn is skipped and the Figure is spent.",
    "The Routine: you secretly order the five Figures. In the opening the first player dances 5 Figures against the second player's 4, then both dance 5 each. Your next Figure is face up, and the Figures you have used are public.",
    "Timings: 2 minutes for a Routine or re-order, 90 seconds a move. Run out of move time and your rival has 30 seconds to move one of your pieces with your Figure; if that runs out too, a random legal move is played.",
    "The cap: a round lasts at most 6 cycles. At the cap the guest with more pieces wins; if level, the Crown fewer Glide moves from the other throne; if still level, the round is played again and does not count.",
    "Scoring: the first guest to win 2 rounds wins the match.",
  ].join("\n\n"),
  prelude: PRELUDE,
  example: EXAMPLE,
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
