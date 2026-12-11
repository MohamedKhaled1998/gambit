import { describe, expect, it } from "vitest";
import { LIBRARY } from "../../src/content/library";
import { SECRET_CODES, checkSecret } from "../../src/engine/cipher/secret";
import { DICTIONARIES, ORDINAL_KEYS, count, errorText, fill, matchCard, matchName, matchSummary, named, parseLocale, pathText, secretText, text, weaveEndText, type UiKey } from "../../src/i18n";
import { ar } from "../../src/i18n/ar";
import { en } from "../../src/i18n/en";

const PLURAL_FORM = /_(zero|one|two|few|many|other)$/;
const placeholders = (s: string) => new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!));
const nonEmpty = (s: unknown) => typeof s === "string" && s.trim().length > 0;
/** Arabic-Indic and Eastern Arabic-Indic digits: the Arabic UI uses 0-9 throughout. */
const EASTERN_DIGITS = /[٠-٩۰-۹]/;

const uiKeys = Object.keys(en.ui) as UiKey[];
const pluralBases = [...new Set(uiKeys.filter((k) => PLURAL_FORM.test(k)).map((k) => k.replace(PLURAL_FORM, "")))];
const arCardinal = new Intl.PluralRules("ar").resolvedOptions().pluralCategories;
const arOrdinal = new Intl.PluralRules("ar", { type: "ordinal" }).resolvedOptions().pluralCategories;

