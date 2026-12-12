import { describe, expect, it } from "vitest";
import type { MatchDef } from "../../src/shared/types";
import type { NarratorLineDef } from "../../src/content/narrator";
import { LIBRARY as REAL_LIBRARY } from "../../src/content/library";
import { NARRATION_SETTINGS, NARRATION_LOCALES, manifestFor, narrationScript as script, pickLines, planBuild, type Existing } from "../../src/content/narration-script";

const NARRATOR: Record<string, NarratorLineDef> = {
  hello: { first: "Welcome to the house.", seconds: 5, short: "Welcome." },
  break: { first: "Take a breath.", seconds: 4, short: "Break." },
};
const LIBRARY = [
  {
    id: "the-cipher",
    explainer: {
      video: "cipher",
      durationSeconds: 50,
      script: { en: "Build a hidden nine-tile Secret.", ar: "ابنِ معادلة سرية." },
      captions: { en: [{ startSeconds: 0, endSeconds: 50, text: "Build a hidden nine-tile Secret." }] },
    },
  },
  {
    id: "the-weave",
    explainer: {
      video: "weave",
      durationSeconds: 52,
      script: { en: "Alternate placing coloured Threads." },
      captions: { en: [{ startSeconds: 0, endSeconds: 52, text: "Alternate placing coloured Threads." }] },
    },
  },
] as unknown as MatchDef[];
const narrationScript = (locales: readonly ("en" | "ar")[] = ["en"]) => script(LIBRARY, NARRATOR, locales);

const done = (lines = narrationScript()): Map<string, Existing> =>
  new Map(lines.map((l) => [l.id, { manifest: manifestFor(l, "voice-1"), wav: true, opus: true, aac: true }]));
const lookup = (m: Map<string, Existing>) => (id: string): Existing => m.get(id) ?? { manifest: null, wav: false, opus: false, aac: false };

describe("the narration content build", () => {
  it("scripts every Narrator line and per-locale explainer voiceover track, each with its own id", () => {
    const lines = narrationScript();
    const ids = lines.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of Object.keys(NARRATOR)) expect(ids).toEqual(expect.arrayContaining([`line-${id}-first`, `line-${id}-short`]));
    expect(ids).toContain("en/cipher");
    expect(ids).toContain("en/weave");
    expect(ids).not.toContain("ar/cipher");
  });

  it("supports multiple locales and skips matches without a script in that locale", () => {
    const lines = narrationScript(["en", "ar"]);
    const ids = lines.map((l) => l.id);
    expect(ids).toContain("en/cipher");
    expect(ids).toContain("en/weave");
    expect(ids).toContain("ar/cipher");
    expect(ids).not.toContain("ar/weave");
    expect(lines.find((l) => l.id === "ar/cipher")).toMatchObject({ locale: "ar", text: "ابنِ معادلة سرية." });
  });

  it("scripts nothing while the library and the Narrator have no lines", () => {
    expect(script([], {})).toEqual([]);
  });

  it("generates every line when nothing is built yet", () => {
    const lines = narrationScript();
    const plan = planBuild(lines, "voice-1", lookup(new Map()));
    expect(plan.generate).toHaveLength(lines.length);
  });

  it("does nothing, and so needs no API, when every file is up to date", () => {
    const plan = planBuild(narrationScript(), "voice-1", lookup(done()));
    expect(plan.generate).toEqual([]);
    expect(plan.encode).toEqual([]);
  });

  it("regenerates only a track whose script changed", () => {
    const lines = narrationScript();
    const files = done(lines);
    const changed = lines.map((l) => (l.id === "en/cipher" ? { ...l, text: l.text + " Win." } : l));
    const plan = planBuild(changed, "voice-1", lookup(files));
    expect(plan.generate.map((l) => l.id)).toEqual(["en/cipher"]);
  });

  it("regenerates everything when the voice changes", () => {
    const lines = narrationScript();
    expect(planBuild(lines, "voice-2", lookup(done(lines))).generate).toHaveLength(lines.length);
  });

  it("re-encodes from the WAV master, without the API, when an Opus or AAC file is missing", () => {
    const lines = narrationScript();
    const files = done(lines);
    files.set("en/cipher", { ...files.get("en/cipher")!, aac: false });
    const plan = planBuild(lines, "voice-1", lookup(files));
    expect(plan.generate).toEqual([]);
    expect(plan.encode.map((l) => l.id)).toEqual(["en/cipher"]);
  });

  it("keeps the script, model, voice and settings in each file's manifest, and never the API key", () => {
    const lines = narrationScript();
    const hello = manifestFor(lines.find((l) => l.id === "line-hello-first")!, "voice-1");
    expect(JSON.stringify(hello)).not.toMatch(/key|token|secret/i);
    const m = manifestFor(lines.find((l) => l.id === "en/cipher")!, "voice-1");
    expect(m).toMatchObject({ id: "en/cipher", locale: "en", model: NARRATION_SETTINGS.model, voiceId: "voice-1", settings: { provider: "ElevenLabs", seed: NARRATION_SETTINGS.seed, format: "wav_44100" } });
    expect(Object.keys(m)).not.toContain("apiKey");
    expect(JSON.stringify(m)).not.toMatch(/api[_-]?key|token/i);
  });

  it("speaks a line again when it is asked for by id, though its take is current", () => {
    const lines = narrationScript();
    const plan = planBuild(lines, "voice-1", lookup(done(lines)), ["en/weave"]);
    expect(plan.generate.map((l) => l.id)).toEqual(["en/weave"]);
    expect(plan.current).toHaveLength(lines.length - 1);
  });

  it("picks lines by id, or by an id prefix ending in *, and names the ids it doesn't know", () => {
    const { picked, unknown } = pickLines(narrationScript(), ["en/*", "line-hello-first", "line-nobody-short"]);
    expect(picked.map((l) => l.id)).toEqual(["line-hello-first", "en/cipher", "en/weave"]);
    expect(unknown).toEqual(["line-nobody-short"]);
  });

  it("produces distinct script hashes for different locales even if settings match", () => {
    const lines = narrationScript(["en", "ar"]);
    const en = manifestFor(lines.find((l) => l.id === "en/cipher")!, "voice-1");
    const ar = manifestFor(lines.find((l) => l.id === "ar/cipher")!, "voice-1");
    expect(en.scriptHash).not.toBe(ar.scriptHash);
  });

  it("builds English and Arabic voiceover tracks by default", () => {
    expect([...NARRATION_LOCALES]).toEqual(["en", "ar"]);
    expect(script(LIBRARY, NARRATOR).map((l) => l.id)).toEqual(expect.arrayContaining(["en/cipher", "ar/cipher"]));
  });

  it("speaks Arabic with the multilingual model, the same Narrator voice and settings, noting the locale in the manifest", () => {
    const line = narrationScript(["ar"]).find((l) => l.id === "ar/cipher")!;
    expect(manifestFor(line, "voice-1")).toMatchObject({ model: "eleven_multilingual_v2", locale: "ar", voiceId: "voice-1", script: "ابنِ معادلة سرية." });
  });
});

