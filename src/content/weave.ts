import type { WeaveDef } from "../shared/types";

/**
 * The Weave: guests take turns placing coloured Threads on a shared board. Not in the library until its
 * Prelude is written (ticket 09), so it can't be drawn yet; the engine tests start it directly.
 */
export const THE_WEAVE: WeaveDef = {
  id: "the-weave",
  name: "The Weave",
  type: "weave",
  rulesSummary:
    "Take turns placing coloured Threads on a shared board, two a turn, so that every pair of Threads can still be joined by its own path. Think the board is tangled beyond repair? Call a Knot. First to win two rounds wins.",
  workedExample: "On The Little Hall, Ana places a lone A. Ben places a B and a C. Every colour still has room to be joined, so the board is untangled.",
  rulesCard: [
    "Each round has its own board. One of you chooses who goes first, within 60 seconds; if they don't, they go first.",
    "On your turn, drag Threads from the tray onto empty squares and press Place. The first turn of a round places 1 Thread; every later turn places exactly 2, of different colours. There are 14 colours, A to N, two Threads of each.",
    "You have 3 minutes a turn. If you don't place in time, you lose the round. First to win two rounds wins the match.",
  ].join("\n\n"),
  prelude: [],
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