describe("the Arabic dictionary holds every English key", () => {
  const sections = ["rejection", "serverError", "secret", "path", "weaveEnd"] as const;

  it("has a non-empty Arabic string for every English UI key", () => {
    const missing = uiKeys.filter((k) => !PLURAL_FORM.test(k)).filter((k) => !nonEmpty(ar.ui[k]));
    expect(missing).toEqual([]);
  });

  it("has the plural forms Arabic counts with for every counted key", () => {
    const missing: string[] = [];
    for (const base of pluralBases) {
      const forms = (ORDINAL_KEYS as readonly string[]).includes(base) ? arOrdinal : arCardinal;
      for (const form of forms) if (!nonEmpty(ar.ui[`${base}_${form}`])) missing.push(`${base}_${form}`);
    }
    expect(missing).toEqual([]);
  });

  it("has an Arabic string for every rejection, server error, Cipher validation reason, Weave path reason and round ending", () => {
    for (const section of sections) {
      const missing = Object.keys(en[section]).filter((k) => !nonEmpty((ar[section] as Record<string, string>)[k]));
      expect(missing, section).toEqual([]);
    }
  });

  it("has an Arabic string for every Cipher validation code the rules engine can give", () => {
    expect(Object.keys(en.secret).sort()).toEqual([...SECRET_CODES].sort());
    expect(Object.keys(ar.secret).sort()).toEqual([...SECRET_CODES].sort());
  });

  it("has no Arabic key the English dictionary lacks", () => {
    const extra = Object.keys(ar.ui).filter((k) => !(k in en.ui) && !PLURAL_FORM.test(k));
    expect(extra).toEqual([]);
    for (const section of sections) expect(Object.keys(ar[section]).sort(), section).toEqual(Object.keys(en[section]).sort());
  });

  it("uses the same placeholders in Arabic as in English", () => {
    const wrong: string[] = [];
    for (const k of uiKeys) {
      if (PLURAL_FORM.test(k)) continue;
      const a = placeholders(ar.ui[k]!), e = placeholders(en.ui[k]);
      if (a.size !== e.size || [...e].some((p) => !a.has(p))) wrong.push(k);
    }
    // A plural form may leave `{n}` out ("one point"), but never invents a placeholder the key doesn't count with.
    for (const base of pluralBases) {
      const allowed = placeholders(en.ui[`${base}_other` as UiKey]);
      for (const form of arCardinal) for (const p of placeholders(ar.ui[`${base}_${form}`] ?? "")) if (!allowed.has(p)) wrong.push(`${base}_${form}`);
    }
    for (const section of ["rejection", "serverError", "secret", "path", "weaveEnd"] as const) {
      for (const k of Object.keys(en[section])) {
        const a = placeholders((ar[section] as Record<string, string>)[k]!), e = placeholders((en[section] as Record<string, string>)[k]!);
        if (a.size !== e.size || [...e].some((p) => !a.has(p))) wrong.push(`${section}.${k}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("keeps the bold marks in step, and uses only Western digits", () => {
    const bold = (s: string) => (s.match(/\*\*/g) ?? []).length;
    const wrong = uiKeys.filter((k) => !PLURAL_FORM.test(k) && bold(ar.ui[k]!) !== bold(en.ui[k]));
    expect(wrong).toEqual([]);
    const all = [...Object.values(ar.ui), ...Object.values(ar.rejection), ...Object.values(ar.serverError), ...Object.values(ar.secret), ...Object.values(ar.path), ...Object.values(ar.weaveEnd)];
    expect(all.filter((s) => EASTERN_DIGITS.test(s))).toEqual([]);
  });

  it("holds Arabic text, not English, for every key", () => {
    const latin = (s: string) => !/[؀-ۿ]/.test(s);
    const notArabic = uiKeys.filter((k) => !PLURAL_FORM.test(k) && latin(ar.ui[k]!) && !/^[\s{}\d·:/%+\-–—★✓✕▶⏸⚠🔊⌫|().,'"]*$/.test(ar.ui[k]!.replace(/\{\w+\}/g, "")));
    expect(notArabic).toEqual([]);
  });
});

describe("every match in the library has Arabic text", () => {
  for (const m of LIBRARY) {
    it(`gives ${m.name} an Arabic name, rules summary and Rules card`, () => {
      const t = m.translations?.ar;
      expect(nonEmpty(t?.name)).toBe(true);
      expect(nonEmpty(t?.rulesSummary)).toBe(true);
      expect(nonEmpty(t?.rulesCard.goal)).toBe(true);
      for (const part of ["play", "win", "limits"] as const) {
        expect(t?.rulesCard[part].length, part).toBeGreaterThan(0);
        expect(t?.rulesCard[part].every(nonEmpty), part).toBe(true);
      }
      expect(t?.rulesCard.play.length).toBe(m.rulesCard.play.length);
      expect(t?.rulesCard.win.length).toBe(m.rulesCard.win.length);
      expect(t?.rulesCard.limits.length).toBe(m.rulesCard.limits.length);
    });

    it(`gives ${m.name} an Arabic caption for every English cue, in step`, () => {
      const cues = m.explainer.captions;
      expect(cues.ar?.length).toBe(cues.en.length);
      cues.ar?.forEach((c, i) => {
        expect(c.startSeconds).toBe(cues.en[i]!.startSeconds);
        expect(c.endSeconds).toBe(cues.en[i]!.endSeconds);
        expect(nonEmpty(c.text)).toBe(true);
      });
    });

    it(`uses Western digits only in the Arabic text of ${m.name}`, () => {
      const t = m.translations!.ar!;
      const all = [t.name, t.rulesSummary, t.rulesCard.goal, ...t.rulesCard.play, ...t.rulesCard.win, ...t.rulesCard.limits, ...(m.explainer.captions.ar ?? []).map((c) => c.text)];
      expect(all.filter((s) => EASTERN_DIGITS.test(s))).toEqual([]);
    });
  }

  it("has a distinct Arabic name for each match", () => {
    expect(new Set(LIBRARY.map((m) => m.translations!.ar!.name)).size).toBe(LIBRARY.length);
  });
});

describe("looking text up", () => {
  it("fills placeholders, with a number as a Western digit", () => {
    expect(text("en", "foyer.seatsTaken", { seats: 1, total: 2 })).toBe("1 of 2 seats taken.");
    expect(text("ar", "foyer.seatsTaken", { seats: 1, total: 2 })).toBe("1 من 2 مقاعد مشغولة.");
  });

  it("isolates a name inside an Arabic sentence so its own direction can't scramble the line, and leaves English alone", () => {
    expect(text("ar", "cipher.secretOf", { name: "Ben" })).toBe("سرّ ⁨Ben⁩");
    expect(text("en", "cipher.secretOf", { name: "Ben" })).toBe("Ben's secret");
  });

  it("picks Arabic's own plural form for a count", () => {
    expect(count("ar", "end.points", 0)).toBe("لا نقاط");
    expect(count("ar", "end.points", 1)).toBe("نقطة واحدة");
    expect(count("ar", "end.points", 2)).toBe("نقطتان");
    expect(count("ar", "end.points", 3)).toBe("3 نقاط");
    expect(count("ar", "end.points", 11)).toBe("11 نقطة");
    expect(count("ar", "end.points", 100)).toBe("100 نقطة");
  });

  it("picks English's plural form for a count, and 'zero' where a key has one", () => {
    expect(count("en", "end.points", 1)).toBe("1 point");
    expect(count("en", "end.points", 4)).toBe("4 points");
    expect(count("en", "mask.feathers", 0)).toBe("no feathers");
    expect(count("en", "mask.feathers", 2)).toBe("2 feathers");
  });

  it("writes a place as an English ordinal and as an Arabic one", () => {
    const ord = (locale: "en" | "ar", n: number) => count(locale, "salon.place", n, undefined, "ordinal");
    expect([1, 2, 3, 4, 11, 21].map((n) => ord("en", n))).toEqual(["1st", "2nd", "3rd", "4th", "11th", "21st"]);
    expect(ord("ar", 2)).toBe("المركز 2");
  });

  it("words a rejection by its typed reason in each language", () => {
    expect(errorText("en", "it isn't your turn")).toBe("It isn't your turn.");
    expect(errorText("ar", "it isn't your turn")).toBe(ar.rejection["it isn't your turn"]);
    expect(errorText("ar", "no such game")).toBe(ar.serverError["no such game"]);
  });

  it("shows a reason it doesn't know as it came, never blank", () => {
    expect(errorText("ar", "something new")).toBe("something new");
  });

  it("words why a Cipher secret isn't valid, from its typed code", () => {
    const short = checkSecret([..."1+1=2"]);
    expect(short.ok).toBe(false);
    if (short.ok) return;
    expect(secretText("en", short)).toBe("a secret takes exactly 9 tiles (5 so far)");
    expect(secretText("ar", short)).toBe("يتألف السرّ من 9 بلاطات بالضبط (وُضع منها 5 حتى الآن)");
    const unequal = checkSecret([..."123+4=128"]);
    if (!unequal.ok) expect(secretText("ar", unequal)).toBe(ar.secret.unequal);
  });

  it("words a Weave path reason and a round ending in each language", () => {
    expect(pathText("ar", "not joined yet")).toBe(ar.path["not joined yet"]);
    expect(weaveEndText("en", "proved")).toBe("The Knot was unravelled.");
    expect(weaveEndText("ar", "proved")).toBe(ar.weaveEnd.proved);
  });

  it("names a match, its rules summary and its Rules card in Arabic by the id the view carries, never by its English words", () => {
    const cipher = LIBRARY.find((m) => m.id === "the-cipher")!;
    expect(matchName("ar", cipher.id, cipher.name)).toBe(cipher.translations!.ar!.name);
    expect(matchSummary("ar", cipher.id, cipher.rulesSummary)).toBe(cipher.translations!.ar!.rulesSummary);
    expect(matchCard("ar", cipher.id, cipher.rulesCard)).toEqual(cipher.translations!.ar!.rulesCard);
    expect(matchName("en", cipher.id, cipher.name)).toBe(cipher.name);
    expect(matchName("ar", cipher.id, "An English name that was edited")).toBe(cipher.translations!.ar!.name);
    expect(matchName("ar", "no-such-match", "A match the library lacks")).toBe("A match the library lacks");
  });

  it("names a Weave board and a Quadrille Figure in Arabic, and keeps an unknown one as it came", () => {
    expect(named("ar", "board", "the-rings", "The Rings")).toBe(ar.ui["board.the-rings"]);
    expect(named("ar", "figure", "glide", "Glide")).toBe(ar.ui["figure.glide"]);
    expect(named("ar", "figure", "nope", "Nope")).toBe("Nope");
  });

  it("reads a saved language only when it is one the game has", () => {
    expect(parseLocale("ar")).toBe("ar");
    expect(parseLocale("fr")).toBeNull();
    expect(parseLocale(null)).toBeNull();
  });

  it("leaves a placeholder alone when no value is given for it", () => {
    expect(fill("en", "Hello {name}", {})).toBe("Hello {name}");
  });

  it("holds both languages in one table by locale", () => {
    expect(DICTIONARIES.en).toBe(en);
    expect(DICTIONARIES.ar).toBe(ar);
  });
});
