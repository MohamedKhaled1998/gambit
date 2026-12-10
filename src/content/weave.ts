import type { PreludeBeat, Thread, WeaveDef, WeavePaths } from "../shared/types";

const HALL = "the-little-hall";
const th = (colour: string, cell: number): Thread => ({ colour, cell });
/** The goal's example on The Little Hall: the two Xs joined by a path of eight squares. */
const X_JOINED = [11, 18, 25, 32, 39, 38, 37, 36];
/** The worked example's wall: seven Threads, one in each square of the hall's middle row. */
const WALL = [th("A", 21), th("B", 22), th("C", 23), th("D", 24), th("E", 25), th("F", 26), th("G", 27)];
/** Ben's try at the Unravelling: the only way from one X to the other runs through the wall. */
const TRY: WeavePaths = { X: X_JOINED };

const beat = (seconds: number, caption: string, picture: NonNullable<PreludeBeat["picture"]>): PreludeBeat => ({ seconds, caption, picture });

/** The Prelude's script: our own words, played by Ana and Ben on The Little Hall, the real Weave screen drawn at each beat. */
const PRELUDE: PreludeBeat[] = [
  beat(13, "Welcome to The Weave, played tonight by Ana and Ben. This is the board, a hall of squares, and below it the Threads: fourteen colours, A to N, two of each. Every Thread wears its letter.", { board: HALL, threads: [], mover: "ana" }),
  beat(12, "The goal: every pair of Threads, the grey Anchors too, must be joined by a path of its own. Here Ana's path joins the two Xs, running only through empty squares.", { board: HALL, threads: [], paths: { X: X_JOINED } }),
  beat(11, "A path may not cross another. Here the path of B shares a square with the path of X, so neither counts. And no square may be visited twice.", { board: HALL, threads: [th("B", 16), th("B", 34)], paths: { X: X_JOINED, B: [16, 17, 18, 19, 20, 27, 34] } }),
  beat(9, "A path may not run through a piece, Anchors and Threads alike. Here the path of X goes through a C, so it fails.", { board: HALL, threads: [th("C", 25), th("C", 3)], paths: { X: X_JOINED } }),
  beat(11, "And a path must be at least six squares long, counting both ends. The path of B has only three, so it is shorter than six and fails. The path of X is fine.", { board: HALL, threads: [th("B", 22), th("B", 24)], paths: { X: X_JOINED, B: [22, 23, 24] } }),
  beat(10, "You take turns placing Threads. The first turn of a round places one Thread, on any empty square, and you may choose who goes first.", { board: HALL, threads: [], mover: "ana", place: 1 }),
  beat(13, "Every turn after that places exactly two Threads, of different colours, and never a third of a colour. You have three minutes a turn, and if you run out of time, you lose the round.", { board: HALL, threads: [th("A", 24)], mover: "ben", place: 2 }),
  beat(12, "Take care of a lone Thread, one whose partner is not yet down: its partner will go at the end of its path. Ana's A, in the corner, is boxed in by a B and a C, so it can never be joined.", { board: HALL, threads: [th("A", 0), th("B", 1), th("C", 7)], mover: "ben", place: 2 }),
  beat(14, "When you think the board is tangled beyond repair, call a Knot instead of placing, once your rival has moved. Your rival then has the Unravelling: five minutes to draw a path for every pair.", { board: HALL, threads: [th("A", 24), th("B", 3), th("C", 12)], mover: "ana", place: 2 }),
  beat(12, "If your rival joins every pair, they score the round. If they give up, behind a confirmation, or run out of time, you score it. No answer is ever shown.", { board: HALL, threads: [th("A", 24), th("B", 3), th("C", 12)], paths: { X: X_JOINED } }),
  beat(11, "Scoring: a round scores one point, and the first to win two rounds wins the match. The loser of a round chooses who goes first in the next.", { board: HALL, threads: [], mover: "ana", points: [1, 0] }),
  beat(10, "Now the worked example, on The Little Hall. Ana goes first and places a lone A in the middle row. Ben places a B and a C beside it.", { board: HALL, threads: [th("A", 21), th("B", 22), th("C", 23)], mover: "ana", place: 2 }),
  beat(8, "Ana places a D and an E, and the wall grows along the middle row.", { board: HALL, threads: [...WALL.slice(0, 5)], mover: "ben", place: 2 }),
  beat(9, "Ben places an F and a G, and the wall reaches both sides of the hall, splitting it in two. One X is above it, the other below.", { board: HALL, threads: WALL, mover: "ana", place: 2 }),
  beat(8, "Ana sees it, and calls a Knot. Ben now has five minutes to join every pair, the Xs first.", { board: HALL, threads: WALL, paths: {} }),
  beat(14, "Ben tries, but the only way from one X to the other goes through the wall. A path may not run through a piece, so he can never join them. Ben gives up, and Ana scores the round. Now, a little time to think.", { board: HALL, threads: WALL, paths: TRY }),
];

