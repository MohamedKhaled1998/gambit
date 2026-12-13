// Content build: the game's sampled cues. Each cue's master is generated once with ElevenLabs' sound effects from the
// prompt below and kept in content/cues/<cue>.mp3, beside a manifest of the prompt and settings that made it. Each
// master is trimmed of leading silence, given a short fade-out, peak-levelled and encoded to the Opus and AAC files the
// client plays from public/cues/, listed in public/cues/cues.json. A cue with no master yet keeps the client's synthesized stand-in.
//   npm run build:cues                      generates any missing master (needs ELEVENLABS_API_KEY), then encodes
//   npm run build:cues -- --again <cue>...  generates a fresh take of those cues, replacing their masters
// The key comes from ELEVENLABS_API_KEY, never from the repo: a gitignored .env in the repo root is read if present.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const masters = "content/cues";
const served = "src/client/public/cues";
mkdirSync(masters, { recursive: true });
mkdirSync(served, { recursive: true });

/**
 * Every sampled cue: the sound asked for and its length in seconds. Masquerade-soft and short: a cue sits under talk,
 * and one played for the whole table must sound the same whoever caused it.
 */
const CUES = {
  "lanterns-show": { seconds: 1, prompt: "A single soft glass chime as a paper lantern is lit, with a faint warm candle-flame whoosh. Gentle, short, close." },
  "lanterns-reveal": { seconds: 1.2, prompt: "Two bright music-box bell notes rising, an elegant little reveal. Soft, short, no reverb tail." },
  "pageant-search": { seconds: 1, prompt: "A gentle rising harp glissando, a quiet signal that a search begins. Soft and short." },
  "murmur-echo": { seconds: 1, prompt: "A soft airy breathy chime with a faint distant echo, quiet and intimate, like a secret whispered in a ballroom." },
  "murmur-reveal": { seconds: 1.2, prompt: "Two warm glockenspiel notes rising with a soft shimmer, a quiet reveal. Short." },
  "brim-chip": { seconds: 0.6, prompt: "Three clay poker chips clacking onto a felt card table, close and dry, no room sound." },
  "brim-card": { seconds: 0.8, prompt: "A playing card slid off a deck and dealt onto a felt table: a soft slide then a crisp snap as it lands. Close, dry." },
  "brim-fold": { seconds: 0.8, prompt: "Playing cards swept softly across felt and pushed away, a gentle swish." },
  "brim-payout": { seconds: 1.2, prompt: "A pile of clay poker chips raked across felt and rattling into a stack, short and close." },
  "folly-drop": { seconds: 0.5, prompt: "A small wooden block dropped onto a wooden board, one soft clack, dry and close." },
  "folly-flip": { seconds: 0.8, prompt: "A small wooden tile lifted, turned over and set back down on a wooden table: a light scrape, then a soft hollow knock. Close, dry." },
  "folly-undercut": { seconds: 1, prompt: "A short cheeky pizzicato string sting, three plucked notes, wry and playful." },
};
const SETTINGS = { model: "eleven_text_to_sound_v2", prompt_influence: 0.6, output_format: "mp3_44100_128" };
/** The peak every cue is levelled to, in dBFS, and its fade-out in seconds. */
const PEAK = -3;
const FADE = 0.04;

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const args = process.argv.slice(2);
const again = new Set(args[0] === "--again" ? args.slice(1) : []);
for (const id of again) if (!CUES[id]) throw new Error(`No cue called ${id}. The cues: ${Object.keys(CUES).join(", ")}`);

async function generate(id, { seconds, prompt }) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error(`${id} needs a master and ELEVENLABS_API_KEY is not set.`);
  const res = await fetch(`https://api.elevenlabs.io/v1/sound-generation?output_format=${SETTINGS.output_format}`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text: prompt, duration_seconds: seconds, prompt_influence: SETTINGS.prompt_influence, model_id: SETTINGS.model }),
  });
  if (!res.ok) throw new Error(`ElevenLabs refused ${id}: ${res.status} ${await res.text()}`);
  writeFileSync(join(masters, `${id}.mp3`), Buffer.from(await res.arrayBuffer()));
  writeFileSync(join(masters, `${id}.json`), JSON.stringify({ prompt, seconds, ...SETTINGS, generated: new Date().toISOString() }, null, 2) + "\n");
  console.log(`${id}: generated`);
}

const newer = (a, b) => existsSync(a) && existsSync(b) && statSync(a).mtimeMs >= statSync(b).mtimeMs;
/** The loudest sample of the trimmed master, in dBFS. */
function peak(master, trim) {
  const log = spawnSync("ffmpeg", ["-hide_banner", "-i", master, "-af", `${trim},volumedetect`, "-f", "null", "-"]).stderr.toString();
  const m = log.match(/max_volume: (-?[\d.]+) dB/);
  return m ? Number(m[1]) : 0;
}

let built = 0;
for (const [id, cue] of Object.entries(CUES)) {
  const master = join(masters, `${id}.mp3`);
  if (again.has(id) || !existsSync(master)) await generate(id, cue);
  const opus = join(served, `${id}.opus`), aac = join(served, `${id}.m4a`);
  if (newer(opus, master) && newer(aac, master) && newer(opus, "scripts/build-cues.mjs")) continue;
  const trim = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-60dB,areverse";
  const gain = PEAK - peak(master, trim);
  const filter = `${trim},areverse,afade=t=in:d=${FADE},areverse,volume=${gain.toFixed(2)}dB,aresample=48000`;
  for (const [file, codec] of [[opus, ["-c:a", "libopus", "-b:a", "64k"]], [aac, ["-c:a", "aac", "-b:a", "96k"]]]) {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", master, "-af", filter, "-ac", "1", ...codec, file]);
  }
  built++;
}
writeFileSync(join(served, "cues.json"), JSON.stringify(Object.keys(CUES).filter((id) => existsSync(join(served, `${id}.opus`)))) + "\n");
console.log(`${built} cue${built === 1 ? "" : "s"} encoded into ${served}`);
