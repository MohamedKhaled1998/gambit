import type { NarratorLine } from "../shared/types";

/** The caption bar: the Narrator's line while it plays. Captions are always on. */
export function Caption({ narrator, now }: { narrator: NarratorLine | null; now: number }) {
  if (narrator && now >= narrator.startedAt && now < narrator.startedAt + narrator.seconds) return <p className="caption" role="status">{narrator.text}</p>;
  return null;
}