describe("the real library's explainer voiceover", () => {
  const real = script(REAL_LIBRARY, {}, ["en", "ar"]);
  const videos = [...new Set(REAL_LIBRARY.map((m) => m.explainer.video))];

  it("gives every match an explainer video with an English and an Arabic script", () => {
    for (const m of REAL_LIBRARY) {
      expect(m.explainer.video, m.name).toBeTruthy();
      expect(m.explainer.script.en.trim(), m.name).not.toBe("");
      expect(m.explainer.script.ar?.trim(), m.name).toBeTruthy();
    }
  });

  it("plans one en and one ar track per video, each in the media folder of its locale, with no API needed beyond speaking them", () => {
    const ids = real.map((l) => l.id);
    for (const v of videos) expect(ids).toEqual(expect.arrayContaining([`en/${v}`, `ar/${v}`]));
    expect(real).toHaveLength(videos.length * 2);
    const plan = planBuild(real, "voice-1", lookup(new Map()));
    expect(plan.generate).toHaveLength(videos.length * 2);
    expect(planBuild(real, "voice-1", lookup(done(real))).generate).toEqual([]);
  });

  it("speaks each Arabic script as its Arabic captions read, so the voiceover and the captions never drift", () => {
    for (const m of REAL_LIBRARY) expect(m.explainer.script.ar, m.name).toBe(m.explainer.captions.ar!.map((c) => c.text).join(" "));
  });

  it("gives every video's Arabic captions the same cues, in step, as its English ones", () => {
    for (const m of REAL_LIBRARY) {
      const { en, ar } = m.explainer.captions;
      expect(ar?.length, m.name).toBe(en.length);
      ar?.forEach((c, i) => expect([c.startSeconds, c.endSeconds, c.text.trim() !== ""], m.name).toEqual([en[i]!.startSeconds, en[i]!.endSeconds, true]));
    }
  });
});
