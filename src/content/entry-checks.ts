import type { CaptionCue, ExplainerDef, MatchDef, RulesCard } from "../shared/types";

/** What a match lacks for the library: its explainer metadata, rules summary, structured Rules card, Arabic translation and both think times. Empty when it is complete. */
export function entryProblems(def: MatchDef): string[] {
  const problems: string[] = [];
  const text = (t: unknown) => typeof t === "string" && t.trim().length > 0;
  const list = (x: unknown) => Array.isArray(x) && x.length > 0 && x.every(text);
  const validCard = (c: unknown): c is RulesCard => {
    if (typeof c !== "object" || c === null) return false;
    const card = c as Partial<RulesCard>;
    return text(card.goal) && list(card.play) && list(card.win) && list(card.limits);
  };
  const validCue = (c: unknown, dur: number): c is CaptionCue => {
    if (typeof c !== "object" || c === null) return false;
    const cue = c as Partial<CaptionCue>;
    return (
      typeof cue.startSeconds === "number" &&
      typeof cue.endSeconds === "number" &&
      Number.isFinite(cue.startSeconds) &&
      Number.isFinite(cue.endSeconds) &&
      0 <= cue.startSeconds &&
      cue.startSeconds < cue.endSeconds &&
      cue.endSeconds <= dur &&
      text(cue.text)
    );
  };
  const validExplainer = (e: unknown): e is ExplainerDef => {
    if (typeof e !== "object" || e === null) return false;
    const ex = e as Partial<ExplainerDef>;
    if (!text(ex.video)) return false;
    if (typeof ex.durationSeconds !== "number" || !Number.isFinite(ex.durationSeconds) || ex.durationSeconds <= 0) return false;
    if (!ex.script || !text(ex.script.en)) return false;
    if (ex.script.ar !== undefined && !text(ex.script.ar)) return false;
    if (!ex.captions || !Array.isArray(ex.captions.en) || ex.captions.en.length === 0) return false;
    if (ex.captions.en.some((c) => !validCue(c, ex.durationSeconds!))) return false;
    if (ex.captions.ar !== undefined && (!Array.isArray(ex.captions.ar) || ex.captions.ar.length === 0 || ex.captions.ar.some((c) => !validCue(c, ex.durationSeconds!)))) return false;
    return true;
  };
  if (!validExplainer(def.explainer)) problems.push("explainer");
  if (!text(def.rulesSummary)) problems.push("rules summary");
  if (!validCard(def.rulesCard)) problems.push("Rules card");
  const ar = def.translations?.ar;
  if (!ar || !text(ar.name) || !text(ar.rulesSummary) || !validCard(ar.rulesCard) || !def.explainer?.captions?.ar?.length) problems.push("Arabic translation");
  const t = def.thinkSeconds;
  if (!t || !(t.first > 0) || !(t.later > 0)) problems.push("think times");
  const range = def.kind === "duel" ? [2, 2] : def.kind === "salon" ? [3, 8] : null;
  const counts = def.guestCounts;
  if (!range || !Array.isArray(counts) || counts.length === 0 || counts.some((n) => !Number.isInteger(n) || n < range[0]! || n > range[1]!)) problems.push("guest counts");
  return problems;
}
