import { NARRATOR } from "../content/narrator";
import { ANNOUNCEMENT_MS, type GameState, type GuestId, type LineId, type NarratorLine } from "../shared/types";

/** The Narrator's lines: what plays before a phase, and when. Pure; `game.ts` calls in. */

/**
 * The Narrator speaks the line for the phase that opened at `at`: in full the first time this game, a short
 * announcement after. Returns the time the full line takes out of the phase, 0 for an announcement.
 */
export function narrate(s: GameState, id: LineId, at: number): number {
  const line = NARRATOR[id];
  if (!line) throw new Error(`the Narrator has no line "${id}"`);
  const first = !s.told.includes(id);
  if (first) s.told = [...s.told, id];
  const seconds = first ? line.seconds * 1000 : ANNOUNCEMENT_MS;
  s.narration = { id, first, startedAt: at, seconds };
  return first ? seconds : 0;
}

/** The line this guest hears. */
export function narratorView(s: GameState, _guest: GuestId): NarratorLine | null {
  const n = s.narration;
  const line = n && NARRATOR[n.id];
  return n && line ? { id: n.id, first: n.first, text: n.first ? line.first : line.short, startedAt: n.startedAt, seconds: n.seconds } : null;
}
