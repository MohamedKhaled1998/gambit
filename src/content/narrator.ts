import type { LineId } from "../shared/types";

/**
 * The Narrator's lines: an unseen, unnamed voice of the house, playful and wry, speaking to the guest
 * as "you". It never speaks a guest's name and never gives away hidden information, so every line is
 * fixed text. A line plays in full the first time and as a short announcement after.
 */
export interface NarratorLineDef {
  /** The full line, with the seconds it takes (up to 20). */
  first: string;
  seconds: number;
  /** The short announcement that replaces it later. */
  short: string;
}

/** The Narrator's lines by id. None yet: each match's explainer video and the series' phases bring theirs. */
export const NARRATOR: Record<LineId, NarratorLineDef> = {};
