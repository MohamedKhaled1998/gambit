import type { MatchDef, RulesCard } from "../shared/types";

/** What a match lacks for the library: its Prelude script, rules summary, structured Rules card and both think times. Empty when it is complete. */
export function entryProblems(def: MatchDef): string[] {
  const problems: string[] = [];
  const text = (t: unknown) => typeof t === "string" && t.trim().length > 0;
  const list = (x: unknown) => Array.isArray(x) && x.length > 0 && x.every(text);
  const validCard = (c: unknown): c is RulesCard => {
    if (typeof c !== "object" || c === null) return false;
    const card = c as Partial<RulesCard>;
    return text(card.goal) && list(card.play) && list(card.win) && list(card.limits);
  };
  if (!Array.isArray(def.prelude) || def.prelude.length === 0 || def.prelude.some((b) => !text(b.caption) || !(b.seconds > 0))) problems.push("Prelude script");
  if (def.type === "weave" && Array.isArray(def.prelude) && def.prelude.some((b) => !b.picture)) problems.push("Prelude pictures");
  if (def.type === "quadrille" && Array.isArray(def.prelude) && def.prelude.some((b) => !b.quadrille)) problems.push("Prelude pictures");
  if (def.type === "vigil" && Array.isArray(def.prelude) && def.prelude.some((b) => !b.vigil)) problems.push("Prelude pictures");
  if (def.type === "maskedHand" && Array.isArray(def.prelude) && def.prelude.some((b) => !b.maskedHand)) problems.push("Prelude pictures");
  if (!text(def.rulesSummary)) problems.push("rules summary");
  if (!validCard(def.rulesCard)) problems.push("Rules card");
  const t = def.thinkSeconds;
  if (!t || !(t.first > 0) || !(t.later > 0)) problems.push("think times");
  const range = def.kind === "duel" ? [2, 2] : def.kind === "salon" ? [3, 8] : null;
  const counts = def.guestCounts;
  if (!range || !Array.isArray(counts) || counts.length === 0 || counts.some((n) => !Number.isInteger(n) || n < range[0]! || n > range[1]!)) problems.push("guest counts");
  return problems;
}
