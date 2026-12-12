import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DICTIONARIES, DIRECTION, LOCALES, LOCALE_NAMES, LOCALE_STORAGE_KEY, boldRuns, count, errorText, glowText, matchCard, matchName, matchSummary, named, parseLocale, pathText, secretText, text, weaveEndText, type Locale, type Params, type PluralKey, type UiKey } from "../i18n";

/** The device's saved language; English until a guest switches it. */
function loadLocale(): Locale {
  try { return parseLocale(localStorage.getItem(LOCALE_STORAGE_KEY)) ?? "en"; } catch { return "en"; }
}

/** Points the page's `lang` and `dir` at a language, so the browser mirrors the layout and picks the right font. */
function applyToDocument(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = DIRECTION[locale];
  document.title = DICTIONARIES[locale].ui["app.name"];
}

/** Everything a component needs to speak the device's language. */
export interface I18n {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** A UI string by key. */
  t: (key: UiKey, params?: Params) => string;
  /** A UI string that depends on a number (`end.points` → `{n} point(s)`). */
  n: (key: PluralKey, n: number, params?: Params) => string;
  /** A UI string for a place (`salon.place` → 1st, 2nd, 3rd). */
  ord: (key: PluralKey, n: number) => string;
  /** A UI string with `**bold**` marks, as nodes. */
  rich: (key: UiKey, params?: Params) => ReactNode;
  /** A rejection or server error by its typed reason, with the match's own numbers for one that names them. */
  error: (reason: string, params?: Params) => string;
  secret: (check: Parameters<typeof secretText>[1]) => string;
  path: (reason: Parameters<typeof pathText>[1]) => string;
  named: (prefix: "board" | "figure", id: string, fallback: string) => string;
  /** A Lantern's glow named with its rays ("bright, 3-ray"). */
  glow: (glow: Parameters<typeof glowText>[1]) => string;
  weaveEnd: (why: Parameters<typeof weaveEndText>[1]) => string;
  matchName: (id: string, name: string) => string;
  matchSummary: (id: string, summary: string) => string;
  matchCard: (matchId: string, card: Parameters<typeof matchCard>[2]) => ReturnType<typeof matchCard>;
}

function build(locale: Locale, setLocale: (l: Locale) => void): I18n {
  const bold = (s: string): ReactNode => boldRuns(s).map((r, i) => (r.bold ? <b key={i}>{r.text}</b> : r.text));
  return {
    locale,
    setLocale,
    t: (key, params) => text(locale, key, params),
    n: (key, n, params) => count(locale, key, n, params),
    ord: (key, n) => count(locale, key, n, undefined, "ordinal"),
    rich: (key, params) => bold(text(locale, key, params)),
    error: (reason, params) => errorText(locale, reason, params),
    secret: (check) => secretText(locale, check),
    path: (reason) => pathText(locale, reason),
    named: (prefix, id, fallback) => named(locale, prefix, id, fallback),
    glow: (g) => glowText(locale, g),
    weaveEnd: (why) => weaveEndText(locale, why),
    matchName: (id, name) => matchName(locale, id, name),
    matchSummary: (id, summary) => matchSummary(locale, id, summary),
    matchCard: (id, card) => matchCard(locale, id, card),
  };
}

const I18nContext = createContext<I18n>(build("en", () => {}));

/** Holds the device's language: saved on switching, and written to the page's `lang` and `dir`. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(loadLocale);
  useEffect(() => applyToDocument(locale), [locale]);
  const value = useMemo(() => build(locale, (l) => {
    try { localStorage.setItem(LOCALE_STORAGE_KEY, l); } catch { /* a private window can't save; the switch still holds for this visit */ }
    setLocaleState(l);
  }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = (): I18n => useContext(I18nContext);

/** A compact header toggle: one small pill naming the other language, so it adds no row to a screen. */
export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  const other: Locale = locale === "en" ? "ar" : "en";
  return <button type="button" className="language-pill" lang={other} aria-label={`${t("language.label")}: ${LOCALE_NAMES[other]}`} onClick={() => setLocale(other)}>{LOCALE_NAMES[other]}</button>;
}

/** The language toggle: one button per language, each named in its own script. */
export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="segmented language-switch" role="radiogroup" aria-label={t("language.label")}>
      {LOCALES.map((l) => (
        <button key={l} type="button" role="radio" lang={l} aria-checked={locale === l} className={locale === l ? "primary" : "secondary"} onClick={() => setLocale(l)}>{LOCALE_NAMES[l]}</button>
      ))}
    </div>
  );
}
