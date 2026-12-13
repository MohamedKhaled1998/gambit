/** The library's worked example, with an original four-by-two Search grid. */
export const PAGEANT_EXAMPLE = {
  sequence: ["CA", "NP", "CH", "KE"],
  grid: ["JP", "CA", "PE", "US", "CH", "DK", "DE", "NZ"],
  truth: [1, 4],
  marks: [[1, 2], [1, 4]],
  seconds: [12, 20],
} as const;
