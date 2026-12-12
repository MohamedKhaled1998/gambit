// Content build: speaks every script line with the Narrator's ElevenLabs voice, keeps a lossless WAV master and a
// manifest per file, and encodes Opus and AAC for the client. Files that are up to date are left alone, so a run with
// nothing changed needs no API key. The key comes from ELEVENLABS_API_KEY, never from the repo: a gitignored .env in
// the project folder is loaded first, and a variable already set in the shell wins over it.
//   npm run build:narration   (ELEVENLABS_VOICE_ID=... speaks with another voice)
//   npm run build:narration -- --pace-only   (no key: re-pace and re-encode the takes already on disk)
//   npm run build:narration -- --redo en/vigil,line-break-short   (speak these lines again; an id ending in * is a prefix)
//   npm run build:narration -- --locales en   (build specific locales; defaults to en,ar)
// The best format the ElevenLabs plan allows is used: 44.1 kHz WAV needs Pro, so a lower plan falls back to 24 kHz WAV,
// then MP3. ELEVENLABS_FORMAT asks for one format only. An MP3 take is turned into
// the WAV master here.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { buildSync } from "esbuild";

if (existsSync(".env")) process.loadEnvFile(".env");

const masters = "content/narration/masters";
const served = "src/client/public/narration";
mkdirSync(masters, { recursive: true });
mkdirSync(served, { recursive: true });

const out = join(tmpdir(), `narration-script-${process.pid}.mjs`);
buildSync({ entryPoints: ["src/content/narration-script.ts"], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "silent" });
const { narrationScript, manifestFor, pickLines, planBuild, NARRATION_SETTINGS, NARRATION_LOCALES } = await import(pathToFileURL(out).href);

// The Narrator's ElevenLabs voice; the masters are spoken with it, so a run without ELEVENLABS_VOICE_ID keeps them.
const voiceId = process.env.ELEVENLABS_VOICE_ID || NARRATION_SETTINGS.voice;
// Lossless first; each format the plan refuses is dropped for the rest of the run.
const formats = process.env.ELEVENLABS_FORMAT ? [process.env.ELEVENLABS_FORMAT] : [NARRATION_SETTINGS.format, "wav_24000", "mp3_44100_192", "mp3_44100_128"];
const path = (id, ext) => (ext === "wav" || ext === "json" ? join(masters, `${id}.${ext}`) : join(served, `${id}.${ext}`));
const ensureDir = (file) => mkdirSync(dirname(file), { recursive: true });
const onDisk = (id) => ({
  manifest: existsSync(path(id, "json")) ? JSON.parse(readFileSync(path(id, "json"), "utf8")) : null,
  wav: existsSync(path(id, "wav")),
  opus: existsSync(path(id, "opus")),
  aac: existsSync(path(id, "m4a")),
});

/** `--name a,b` from the command line, or null when the flag isn't given. */
const listFlag = (name) => {
  const i = process.argv.indexOf(name);
  if (i < 0) return null;
  const value = process.argv[i + 1];
  if (!value || value.startsWith("--")) { console.error(`${name} needs a comma-separated list of values.`); process.exit(1); }
  return value.split(",").map((s) => s.trim()).filter(Boolean);
};
const locales = listFlag("--locales") ?? NARRATION_LOCALES;
const script = narrationScript(undefined, undefined, locales);
const unknownIn = (flag, names) => {
  const { unknown } = pickLines(script, names);
  if (unknown.length > 0) { console.error(`${flag}: no line is called ${unknown.join(", ")}.`); process.exit(1); }
};

const redo = listFlag("--redo") ?? [];
unknownIn("--redo", redo);
if (redo.length > 0 && process.argv.includes("--pace-only")) { console.error("--redo speaks lines again, so it can't be used with --pace-only."); process.exit(1); }

