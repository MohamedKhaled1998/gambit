import { describe, expect, it } from "vitest";
import vocabulary from "../../src/content/murmur/vocabulary.json?raw";
import passwords from "../../src/content/murmur/passwords.json?raw";
import nearness from "../../src/content/murmur/nearness.json?raw";

describe("The Murmur's committed vocabulary", () => {
  const words = JSON.parse(vocabulary) as { id: string; en: string; ar: string }[];
  const ids = new Set(words.map(word => word.id));

  it("identifies one word per id and per normalised spelling in either language", () => {
    expect(words.length).toBeGreaterThan(0);
    expect(ids.size).toBe(words.length);
    for (const language of ["en", "ar"] as const) {
      const forms = new Map<string, string>();
      for (const word of words) {
        const form = word[language].trim().toLowerCase().normalize("NFC")
          .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\p{M}/gu, "");
        expect(form, word.id).not.toBe("");
        expect(forms.get(form), word.id + " shares " + form).toBeUndefined();
        forms.set(form, word.id);
      }
    }
  });

  const bank = JSON.parse(passwords) as Record<string, string[]>;

  it("draws each Password and its banned words from the vocabulary", () => {
    expect(Object.keys(bank).length).toBeGreaterThan(0);
    for (const [password, banned] of Object.entries(bank)) {
      expect(ids.has(password), password).toBe(true);
      expect(banned).toContain(password);
      for (const word of banned) expect(ids.has(word), password + " bans " + word).toBe(true);
    }
  });

  const rows = JSON.parse(nearness) as Record<string, [string, number][]>;

  it("ranks every other vocabulary entry exactly once for each Password", () => {
    expect(Object.keys(rows).sort()).toEqual(Object.keys(bank).sort());
    for (const [password, row] of Object.entries(rows)) {
      const remaining = new Set(ids);
      remaining.delete(password);
      const unexpected = row.find(([id]) => !remaining.delete(id));
      expect(unexpected, password).toBeUndefined();
      expect(remaining, password).toEqual(new Set());
    }
  });

  it("stores decreasing Nearness to one decimal, with exactly 15 words at or over the bar", () => {
    for (const [password, row] of Object.entries(rows)) {
      expect(row[0]?.[1], password).toBe(99.9);
      expect(row[14]?.[1], password).toBe(95);
      // Adjacent ranks can round to the same tenth.
      const invalid = row.find(([, pct], i) =>
        !Number.isFinite(pct) || !Number.isInteger(pct * 10) || pct < 0 ||
        (i > 0 && pct > row[i - 1]![1]));
      expect(invalid, password).toBeUndefined();
      expect(row.filter(([, pct]) => pct >= 95), password).toHaveLength(15);
    }
  });
});
