import type { Glow } from "../../shared/types";

/** How many rays mark each glow, so a glow is never told by brightness alone: 1 dim, 2 low, 3 bright, 4 brightest. */
const RAYS: Record<Glow, 1 | 2 | 3 | 4> = { dim: 1, low: 2, bright: 3, brightest: 4 };

/** The rays a Lantern of this glow carries, on every screen and in game text. */
export function raysOf(glow: Glow): 1 | 2 | 3 | 4 {
  return RAYS[glow];
}