/**
 * The Weave: guests take turns placing coloured Threads on a shared board.
 */
export const THE_WEAVE: WeaveDef = {
  id: "the-weave",
  name: "The Weave",
  type: "weave",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Take turns placing coloured Threads on a shared board, two a turn, so that every pair of Threads can still be joined by its own path. Think the board is tangled beyond repair? Call a Knot. First to win two rounds wins.",
  workedExample:
    "On The Little Hall, Ana places a lone A in the middle row, Ben a B and a C, Ana a D and an E, and Ben an F and a G. The seven Threads make a wall that splits the hall, so Ana calls a Knot. Ben can't join the two Xs through the wall, gives up, and Ana scores the round.",
  rulesCard: [
    "The goal: every pair of Threads, the grey Anchors too, is joined by its own path.",
    "A path runs through orthogonally adjacent empty squares, never visits a square twice, shares no square with another path, never passes through a piece (Anchors and Threads included) and is at least 6 squares long, counting both ends.",
    "Turns: the first turn of a round places 1 Thread; every later turn places exactly 2 Threads of different colours, on empty squares. Drag them from the tray and press Place. There are 14 colours, A to N, two Threads of each. A lone Thread's partner is placed at the end of its path, so keep every lone Thread joinable.",
    "A Knot: instead of placing, once your rival has moved, you may call a Knot, claiming the board can't be untangled. Your rival then has the Unravelling to draw a path for every pair. If they join them all, they score the round. If they give up or run out of time, you score it.",
    "Timings: choose who goes first, 60 seconds (if you don't, you go first); each turn, 3 minutes (if you don't place, you lose the round); the Unravelling, 5 minutes.",
    "Scoring: a round scores 1 point, and the first to win 2 rounds wins the match.",
  ].join("\n\n"),
  prelude: PRELUDE,
  thinkSeconds: { first: 120, later: 30 },
  roundsToWin: 2,
  chooseSeconds: 60,
  turnSeconds: 180,
  unravelSeconds: 300,
  boards: [
    {
      id: "the-staircase",
      name: "The Staircase",
      rows: ["####......X", "#####......", "######.....", "#####......", "####.......", "###.....#..", "##.....###.", "#.....#####", ".....######", "....#######", "X..########"],
    },
    {
      id: "the-rings",
      name: "The Rings",
      rows: ["...........", ".#########.", ".#.......#.", ".#.##.##.#.", ".#.#...#.#.", ".#.#.#.#.#.", ".#.#...#.#.", ".#.#####.#.", ".#.......#.", ".####.####.", "..........."],
    },
    {
      id: "the-open-floor",
      name: "The Open Floor",
      rows: [".........", ".X....Y..", ".........", ".Y.......", ".........", ".........", "..X......", ".........", "........."],
    },
    { id: "the-little-hall", name: "The Little Hall", rows: [".......", "....X..", ".......", ".......", ".......", ".X.....", "......."] },
    { id: "the-empty-room", name: "The Empty Room", rows: [".......", ".......", ".......", ".......", ".......", ".......", "......."] },
  ],
};
