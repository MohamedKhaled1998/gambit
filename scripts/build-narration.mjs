// Content build: speaks every script line with the Narrator's Fish Audio voice (c7cadd8beb3d405fa7e4dd2d94568b29, Drama 3), keeps a lossless
// WAV master and a manifest per file, and encodes Opus and AAC for the client. Files that are up to date are
// left alone, so a run with nothing changed needs no API key. The key comes from FISH_API_KEY, never from the repo.
//   FISH_API_KEY=... FISH_VOICE_ID=... npm run build:narration
//   npm run build:narration -- --pace-only   (no key: re-pace and re-encode the takes already on disk)
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { buildSync } from "esbuild";

const masters = "content/narration/masters";
const served = "src/client/public/narration";
mkdirSync(masters, { recursive: true });
mkdirSync(served, { recursive: true });

const out = join(tmpdir(), `narration-script-${process.pid}.mjs`);
buildSync({ entryPoints: ["src/content/narration-script.ts"], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "silent" });
const { narrationScript, manifestFor, planBuild, NARRATION_SETTINGS } = await import(pathToFileURL(out).href);

// The Narrator's Fish Audio voice; the masters are spoken with it, so a run without FISH_VOICE_ID keeps them.
const voiceId = process.env.FISH_VOICE_ID ?? "c7cadd8beb3d405fa7e4dd2d94568b29";
const path = (id, ext) => (ext === "wav" || ext === "json" ? join(masters, `${id}.${ext}`) : join(served, `${id}.${ext}`));
const onDisk = (id) => ({
  manifest: existsSync(path(id, "json")) ? JSON.parse(readFileSync(path(id, "json"), "utf8")) : null,
  wav: existsSync(path(id, "wav")),
  opus: existsSync(path(id, "opus")),
  aac: existsSync(path(id, "m4a")),
});

const plan = planBuild(narrationScript(), voiceId, onDisk);
// Pacing: the takes come back at different speeds, so each is gently time-stretched toward the median speaking rate
// (letters per second of actual speech), within ±20% so no line sounds processed. Every served file is also trimmed of
// dead air at either end and levelled to one loudness. The factors are kept in pace.json; a line is re-encoded only
// when its factor moves or its master is new.
const PACE = { file: "content/narration/pace.json", most: 0.2, silence: "-42dB", loudness: -18 };
/** Letters as spoken, not as written: "18+63=9^2" is said "eighteen plus sixty-three equals nine to the power of two". */
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const say = (n) => n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ONES[n % 10] : "")
  : n < 1000 ? ONES[Math.floor(n / 100)] + "hundred" + (n % 100 ? "and" + say(n % 100) : "") : String(n).split("").map((d) => ONES[Number(d)]).join("");
const SIGNS = { "+": "plus", "-": "minus", "−": "minus", "×": "times", "÷": "dividedby", "^": "tothepowerof", "=": "equals" };
const spoken = (text) => text.replace(/(?<=\d)\s*([+\-−×÷^=])\s*(?=\d)/g, (_, c) => ` ${SIGNS[c]} `).replace(/\d+/g, (d) => ` ${say(Number(d))} `);
const lettersOf = (text) => (spoken(text).match(/\p{L}/gu) ?? []).length;
const durationOf = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
/** Seconds of speech in a take: its length without the silence before the first word and after the last. */
function speechSeconds(wav) {
  const total = durationOf(wav);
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
  const af = `${trim},atempo=${factor},loudnorm=I=${PACE.loudness}:TP=-1.5:LRA=7,apad=pad_dur=0.15`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", af, "-ar", "48000", "-c:a", "libopus", "-b:a", "48k", path(line.id, "opus")]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", af, "-ar", "48000", "-c:a", "aac", "-b:a", "64k", path(line.id, "m4a")]);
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
  const key = process.env.FISH_API_KEY;
  if (!key) {
    console.error(`${plan.generate.length} lines need speaking and FISH_API_KEY is not set.`);
    process.exit(1);
  }
  for (const line of plan.generate) {
    const res = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", model: NARRATION_SETTINGS.model },
      body: JSON.stringify({
        text: line.text, reference_id: voiceId, format: "wav", normalize: true,
        temperature: NARRATION_SETTINGS.temperature, top_p: NARRATION_SETTINGS.topP, latency: NARRATION_SETTINGS.latency,
      }),
    });
    if (!res.ok) throw new Error(`Fish Audio refused ${line.id}: ${res.status}`);
    writeFileSync(path(line.id, "wav"), Buffer.from(await res.arrayBuffer()));
    writeFileSync(path(line.id, "json"), JSON.stringify(manifestFor(line, voiceId), null, 2) + "\n");
    console.log(`spoke ${line.id}`);
  }
}
const lines = narrationScript();
const rates = new Map(lines.map((line) => [line.id, lettersOf(line.text) / speechSeconds(path(line.id, "wav"))]));
const sorted = [...rates.values()].sort((a, b) => a - b);
const target = sorted[Math.floor(sorted.length / 2)];
const paceWas = existsSync(PACE.file) ? JSON.parse(readFileSync(PACE.file, "utf8")) : {};
const pace = {};
const fresh = new Set([...plan.generate, ...plan.encode].map((l) => l.id));
let encoded = 0;
for (const line of lines) {
  const factor = Math.round(Math.min(1 + PACE.most, Math.max(1 - PACE.most, target / rates.get(line.id))) * 100) / 100;
  pace[line.id] = factor;
  if (!fresh.has(line.id) && paceWas[line.id] === factor) continue;
  encode(line, factor);
  encoded++;
}
writeFileSync(PACE.file, JSON.stringify(pace, null, 2) + "\n");
console.log(`narration: ${plan.generate.length} spoken, ${encoded} encoded, ${lines.length - encoded} up to date; pace ${target.toFixed(1)} letters a second`);

// Each Prelude beat lasts a set number of seconds and the next line starts when it ends, so a take longer than its beat
// would talk over the next one. Fail the build and name the beats to lengthen in the match library.
const lib = join(tmpdir(), `narration-library-${process.pid}.mjs`);
buildSync({ entryPoints: ["src/content/library.ts"], bundle: true, format: "esm", platform: "node", outfile: lib, logLevel: "silent" });
const { LIBRARY } = await import(pathToFileURL(lib).href);
const seconds = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
const tooShort = LIBRARY.flatMap((def) => def.prelude.flatMap((beat, i) => {
  const take = seconds(path(`prelude-${def.id}-${i + 1}`, "opus"));
  return take > beat.seconds ? [`${def.id} beat ${i + 1} lasts ${beat.seconds} s but its narration takes ${take.toFixed(1)} s`] : [];
}));
if (tooShort.length > 0) {
  console.error(`Prelude beats shorter than their narration:\n  ${tooShort.join("\n  ")}`);
  process.exit(1);
}
