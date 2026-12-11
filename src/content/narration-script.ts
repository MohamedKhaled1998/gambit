import { LIBRARY } from "./library";
import type { MatchDef } from "../shared/types";
import { NARRATOR, type NarratorLineDef } from "./narrator";

/**
 * The Narrator's script as the content build sees it: every line to be spoken, a manifest per generated file,
 * and the plan that decides what the API must (re)generate. Pure; `scripts/build-narration.mjs` does the I/O.
 */

export type NarrationLocale = "en" | "ar";
/** The voiceover languages the build speaks by default: every explainer in English and in Modern Standard Arabic. */
export const NARRATION_LOCALES: readonly NarrationLocale[] = ["en", "ar"];

export interface ScriptLine {
  /** The file's name, without extension (e.g. `en/cipher` or `line-hello-first`); also the path under `narration/`. */
  id: string;
  text: string;
  /** Locale for per-locale explainer voiceover tracks; omitted for language-neutral/shared lines. */
  locale?: NarrationLocale;
}

/** The voice and settings every file is generated with, kept in each file's manifest. */
export const NARRATION_SETTINGS = {
  provider: "ElevenLabs",
  /** ElevenLabs' steadiest model on long-form narration. */
  model: "eleven_multilingual_v2",
  /** The ElevenLabs voice the Narrator speaks with; ELEVENLABS_VOICE_ID overrides it. */
  voice: "yxZuzyJawMRIjA3cs4TF",
  /** Stability above ElevenLabs' 0.5 default and a fixed seed, so every line sounds like the same Narrator. */
  stability: 0.7,
  similarityBoost: 0.8,
  style: 0,
  speakerBoost: true,
  seed: 20261210,
  /** Lossless 44.1 kHz WAV, which needs ElevenLabs' Pro tier; the build falls back to 24 kHz WAV, then MP3, on a lower one. */
  format: "wav_44100",
  aiGenerated: true,
} as const;

/** What is kept beside each WAV master: how it was made, so a take can be told from a stale one. */
export interface Manifest {
  id: string;
  script: string;
  locale?: NarrationLocale;
  model: string;
  voice: string;
  /** The voice's id at the provider; the key is never kept. */
  voiceId: string;
  settings: Record<string, unknown>;
  scriptHash: string;
}

/** Every line to speak: each Narrator line in full and short, and each explainer video voiceover track per requested locale. */
export function narrationScript(
  library: readonly MatchDef[] = LIBRARY,
  narrator: Record<string, NarratorLineDef> = NARRATOR,
  locales: readonly NarrationLocale[] = NARRATION_LOCALES,
): ScriptLine[] {
  const lines: ScriptLine[] = [];
  const seen = new Set<string>();
  for (const [id, line] of Object.entries(narrator)) {
    lines.push({ id: `line-${id}-first`, text: line.first }, { id: `line-${id}-short`, text: line.short });
  }
  for (const locale of locales) {
    for (const def of library) {
      const text = def.explainer.script[locale]?.trim();
      if (!text) continue;
      const id = `${locale}/${def.explainer.video}`;
      if (seen.has(id)) continue;
      seen.add(id);
      lines.push({ id, text, locale });
    }
  }
  return lines;
}

/** A small stable hash (FNV-1a) of what a take was made from. */
export function hashOf(...parts: string[]): string {
  let h = 0x811c9dc5;
  for (const c of parts.join("\u0000")) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

const SPOKEN_WITH = { stability: NARRATION_SETTINGS.stability, similarityBoost: NARRATION_SETTINGS.similarityBoost, style: NARRATION_SETTINGS.style, speakerBoost: NARRATION_SETTINGS.speakerBoost, seed: NARRATION_SETTINGS.seed };

export const manifestFor = (line: ScriptLine, voiceId: string, format: string = NARRATION_SETTINGS.format): Manifest => ({
  id: line.id,
  script: line.text,
  ...(line.locale ? { locale: line.locale } : {}),
  model: NARRATION_SETTINGS.model,
  voice: voiceId,
  voiceId,
  settings: { ...SPOKEN_WITH, format, provider: NARRATION_SETTINGS.provider },
  scriptHash: hashOf(line.text, line.locale ?? "", NARRATION_SETTINGS.provider, NARRATION_SETTINGS.model, voiceId, JSON.stringify(SPOKEN_WITH)),
});

/** What is on disk for one line. */
export interface Existing {
  manifest: Manifest | null;
  wav: boolean;
  opus: boolean;
  aac: boolean;
}

export interface BuildPlan {
  /** Lines the API must speak: no master, or its manifest is not this script's. */
  generate: ScriptLine[];
  /** Lines whose master is current but whose Opus or AAC is missing: encoded again, no API. */
  encode: ScriptLine[];
  current: ScriptLine[];
}

/** The lines named by id, or by an id prefix ending in `*`, in script order; and the names that match no line. */
export function pickLines(lines: ScriptLine[], names: readonly string[]): { picked: ScriptLine[]; unknown: string[] } {
  const matches = (name: string, id: string) => (name.endsWith("*") ? id.startsWith(name.slice(0, -1)) : id === name);
  return {
    picked: lines.filter((line) => names.some((name) => matches(name, line.id))),
    unknown: names.filter((name) => !lines.some((line) => matches(name, line.id))),
  };
}

/** `redo` names lines to speak again even though their take is current: a take that came out in the wrong voice. */
export function planBuild(lines: ScriptLine[], voiceId: string, onDisk: (id: string) => Existing, redo: readonly string[] = []): BuildPlan {
  const plan: BuildPlan = { generate: [], encode: [], current: [] };
  const again = new Set(pickLines(lines, redo).picked.map((line) => line.id));
  for (const line of lines) {
    const have = onDisk(line.id);
    const fresh = !again.has(line.id) && have.wav && have.manifest?.scriptHash === manifestFor(line, voiceId).scriptHash;
    if (!fresh) plan.generate.push(line);
    else if (!have.opus || !have.aac) plan.encode.push(line);
    else plan.current.push(line);
  }
  return plan;
}
