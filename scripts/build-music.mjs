// Content build: turns each music master in content/music/<track>.flac into the Opus and AAC files the client plays.
// Each track plays its opening once, then loops a section that starts and ends at the same level (so a build-up or a
// fade-out never jumps at the seam). The section's last seconds are crossfaded with the seconds just before its start,
// so the jump back is seamless. Every track is levelled to one loudness with a fixed gain (two-pass), which keeps its
// own build-ups. The loop points go to public/music/loops.json for the client. Tracks newer than their master are left alone.
//   npm run build:music
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const masters = "content/music";
const served = "src/client/public/music";
mkdirSync(served, { recursive: true });

/**
 * The game's tracks (see `trackFor` in the client) and the looped section of each, in seconds of the master, chosen by
 * ear-level from a per-second loudness map: where the music sits at its full level, before any closing fade.
 */
const TRACKS = {
  /** The Foyer and the end screen: steady from end to end. */
  opening: { start: 2, end: 120 },
  /** The Prelude: a quiet 30 s build plays once, then the full section loops. */
  prelude: { start: 33, end: 119.5 },
  /** Think time and the break: the build plays once; the closing fade is cut. */
  think: { start: 16, end: 57 },
  /** Play: the softer opening plays once each match; the closing fade is cut. */
  play: { start: 27, end: 111 },
};
const LOUDNESS = -20;
const CROSSFADE = 2;

const newer = (a, b) => existsSync(a) && existsSync(b) && statSync(a).mtimeMs >= statSync(b).mtimeMs;
/** The master's loudness, for a fixed-gain second pass. */
function measure(master) {
  const log = spawnSync("ffmpeg", ["-hide_banner", "-i", master, "-af", `loudnorm=I=${LOUDNESS}:TP=-1.5:LRA=11:print_format=json`, "-f", "null", "-"]).stderr.toString();
  return JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1));
}

const loops = {};
let built = 0;
for (const [track, { start, end }] of Object.entries(TRACKS)) {
  const master = join(masters, `${track}.flac`);
  if (!existsSync(master)) { console.log(`${track}: no master yet (${master}); the game plays the temporary pad`); continue; }
  loops[track] = { start, end };
  const opus = join(served, `${track}.opus`), aac = join(served, `${track}.m4a`);
  if (newer(opus, master) && newer(aac, master) && newer(opus, "scripts/build-music.mjs")) continue;
  const m = measure(master);
  const x = CROSSFADE;
  const graph = [
    `[0:a]asplit=3[a][b][c]`,
    `[a]atrim=end=${end - x},asetpts=N/SR/TB[head]`,
    `[b]atrim=start=${end - x}:end=${end},asetpts=N/SR/TB,afade=t=out:d=${x}:curve=qsin[tail]`,
    `[c]atrim=start=${start - x}:end=${start},asetpts=N/SR/TB,afade=t=in:d=${x}:curve=qsin[lead]`,
    `[tail][lead]amix=inputs=2:normalize=0[seam]`,
    `[head][seam]concat=n=2:v=0:a=1,loudnorm=I=${LOUDNESS}:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset},aresample=48000[out]`,
  ].join(";");
  for (const [file, codec] of [[opus, ["-c:a", "libopus", "-b:a", "96k"]], [aac, ["-c:a", "aac", "-b:a", "128k"]]]) {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", master, "-filter_complex", graph, "-map", "[out]", ...codec, file]);
  }
  built++;
  console.log(`built ${track}: plays 0–${start} s once, then loops ${start}–${end} s`);
}
writeFileSync(join(served, "loops.json"), JSON.stringify(loops, null, 2) + "\n");
console.log(`music: ${built} built`);