const plan = planBuild(script, voiceId, onDisk, redo);
// Pacing: the takes come back at different speeds, so each is gently time-stretched toward its locale's median speaking
// rate (letters per second of actual speech), within ±20% so no line sounds processed. Every served file is also trimmed
// of dead air at either end and levelled to one loudness. The factors are kept in pace.json; a line is re-encoded only
// when its factor moves or its master is new. A new take moves its locale's median, so speaking one new explainer
// usually re-paces and re-encodes every served file in that locale: expect a diff across all of them, and commit it.
const PACE = { file: "content/narration/pace.json", most: 0.2, silence: "-42dB", loudness: -18 };
/** English number & operator expansion so spoken length matches written digits/symbols. */
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const say = (n) => n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ONES[n % 10] : "")
  : n < 1000 ? ONES[Math.floor(n / 100)] + "hundred" + (n % 100 ? "and" + say(n % 100) : "") : String(n).split("").map((d) => ONES[Number(d)]).join("");
const SIGNS = { "+": "plus", "-": "minus", "−": "minus", "×": "times", "÷": "dividedby", "^": "tothepowerof", "=": "equals" };
const spokenEn = (text) => text.replace(/(?<=\d)\s*([+\-−×÷^=])\s*(?=\d)/g, (_, c) => ` ${SIGNS[c]} `).replace(/\d+/g, (d) => ` ${say(Number(d))} `);
const lettersOf = (line) => {
  const expanded = !line.locale || line.locale === "en" ? spokenEn(line.text) : line.text;
  return Math.max(1, (expanded.match(/\p{L}/gu) ?? []).length);
};
const probeDuration = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
/** Seconds of speech in a take: its length without the silence before the first word and after the last. */
function speechSeconds(wav) {
  const total = probeDuration(wav);
  const log = spawnSync("ffmpeg", ["-hide_banner", "-i", wav, "-af", `silencedetect=noise=${PACE.silence}:d=0.2`, "-f", "null", "-"]).stderr.toString();
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const lead = starts.length && starts[0] < 0.05 ? ends[0] ?? 0 : 0;
  const tail = starts.length && (ends.length < starts.length || ends[ends.length - 1] > total - 0.05) ? total - starts[starts.length - 1] : 0;
  return Math.max(0.5, total - lead - tail);
}
const trim = `silenceremove=start_periods=1:start_threshold=${PACE.silence},areverse,silenceremove=start_periods=1:start_threshold=${PACE.silence},areverse`;
const encode = (line, factor) => {
  const wav = path(line.id, "wav");
  const opus = path(line.id, "opus");
  const m4a = path(line.id, "m4a");
  ensureDir(opus);
  ensureDir(m4a);
  const af = `${trim},atempo=${factor},loudnorm=I=${PACE.loudness}:TP=-1.5:LRA=7,apad=pad_dur=0.15`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", af, "-ar", "48000", "-c:a", "libopus", "-b:a", "48k", opus]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", af, "-ar", "48000", "-c:a", "aac", "-b:a", "64k", m4a]);
};

