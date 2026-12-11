export const PALETTE = {
  ink: "#12121a",
  leaf: "#c9a24a",
  paper: "#efe6d2",
  gold: "#d6a823",
  red: "#c8352c",
  crimsonSoft: "#e46a5e",
  emerald: "#1d9a6b",
  plum: "#7a2e55",
  plumBorder: "#f0c0d8",
  weaveBoard: "#ddd5c3",
  quadSquare: "#2a2236",
  hiddenTile: "#2a2a38",
} as const;

export const FONTS = {
  serif: '"Bodoni Moda", "Didot", "Georgia", "Times New Roman", serif',
  sans: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
} as const;

export const WEAVE_HUES: Record<string, string> = {
  A: "#c8392e",
  B: "#e5832a",
  C: "#ecc935",
  D: "#a3c83c",
  E: "#2d8a4e",
  F: "#2bb7a3",
  G: "#43a0e6",
  H: "#2a4bb0",
  I: "#8a4fc2",
  J: "#d9408c",
  K: "#f2a6c8",
  L: "#8a2433",
  M: "#7a5230",
  N: "#cdbb8c",
};

export const WEAVE_DARK_TEXT_LETTERS = new Set(["C", "D", "K", "N", "F", "Y"]);
export const WEAVE_ANCHORS: Record<string, string> = {
  X: "#4a4a58",
  Y: "#cfcac0",
};

export function weaveTextInk(letter: string): string {
  return WEAVE_DARK_TEXT_LETTERS.has(letter) ? PALETTE.ink : "#ffffff";
}
