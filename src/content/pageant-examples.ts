/** The library's worked example, with an original four-by-two Search grid. */
export const PAGEANT_EXAMPLE = {
  sequence: ["CA", "NP", "CH", "KE"],
  grid: ["JP", "CA", "PE", "US", "CH", "DK", "DE", "NZ"],
  truth: [1, 4],
  marks: [[1, 2], [1, 4]],
  seconds: [12, 20],
} as const;

/** The same flags demonstrate a four-guest Search and Ranking in The Cavalcade. */
export const CAVALCADE_EXAMPLE = {
  ...PAGEANT_EXAMPLE,
  marks: [...PAGEANT_EXAMPLE.marks, [4, 5], []],
  seconds: [...PAGEANT_EXAMPLE.seconds, 9, null],
} as const;