// --pace-only keeps the takes on disk, even ones made with older settings, and only re-paces and re-encodes them.
const paceOnly = process.argv.includes("--pace-only");
if (paceOnly) {
  const missing = plan.generate.filter((line) => !existsSync(path(line.id, "wav")));
  if (missing.length > 0) { console.error(`--pace-only: ${missing.length} lines have no take yet.`); process.exit(1); }
  console.log(`--pace-only: keeping ${plan.generate.length} takes made with older settings`);
  plan.encode.push(...plan.generate.splice(0));
}
if (plan.generate.length > 0) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key || !voiceId) {
    console.error(`${plan.generate.length} lines need speaking and ${!key ? "ELEVENLABS_API_KEY" : "ELEVENLABS_VOICE_ID"} is not set.`);
    process.exit(1);
  }
  for (const line of plan.generate) {
    let res;
    let format;
    for (;;) {
      format = formats[0];
      if (!format) throw new Error(`ElevenLabs refused every output format for ${line.id}; set ELEVENLABS_FORMAT to one your plan allows.`);
      res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=${format}`, {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: line.text, model_id: NARRATION_SETTINGS.model, seed: NARRATION_SETTINGS.seed, apply_text_normalization: "on",
          voice_settings: {
            stability: NARRATION_SETTINGS.stability, similarity_boost: NARRATION_SETTINGS.similarityBoost,
            style: NARRATION_SETTINGS.style, use_speaker_boost: NARRATION_SETTINGS.speakerBoost,
          },
        }),
      });
      if (res.status !== 403) break;
      const refusal = await res.text();
      if (!refusal.includes("output_format_not_allowed")) throw new Error(`ElevenLabs refused ${line.id}: 403 ${refusal}`);
      console.warn(`Your ElevenLabs plan doesn't allow ${format}; trying ${formats[1] ?? "nothing else"}.`);
      formats.shift();
    }
    if (!res.ok) throw new Error(`ElevenLabs refused ${line.id}: ${res.status} ${await res.text()}`);
    const audio = Buffer.from(await res.arrayBuffer());
    const wavFile = path(line.id, "wav");
    const jsonFile = path(line.id, "json");
    ensureDir(wavFile);
    ensureDir(jsonFile);
    if (format.startsWith("wav_")) writeFileSync(wavFile, audio);
    else {
      const take = join(tmpdir(), `narration-${process.pid}-${line.id.replace(/\//g, "-")}.${format.split("_")[0]}`);
      writeFileSync(take, audio);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", take, wavFile]);
    }
    writeFileSync(jsonFile, JSON.stringify(manifestFor(line, voiceId, format), null, 2) + "\n");
    console.log(`spoke ${line.id}`);
  }
}
const lines = script;
const rates = new Map(lines.map((line) => [line.id, lettersOf(line) / speechSeconds(path(line.id, "wav"))]));
const groups = new Map();
for (const line of lines) {
  const group = line.locale ?? "shared";
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push(rates.get(line.id));
}
const targets = new Map();
for (const [group, vals] of groups) {
  const sorted = [...vals].sort((a, b) => a - b);
  targets.set(group, sorted.length > 0 ? sorted[Math.floor(sorted.length / 2)] : 0);
}
const paceWas = existsSync(PACE.file) ? JSON.parse(readFileSync(PACE.file, "utf8")) : {};
const pace = { ...paceWas };
const fresh = new Set([...plan.generate, ...plan.encode].map((l) => l.id));
let encoded = 0;
for (const line of lines) {
  const target = targets.get(line.locale ?? "shared") ?? 0;
  const factor = target > 0 ? Math.round(Math.min(1 + PACE.most, Math.max(1 - PACE.most, target / rates.get(line.id))) * 100) / 100 : 1;
  pace[line.id] = factor;
  if (!fresh.has(line.id) && paceWas[line.id] === factor) continue;
  encode(line, factor);
  encoded++;
}
ensureDir(PACE.file);
writeFileSync(PACE.file, JSON.stringify(pace, null, 2) + "\n");
const paceSummary = [...targets.entries()].map(([g, t]) => `${g}: ${t.toFixed(1)}`).join(", ");
console.log(`narration: ${plan.generate.length} spoken, ${encoded} encoded, ${lines.length - encoded} up to date${paceSummary ? `; pace ${paceSummary} letters/s` : ""}`);

// Each explainer voiceover track must fit within its video duration.
const lib = join(tmpdir(), `narration-library-${process.pid}.mjs`);
buildSync({ entryPoints: ["src/content/library.ts"], bundle: true, format: "esm", platform: "node", outfile: lib, logLevel: "silent" });
const { LIBRARY } = await import(pathToFileURL(lib).href);
const tooShort = LIBRARY.flatMap((def) =>
  locales.flatMap((locale) => {
    const file = path(`${locale}/${def.explainer.video}`, "opus");
    if (!existsSync(file)) return [];
    const take = probeDuration(file);
    return take > def.explainer.durationSeconds ? [`${def.id} (${locale}) explainer lasts ${def.explainer.durationSeconds} s but its narration takes ${take.toFixed(1)} s`] : [];
  }),
);
if (tooShort.length > 0) {
  console.error(`Explainer videos shorter than their narration:\n  ${tooShort.join("\n  ")}`);
  process.exit(1);
}
