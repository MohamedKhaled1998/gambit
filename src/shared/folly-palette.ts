import type { FollyBlock, FollyOp } from "./types";

export const FOLLY_MIN_DELTA_E = 20;

export interface FollySwatch {
  readonly bg: string;
  readonly fg: string;
}

/**
 * Canonical Jewel palette for The Folly and The Follies.
 * Every pair among the 5 Jewel colours and the midnight-ink background (#12121a)
 * maintains CIELAB ΔE >= 20 (both CIE76 and CIEDE2000) under normal vision and
 * simulated protanopia, deuteranopia, and tritanopia, with >= 4.5:1 text contrast.
 */
export const FOLLY_PALETTE = {
  background: "#12121a",
  capstone: { bg: "#2c3f99", fg: "#f3d77e" },
  plus: { bg: "#149696", fg: "#12121a" },
  minus: { bg: "#aa223b", fg: "#ffffff" },
  times: { bg: "#db7b06", fg: "#12121a" },
  floor: { bg: "#f8e6a0", fg: "#f8e6a0" },
} as const satisfies {
  background: string;
  capstone: FollySwatch;
  plus: FollySwatch;
  minus: FollySwatch;
  times: FollySwatch;
  floor: FollySwatch;
};

/** CSS custom properties injecting `FOLLY_PALETTE` into client Folly boards and drag ghosts. */
export const FOLLY_CSS_VARS = {
  "--folly-c-bg": FOLLY_PALETTE.capstone.bg,
  "--folly-c-fg": FOLLY_PALETTE.capstone.fg,
  "--folly-p-bg": FOLLY_PALETTE.plus.bg,
  "--folly-p-fg": FOLLY_PALETTE.plus.fg,
  "--folly-m-bg": FOLLY_PALETTE.minus.bg,
  "--folly-m-fg": FOLLY_PALETTE.minus.fg,
  "--folly-x-bg": FOLLY_PALETTE.times.bg,
  "--folly-x-fg": FOLLY_PALETTE.times.fg,
  "--folly-floor": FOLLY_PALETTE.floor.bg,
} as const;

export type FollyBlockRole = "capstone" | "plus" | "minus" | "times";

const OP_ROLE: Record<FollyOp, Exclude<FollyBlockRole, "capstone">> = {
  "+": "plus",
  "−": "minus",
  "×": "times",
};

const ROLE_CSS: Record<FollyBlockRole, "c" | "p" | "m" | "x"> = {
  capstone: "c",
  plus: "p",
  minus: "m",
  times: "x",
};

/** Maps a Folly block to its Jewel palette role. */
export function follyBlockRole(block: FollyBlock): FollyBlockRole {
  return block.kind === "capstone" ? "capstone" : OP_ROLE[block.op];
}

/** Maps a Folly block to its CSS modifier class (`c`, `p`, `m`, `x`). */
export function follyBlockCssClass(block: FollyBlock): "c" | "p" | "m" | "x" {
  return ROLE_CSS[follyBlockRole(block)];
}

/** Formats a Folly block's printed label: number only on Capstones, sign + number on Bricks. */
export function follyBlockLabel(block: FollyBlock): string {
  return block.kind === "capstone" ? String(block.n) : `${block.op}${block.n}`;
}
