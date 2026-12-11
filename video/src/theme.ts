export const PALETTE = {
  ink: "#12121a",
  inkElevated: "#1c1a27",
  inkCard: "#231e2c",
  leaf: "#c9a24a",
  leafSoft: "rgba(201, 162, 74, 0.38)",
  paper: "#efe6d2",
  gold: "#d6a823",
  silver: "#c3c9d6",
  red: "#c8352c",
  crimsonSoft: "#e46a5e",
  emerald: "#1d9a6b",
  sapphire: "#2f60cc",
  amethyst: "#8a4fbf",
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

export const WEAVE_LIGHT_INK = new Set(["C", "D", "K", "N", "F", "Y"]);
export const WEAVE_ANCHORS: Record<string, string> = {
  X: "#4a4a58",
  Y: "#cfcac0",
};

export function weaveTextInk(letter: string): string {
  return WEAVE_LIGHT_INK.has(letter) ? PALETTE.ink : "#ffffff";
}

export interface FigureSpec {
  id: string;
  emblem: string;
  offsets: ReadonlyArray<readonly [number, number]>;
}

const STRAIGHT: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAGONAL: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export const QUADRILLE_FIGURES: readonly FigureSpec[] = [
  { id: "glide", emblem: "✚", offsets: STRAIGHT },
  { id: "turn", emblem: "✱", offsets: [...STRAIGHT, ...DIAGONAL] },
  { id: "leap", emblem: "⇉", offsets: STRAIGHT.map(([r, c]) => [r * 2, c * 2] as const) },
  { id: "sweep", emblem: "✖", offsets: [...DIAGONAL, ...DIAGONAL.map(([r, c]) => [r * 2, c * 2] as const)] },
  {
    id: "gallop",
    emblem: "♞",
    offsets: [
      [2, 1],
      [2, -1],
      [-2, 1],
      [-2, -1],
      [1, 2],
      [1, -2],
      [-1, 2],
      [-1, -2],
    ],
  },
];
