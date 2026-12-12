import { LIBRARY } from "../content/library";
import { raysOf } from "../engine/lanterns/glow";
import type { Glow, Locale, MatchDef, RulesCard } from "../shared/types";
import { en, type Dictionary } from "./en";
import { ar } from "./ar";

export type { Dictionary };
export { LOCALES, type Locale } from "../shared/types";

export const DICTIONARIES: Record<Locale, Dictionary> = { en, ar };

export type UiKey = keyof typeof en.ui;
/** The part of a plural key before its `_one` / `_other` suffix. */
export type PluralKey = { [K in UiKey]: K extends `${infer B}_other` ? B : never }[UiKey];
export type Params = Record<string, string | number>;

/** The plural keys that count places (1st, 2nd) rather than amounts; a language needs only the forms its ordinals use. */
export const ORDINAL_KEYS: readonly PluralKey[] = ["salon.place"];

/** First strong isolate and pop: keeps a name or sentence dropped into Arabic text from reordering what's around it. */
const FSI = "⁨";
const PDI = "⁩";

/** How each language writes the text direction of the page. */
export const DIRECTION: Record<Locale, "ltr" | "rtl"> = { en: "ltr", ar: "rtl" };

/** The language's own name, always shown in that language so a guest can find it. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ar: "العربية" };

/** Fills `{name}` placeholders; text values are isolated in Arabic, and every number stays a Western digit. */
export function fill(locale: Locale, template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = params[key];
    if (value === undefined) return whole;
    return locale === "ar" && typeof value === "string" && value !== "" ? `${FSI}${value}${PDI}` : String(value);
  });
}

/** One UI string, in this language, with its placeholders filled. */
export function text(locale: Locale, key: UiKey, params?: Params): string {
  return fill(locale, DICTIONARIES[locale].ui[key] ?? en.ui[key], params);
}

/** The string for a count (or, as `ordinal`, a place: 1st, 2nd): `{key}_zero` for none where there is one, else the language's plural form, else `{key}_other`. `{n}` is the count. */
export function count(locale: Locale, key: PluralKey, n: number, params?: Params, type: "cardinal" | "ordinal" = "cardinal"): string {
  const ui = DICTIONARIES[locale].ui as Record<string, string>;
  const form = type === "cardinal" && n === 0 && `${key}_zero` in ui ? "zero" : new Intl.PluralRules(locale, { type }).select(n);
  const template = ui[`${key}_${form}`] ?? ui[`${key}_other`]!;
  return fill(locale, template, { n, ...params });
}

/** A Lantern's glow named with its rays ("bright, 3-ray"), so game text never tells a glow by its brightness word alone. */
export function glowText(locale: Locale, glow: Glow): string {
  return text(locale, "lanterns.glowRays", { glow: text(locale, `lanterns.glow.${glow}`), rays: count(locale, "lanterns.rays", raysOf(glow)) });
}

/** A name looked up by its id under a key prefix (`board.the-rings`, `figure.glide`); an id the dictionary doesn't know keeps the name it came with. */
export function named(locale: Locale, prefix: "board" | "figure", id: string, fallback: string): string {
  return (DICTIONARIES[locale].ui as Record<string, string>)[`${prefix}.${id}`] ?? fallback;
}

/** How a Weave round ended, as a sentence. */
export function weaveEndText(locale: Locale, why: keyof Dictionary["weaveEnd"]): string {
  return DICTIONARIES[locale].weaveEnd[why];
}

/**
 * The words for a rejection or a server error, by its typed reason; an unknown reason is shown as it came.
 * `params` fill a rejection that names the match's own numbers (a refused Garland's range, copies and total).
 */
export function errorText(locale: Locale, reason: string, params?: Params): string {
  const d = DICTIONARIES[locale];
  const found = (d.rejection as Record<string, string>)[reason] ?? (d.serverError as Record<string, string>)[reason];
  return found === undefined ? reason : fill(locale, found, params);
}

/** Why a Cipher secret isn't valid yet, in this language. */
export function secretText(locale: Locale, check: { code: keyof Dictionary["secret"]; tiles?: number | undefined }): string {
  return fill(locale, DICTIONARIES[locale].secret[check.code], { n: check.tiles ?? 0 });
}

/** Why a Weave pair isn't joined yet, in this language. */
export function pathText(locale: Locale, reason: keyof Dictionary["path"]): string {
  return DICTIONARIES[locale].path[reason];
}

const BY_ID = new Map<string, MatchDef>(LIBRARY.map((m) => [m.id, m]));

/** A match's name in this language, by its id; a match not in the library keeps the name it came with. */
export function matchName(locale: Locale, id: string, name: string): string {
  return (locale === "en" ? undefined : BY_ID.get(id)?.translations?.[locale]?.name) ?? name;
}

/** A match's short rules in this language, by its id. */
export function matchSummary(locale: Locale, id: string, summary: string): string {
  return (locale === "en" ? undefined : BY_ID.get(id)?.translations?.[locale]?.rulesSummary) ?? summary;
}

/** A match's Rules card in this language, found by the match's id. */
export function matchCard(locale: Locale, matchId: string, card: RulesCard): RulesCard {
  return (locale === "en" ? undefined : BY_ID.get(matchId)?.translations?.[locale]?.rulesCard) ?? card;
}

/** Text with `**bold**` marks, split into plain and bold runs. */
export function boldRuns(s: string): { text: string; bold: boolean }[] {
  return s.split("**").map((part, i) => ({ text: part, bold: i % 2 === 1 })).filter((r) => r.text !== "");
}

/** Where a device keeps the language it was switched to. */
export const LOCALE_STORAGE_KEY = "two-faced.locale";

export function parseLocale(value: unknown): Locale | null {
  return value === "en" || value === "ar" ? value : null;
}
