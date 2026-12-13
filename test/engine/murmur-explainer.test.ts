import { describe, expect, it } from "vitest";
import nearnessJson from "../../src/content/murmur/nearness.json";
import passwordsJson from "../../src/content/murmur/passwords.json";
import vocabularyJson from "../../src/content/murmur/vocabulary.json";
import paceJson from "../../content/narration/pace.json";
import { entryProblems } from "../../src/content/entry-checks";
import { LIBRARY } from "../../src/content/library";
import { MURMUR_WORKED_EXAMPLE, THE_MURMUR } from "../../src/content/murmur";
import { narrationScript } from "../../src/content/narration-script";
import { apply, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import type { GameState, GuestView, MurmurView } from "../../src/shared/types";
import { intoPlay, must, playMatch } from "./sim";

const T0 = 1_000;

const salonFoyer = (n: number, seed = 5): GameState => {
  let s = newGame(seed, "salon");
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
};

const onlyMurmur = (n: number, seed = 5, length: "single" | "three" | "five" = "three"): GameState => {
  let s = must(salonFoyer(n, seed), { type: "setSoireeLength", guest: "g0", length }, 0);
  s = must(s, { type: "setAllowedMatches", guest: "g0", matches: ["the-murmur"] }, 0);
  return must(s, { type: "start", guest: "g0" }, T0);
};

const matchView = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match;

const murmurView = (s: GameState, g = "g0"): MurmurView => {
  const v = matchView(s, g).view;
  if (v?.type !== "murmur") throw new Error("not at a Murmur view");
  return v;
};

describe("The Murmur in the library", () => {
  it("is in LIBRARY, is Salon-only for 3 to 6 guests, and passes entryProblems", () => {
    expect(LIBRARY).toContain(THE_MURMUR);
    expect(LIBRARY.filter((m) => m.kind === "duel")).not.toContain(THE_MURMUR);
    expect(entryProblems(THE_MURMUR)).toEqual([]);
  });

  it("holds the settings from match-library.md without embedding nearness.json (ADR 0005)", () => {
    expect(THE_MURMUR).toMatchObject({
      id: "the-murmur",
      name: "The Murmur",
      type: "murmur",
      kind: "salon",
      guestCounts: [3, 4, 5, 6],
      dealtCount: 3,
      chooseSeconds: 10,
      veils: 3,
      bar: 95,
      murmursPerVeil: 6,
      searchSeconds: 45,
      hunchSeconds: 25,
      revealBeat1Seconds: 2,
      revealBeat2Seconds: 3,
      shownSeconds: 4,
      keeperRoses: [1, 2, 3],
      listenerRoses: [3, 2, 1],
      thinkSeconds: { first: 90, later: 30 },
    });
    expect(THE_MURMUR.vocabulary).toEqual(vocabularyJson.map((v) => v.id));
    expect(THE_MURMUR.passwordBank).toEqual(Object.keys(passwordsJson));
    expect("nearness" in THE_MURMUR).toBe(false);
    expect(JSON.stringify(THE_MURMUR)).not.toContain("99.9");
  });

  it("uses the approved Arabic glossary terms in translations.ar and explainer.script.ar", () => {
    const ar = THE_MURMUR.translations!.ar!;
    expect(ar.name).toBe("الهمس");
    const required = [
      "الهمس",
      "الحارس",
      "حراسة",
      "منصت",
      "كلمة السرّ",
      "همسة",
      "القُرب",
      "العتبة",
      "ستار",
      "صدى",
      "حَدْس",
      "ورود",
    ];
    const cardText = [ar.name, ar.rulesSummary, ar.rulesCard.goal, ...ar.rulesCard.play, ...ar.rulesCard.win, ...ar.rulesCard.limits].join(" ");
    const explainerAr = THE_MURMUR.explainer.script.ar!;
    for (const term of required) {
      expect(cardText, `missing "${term}" in translations.ar`).toContain(term);
      expect(explainerAr, `missing "${term}" in explainer.script.ar`).toContain(term);
    }
  });

  it("is drawn by a Soirée of 3 to 6 guests and never for 7 or 8 guests", () => {
    for (const n of [3, 4, 5, 6]) {
      const drawn = new Set<string>();
      for (let seed = 1; seed <= 30; seed++) {
        const s = must(salonFoyer(n, seed), { type: "start", guest: "g0" }, T0);
        drawn.add(matchView(s).matchId);
      }
      expect(drawn, `${n} guests`).toContain("the-murmur");
    }
    for (const n of [7, 8]) {
      const s = must(salonFoyer(n), { type: "setAllowedMatches", guest: "g0", matches: ["the-murmur"] }, 0);
      expect(apply(s, { type: "start", guest: "g0" }, T0)).toEqual({ ok: false, reason: "no allowed match fits these guests" });
    }
  });
});

describe("The Murmur's worked example data, explainer and narration", () => {
  const explainerMs = THE_MURMUR.explainer.durationSeconds * 1000;

  it("lasts 45 to 75 s and has narration pace entries within the build's range", () => {
    expect(THE_MURMUR.explainer.video).toBe("murmur");
    expect(explainerMs).toBeGreaterThanOrEqual(45_000);
    expect(explainerMs).toBeLessThanOrEqual(75_000);
    for (const locale of ["en", "ar"]) {
      const pace = (paceJson as Record<string, number>)[`${locale}/murmur`];
      expect(pace).toBeGreaterThanOrEqual(0.8);
      expect(pace).toBeLessThanOrEqual(1.2);
    }
  });

  it("puts en/murmur and ar/murmur in narrationScript(LIBRARY)", () => {
    const lines = narrationScript(LIBRARY).map((l) => l.id);
    expect(lines).toContain("en/murmur");
    expect(lines).toContain("ar/murmur");
  });

  it("stores the spec's worked example Nearness figures as structured data and documents any table drift", () => {
    expect(MURMUR_WORKED_EXAMPLE.password).toEqual({ id: "honey", en: "honey", ar: "عسل" });
    expect(MURMUR_WORKED_EXAMPLE.veil1.murmurs).toEqual([
      { id: "bee", en: "bee", ar: "نحلة", nearness: 92.4 },
      { id: "hive", en: "hive", ar: "خلية", nearness: 96.8 },
    ]);
    expect(MURMUR_WORKED_EXAMPLE.veil1.hunches).toEqual([
      { id: "wax", en: "wax", ar: "شمع" },
      { id: "sugar", en: "sugar", ar: "سكر" },
      { id: "nectar", en: "nectar", ar: "رحيق" },
    ]);
    expect(MURMUR_WORKED_EXAMPLE.veil1.keeperRoses).toBe(1);
    expect(MURMUR_WORKED_EXAMPLE.veil2).toEqual({
      echo: { id: "jar", en: "jar", ar: "برطمان", nearness: 95.6 },
      winningHunch: { id: "honey", en: "honey", ar: "عسل" },
      listenerRoses: 2,
    });

    // Check against the bundled table: every word id exists in vocabulary.json, and record the real table values
    // (bee: 96.7 vs 92.4, hive: 95.9 vs 96.8, jar: 18.6 vs 95.6 — worked example figures stay per Ticket 7).
    const vocabIds = new Set(vocabularyJson.map((v) => v.id));
    for (const id of ["honey", "bee", "hive", "wax", "sugar", "nectar", "jar"]) {
      expect(vocabIds.has(id)).toBe(true);
    }
    const honeyRow = new Map((nearnessJson as unknown as Record<string, [string, number][]>).honey);
    expect(MURMUR_WORKED_EXAMPLE.tableValues).toEqual({
      bee: honeyRow.get("bee"),
      hive: honeyRow.get("hive"),
      jar: honeyRow.get("jar"),
    });

    // Both English and Arabic explainer scripts reference the worked example words and Nearness percentages.
    for (const n of ["92.4%", "96.8%", "95.6%"]) {
      expect(THE_MURMUR.explainer.script.en).toContain(n);
      expect(THE_MURMUR.explainer.script.ar).toContain(n);
    }
    for (const w of ["honey", "bee", "hive", "wax", "sugar", "nectar", "jar"]) {
      expect(THE_MURMUR.explainer.script.en.toLowerCase()).toContain(w);
    }
    for (const w of ["عسل", "نحلة", "خلية", "شمع", "سكر", "رحيق", "برطمان"]) {
      expect(THE_MURMUR.explainer.script.ar).toContain(w);
    }
  });

  it("opens first play with the explainer video, 90 s think time, then play, and 30 s think time on a later play", () => {
    let s = onlyMurmur(4, 7, "three");
    expect(matchView(s).intro).toMatchObject({ step: "video", deadline: T0 + explainerMs });

    s = must(s, { type: "tick" }, T0 + explainerMs);
    expect(matchView(s).intro).toMatchObject({ step: "think", deadline: T0 + explainerMs + 90_000 });

    s = intoPlay(s, T0 + explainerMs + 1_000);
    expect(matchView(s).intro).toBeNull();
    expect(murmurView(s)).toMatchObject({ step: "choose", keeping: 1, veil: 0 });

    // Run match 1 to completion on its deadlines -> break -> match 2 opens directly in 30 s think time.
    let at = T0 + explainerMs + 1_000;
    for (let i = 0; i < 400 && s.phase === "match"; i++) {
      const dl = nextDeadline(s);
      if (dl === null) break;
      at = dl;
      s = must(s, { type: "tick" }, at);
    }
    expect(s.phase).toBe("break");
    at = nextDeadline(s)!;
    s = must(s, { type: "tick" }, at);
    expect(s.phase).toBe("match");
    expect(matchView(s).intro).toMatchObject({ step: "think", deadline: at + 30_000 });
  });
});

describe("The Murmur simulated runs at 3, 4, 5 and 6 guests", () => {
  for (const count of [3, 4, 5, 6]) {
    it(`completes a full Keeping sequence to a Ranking for ${count} guests`, () => {
      let s = intoPlay(onlyMurmur(count, 11, "single"), T0);
      let at = T0;
      for (let guard = 0; guard < 120 && s.phase === "match"; guard++) {
        const v = murmurView(s);
        if (v.step === "choose") {
          const keeper = v.keeper!;
          const choices = murmurView(s, keeper).choices!;
          s = must(s, { type: "choose", guest: keeper, password: choices[0]! }, ++at);
          continue;
        }
        if (v.step === "search") {
          const keeper = v.keeper!;
          const pw = murmurView(s, keeper).password!;
          const banned = new Set((passwordsJson as Record<string, string[]>)[pw]!);
          const hot = (nearnessJson as unknown as Record<string, [string, number][]>)[pw]!.find(([w, p]) => p >= 95 && !banned.has(w))![0];
          s = must(s, { type: "murmur", guest: keeper, word: hot }, ++at);
          continue;
        }
        if (v.step === "hunch") {
          const keeper = v.keeper!;
          const pw = murmurView(s, keeper).password!;
          for (const g of s.guests.map((x) => x.id)) {
            if (g === keeper) continue;
            // First Listener seals a right Hunch on Veil 1 to award Roses and end the Keeping cleanly.
            const hunchWord = g === s.guests.find((x) => x.id !== keeper)!.id ? pw : "wax";
            s = must(s, { type: "hunch", guest: g, word: hunchWord }, ++at);
          }
          continue;
        }
        const dl = nextDeadline(s);
        if (dl === null) break;
        at = dl;
        s = must(s, { type: "tick" }, at);
      }
      expect(s.phase).toBe("ended");
      const ended = viewFor(s, "g0") as Extract<GuestView, { phase: "ended" }>;
      expect(ended.match?.ranking.flat().sort()).toEqual(s.guests.map((g) => g.id).sort());
      expect(ended.match?.murmur).toMatchObject({ type: "murmur" });
    });
  }

  it("settles cleanly through sim's playMatch helper", () => {
    const s = playMatch(onlyMurmur(4, 5, "single"), "g0", T0 + 100);
    expect(s.phase).toBe("ended");
    const v = viewFor(s, "g0") as Extract<GuestView, { phase: "ended" }>;
    expect(v.match?.ranking[0]).toEqual(["g0"]);
    expect(v.match?.murmur).toMatchObject({ type: "murmur" });
  });
});
