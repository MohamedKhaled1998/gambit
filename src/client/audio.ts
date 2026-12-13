import { useEffect, useRef, useState } from "react";
import { CUES, cueVolume, cuesBetween, musicAudible, narrationAudible, soundRole, type CueId, type SoundRole } from "../shared/sound";
import type { GuestView } from "../shared/types";

/**
 * Sound on this phone: Web Audio for the temporary music (a synthesised pad with loop points) and the cues, and
 * the Narrator's generated speech. What plays where is decided by `shared/sound.ts`; this only plays it.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
const buffers = new Map<string, Promise<AudioBuffer | null>>();

/** A one-second silent WAV (8 kHz, 8-bit mono, every sample at the midpoint), as an object URL. */
function silentClipUrl(): string {
  const samples = 8000;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, samples, true); view.setUint32(28, samples, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, "data"); view.setUint32(40, samples, true);
  bytes.fill(128, 44);
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}

/** Unlocks audio on the first tap, and keeps playing with the iOS silent switch on. */
export function unlockOnFirstTap(): void {
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    ctx.onstatechange = notify;
    void ctx.resume();
    loadSampledCues(ctx);
    notify();
    // A silent media element moves iOS from the ringer channel to the media channel, which the silent switch spares.
    // It must hold real samples: a looped clip of zero length restarts endlessly and freezes the page in Chrome.
    const silent = new Audio(silentClipUrl());
    silent.loop = true;
    void silent.play().catch(() => {});
    for (const e of ["pointerdown", "keydown"]) window.removeEventListener(e, unlock, true);
  };
  for (const e of ["pointerdown", "keydown"]) window.addEventListener(e, unlock, true);
  // iOS suspends the context when the page is backgrounded or the phone locks; wake it when the page returns.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void ctx?.resume(); });
}

/** True once audio is unlocked and running; changes when it unlocks or the context is suspended and resumed. */
export function useAudioRunning(): boolean {
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const update = () => setRunning(ctx?.state === "running");
    listeners.add(update);
    update();
    return () => { listeners.delete(update); };
  }, []);
  return running;
}

/** Wakes a suspended context before playing. */
function awake(): AudioContext | null {
  if (ctx && ctx.state !== "running") void ctx.resume();
  return ctx;
}

const canOpus = (): boolean => new Audio().canPlayType('audio/ogg; codecs="opus"') !== "";
const narrationUrl = (id: string): string => `/narration/${id}.${canOpus() ? "opus" : "m4a"}`;

function load(id: string): Promise<AudioBuffer | null> {
  if (!ctx) return Promise.resolve(null);
  const have = buffers.get(id);
  if (have) return have;
  const c = ctx;
  const p = fetch(narrationUrl(id))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("missing"))))
    .then((b) => c.decodeAudioData(b))
    .catch(() => { buffers.delete(id); return null; });
  buffers.set(id, p);
  return p;
}

const speaking = new Set<AudioBufferSourceNode>();
/** Schedules a narration file after `delayMs`, alongside any line already playing; false when it could not be (not unlocked, or the file failed to load). */
export async function speak(id: string, delayMs = 0): Promise<boolean> {
  const c = awake();
  if (!c || !master) return false;
  const buf = await load(id);
  if (!buf) return false;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(master);
  src.onended = () => speaking.delete(src);
  src.start(c.currentTime + Math.max(0, delayMs) / 1000);
  speaking.add(src);
  return true;
}
/** Cuts off every line: on a skip to the Rules card or a change of phase. */
export function stopSpeaking(): void {
  for (const s of speaking) { try { s.stop(); } catch { /* already over */ } }
  speaking.clear();
}

const cueUrl = (id: CueId): string => `/cues/${id}.${canOpus() ? "opus" : "m4a"}`;
/** The sampled cues, decoded once audio unlocks; a cue missing here plays its synthesized stand-in. */
const sampled = new Map<CueId, AudioBuffer>();
function loadSampledCues(c: AudioContext): void {
  void fetch("/cues/cues.json")
    .then((r) => (r.ok ? (r.json() as Promise<CueId[]>) : []))
    .then((ids) => Promise.all(ids.map((id) =>
      fetch(cueUrl(id))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("missing"))))
        .then((b) => c.decodeAudioData(b))
        .then((buf) => { sampled.set(id, buf); })
        .catch(() => {}))))
    .catch(() => {});
}

/** The notes of each synthesized cue, by id. */
const TONES: Record<CueId, number[]> = { "vigil-result": [523.25, 659.25], "lanterns-show": [440], "lanterns-reveal": [587.33, 880], "pageant-search": [392], "murmur-echo": [523.25], "murmur-reveal": [587.33, 783.99], "folly-undercut": [587.33, 440, 659.25] };

/** Stand-ins for The Brim's and The Folly's sampled cues (clacks, snaps, turns, swishes) until their files load. */
const NOISE: Record<CueId, { bursts: number; gap: number; seconds: number; hz: number; q: number; gain: number; type: BiquadFilterType }> = {
  "brim-chip": { bursts: 3, gap: 0.05, seconds: 0.035, hz: 3400, q: 6, gain: 0.9, type: "bandpass" },
  "brim-card": { bursts: 1, gap: 0, seconds: 0.06, hz: 1700, q: 1.5, gain: 0.6, type: "bandpass" },
  "brim-fold": { bursts: 2, gap: 0.12, seconds: 0.24, hz: 2000, q: 0.7, gain: 0.3, type: "lowpass" },
  "brim-payout": { bursts: 8, gap: 0.04, seconds: 0.035, hz: 3600, q: 6, gain: 0.7, type: "bandpass" },
  "folly-drop": { bursts: 1, gap: 0, seconds: 0.045, hz: 1400, q: 3.5, gain: 0.55, type: "bandpass" },
  "folly-flip": { bursts: 2, gap: 0.06, seconds: 0.06, hz: 2200, q: 1.5, gain: 0.45, type: "bandpass" },
};

/** Sampled cues are levelled to a -3 dBFS peak; this sits them under talk and the music. */
const SAMPLED_GAIN = 0.6;

/** Plays a cue at this role's volume, from its sampled file once loaded, else its synthesized stand-in; a cue the role mutes, or a visual one, makes no sound. */
export function playCue(cue: CueId, role: SoundRole): void {
  const kind = CUES[cue]?.kind;
  const volume = kind ? cueVolume(role, kind) : 0;
  const c = awake();
  if (!c || !master || volume === 0) return;
  const sample = sampled.get(cue);
  if (sample) {
    const src = c.createBufferSource();
    const g = c.createGain();
    src.buffer = sample;
    g.gain.value = SAMPLED_GAIN * volume;
    src.connect(g).connect(master);
    src.start();
    return;
  }
  const noise = NOISE[cue];
  if (noise) {
    for (let i = 0; i < noise.bursts; i++) {
      const len = Math.max(1, Math.floor(c.sampleRate * noise.seconds));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let k = 0; k < len; k++) data[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, noise.type === "lowpass" ? 1.5 : 4);
      const src = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const g = c.createGain();
      src.buffer = buf;
      filter.type = noise.type;
      filter.frequency.value = noise.hz * (0.8 + Math.random() * 0.4);
      filter.Q.value = noise.q;
      g.gain.value = noise.gain * volume;
      src.connect(filter).connect(g).connect(master!);
      src.start(c.currentTime + i * noise.gap);
    }
    return;
  }
  (TONES[cue] ?? []).forEach((hz, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime + i * 0.12;
    osc.type = "triangle";
    osc.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime((cue === "pageant-search" ? 0.12 : 0.3) * volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g).connect(master!);
    osc.start(t);
    osc.stop(t + 0.45);
  });
}

/**
 * Temporary music: a soft pad of live sine voices that drifts from G minor to E-flat major and back every sixteen
 * seconds, each voice swelling at its own slow rate. Nothing is computed up front, so starting it never stalls the
 * page. Quiet on purpose: it sits under talk.
 */
function buildPad(c: AudioContext, out: AudioNode): OscillatorNode[] {
  const minor = [196, 233.08, 293.66];
  const major = [155.56, 196, 233.08];
  const cycle = 16;
  const sources: OscillatorNode[] = [];
  const osc = (hz: number) => { const o = c.createOscillator(); o.frequency.value = hz; sources.push(o); return o; };
  const gain = (value: number) => { const g = c.createGain(); g.gain.value = value; return g; };
  // One slow wave fades the minor voices out as the major voices fade in, and back.
  const drift = osc(1 / cycle);
  for (let v = 0; v < 3; v++) {
    const voice = gain(0.6 * 0.03);
    osc((v + 1) / cycle).connect(gain(0.4 * 0.03)).connect(voice.gain);
    const toMinor = gain(0.5);
    const toMajor = gain(0.5);
    drift.connect(gain(0.5)).connect(toMinor.gain);
    drift.connect(gain(-0.5)).connect(toMajor.gain);
    osc(minor[v]!).connect(toMinor).connect(voice);
    osc(major[v]!).connect(toMajor).connect(voice);
    voice.connect(out);
  }
  return sources;
}

const MUSIC_KEY = "two-faced-music";
let musicOff = (() => { try { return localStorage.getItem(MUSIC_KEY) === "off"; } catch { return false; } })();
const musicListeners = new Set<() => void>();
/** This phone's music switch, remembered across games; narration and cues are unaffected. */
export function useMusicOff(): [boolean, (off: boolean) => void] {
  const [off, setOff] = useState(musicOff);
  useEffect(() => {
    const update = () => setOff(musicOff);
    musicListeners.add(update);
    return () => { musicListeners.delete(update); };
  }, []);
  return [off, (next: boolean) => {
    musicOff = next;
    try { localStorage.setItem(MUSIC_KEY, next ? "off" : "on"); } catch { /* private mode: remembered for this page only */ }
    musicListeners.forEach((f) => f());
  }];
}
/** The game's music, one track per moment: the Foyer and the end, the explainer video, think time and the break, and play. */
export type Track = "opening" | "prelude" | "think" | "play";
/** Which track a view plays, or none. */
export function trackFor(view: GuestView): Track | null {
  if (view.phase === "foyer" || view.phase === "ended") return "opening";
  if (view.phase === "break") return "think";
  if (view.match.intro) return view.match.intro.step === "video" ? "prelude" : "think";
  if (view.match.view?.type === "pageant" && ["parade", "pause", "gap"].includes(view.match.view.step)) return null;
  return "play";
}
/**
 * Each track is a file in `public/music/`, Opus with an AAC fallback, looped without a gap. A track that won't load
 * (a missing file comes back as the page, which won't decode) plays the temporary pad instead.
 */
const tracks = new Map<Track, Promise<AudioBuffer | null>>();
const loadTrack = (c: AudioContext, t: Track): Promise<AudioBuffer | null> => {
  let p = tracks.get(t);
  if (!p) {
    p = fetch(`/music/${t}.${canOpus() ? "opus" : "m4a"}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("missing")))).then((b) => c.decodeAudioData(b)).catch(() => null);
    tracks.set(t, p);
  }
  return p;
};
/** Where each track's looped section starts and ends, in seconds; written by `npm run build:music`. Without it a track loops whole. */
let loopPoints: Promise<Partial<Record<Track, { start: number; end: number }>>> | null = null;
const loadLoops = () => (loopPoints ??= fetch("/music/loops.json").then((r) => r.json()).catch(() => ({})));
/** Music levels: a track sits under talk and drops further under the Narrator. The pad is quiet already. */
const LEVEL = { track: 0.32, trackDucked: 0.1, pad: 0.5, padDucked: 0.25 };
const FADE = 1.5;
let ducked = false;
type Playing = { track: Track; sources: AudioScheduledSourceNode[]; gain: GainNode; pad: boolean };
let music: Playing | null = null;
const levelOf = (m: Playing) => (m.pad ? (ducked ? LEVEL.padDucked : LEVEL.pad) : ducked ? LEVEL.trackDucked : LEVEL.track);
/** Lowers the music while the Narrator talks, and brings it back after. */
export function duckMusic(on: boolean): void {
  ducked = on;
  if (!music || !ctx) return;
  const g = music.gain.gain;
  g.cancelScheduledValues(ctx.currentTime);
  g.setValueAtTime(g.value, ctx.currentTime);
  g.linearRampToValueAtTime(levelOf(music), ctx.currentTime + (on ? 0.4 : FADE));
}
/** Fades a track out and lets it go. */
function fadeOut(m: Playing): void {
  if (!ctx) return;
  const g = m.gain.gain;
  g.cancelScheduledValues(ctx.currentTime);
  g.setValueAtTime(g.value, ctx.currentTime);
  g.linearRampToValueAtTime(0, ctx.currentTime + FADE);
  for (const src of m.sources) src.stop(ctx.currentTime + FADE + 0.05);
}
/** Plays a track, crossfading from whatever played before; the same track carries on where it is. */
export function playMusic(track: Track): void {
  awake();
  if (!ctx || !master || music?.track === track) return;
  if (music) fadeOut(music);
  const c = ctx;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.connect(master);
  const mine: Playing = { track, sources: [], gain, pad: false };
  music = mine;
  void Promise.all([loadTrack(c, track), loadLoops()]).then(([buf, loops]) => {
    if (music !== mine) return; // moved on while it loaded
    mine.pad = !buf;
    if (buf) {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      // The opening plays once; then the section between the loop points repeats.
      const at = loops[track];
      if (at && at.end <= buf.duration + 0.05) { src.loopStart = at.start; src.loopEnd = Math.min(at.end, buf.duration); }
      src.connect(gain);
      mine.sources.push(src);
    } else mine.sources.push(...buildPad(c, gain));
    for (const src of mine.sources) src.start();
    gain.gain.linearRampToValueAtTime(levelOf(mine), c.currentTime + FADE);
  });
}
export function stopMusic(): void {
  if (!music || !ctx) return;
  fadeOut(music);
  music = null;
}
/** This phone's music for a view: never on an In-person guest's phone, nor with its music switch off. Retries once audio is unlocked or resumed. */
export function useMusic(view: GuestView): void {
  const role = soundRole(view);
  const running = useAudioRunning();
  const [off] = useMusicOff();
  const track = trackFor(view);
  useEffect(() => {
    if (track && musicAudible(role) && !off && running) playMusic(track);
    else stopMusic();
  }, [track, role, off, running]);
}

/**
 * Plays this phone's share of the sound for the views as they arrive, and returns the on-screen notice for the
 * cues that are shown as well as heard.
 */
export function useSound(view: GuestView, now: number): string | null {
  const role = soundRole(view);
  const running = useAudioRunning();
  const prev = useRef<GuestView | null>(null);
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(null);
  const noticeId = useRef(0);
  const spoken = useRef(new Set<string>());
  const key = (view.narrator && `${view.narrator.id}:${view.narrator.startedAt}`) ?? null;
  /** A line that started long ago is not replayed late, out of step with its captions. */
  const LATE_MS = 1500;

  // Cues and the notices that go with them.
  useEffect(() => {
    const cues = cuesBetween(prev.current, view);
    prev.current = view;
    for (const cue of cues) {
      playCue(cue, role);
      const text = CUES[cue]?.onScreen ? cue : null;
      if (text) setNotice({ text, id: ++noticeId.current });
    }
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // A notice clears on its own timer, which later views don't cancel.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useMusic(view);

  // A new phase or pausing cuts off the current speech before its next line starts.
  useEffect(() => { stopSpeaking(); }, [view.phase, Boolean(view.paused)]);

  // The Narrator's line for the phase, once, at its start.
  useEffect(() => {
    if (!view.narrator || !key || !running || view.paused || spoken.current.has(key)) return;
    spoken.current.add(key);
    if (!narrationAudible(role, view) || now - view.narrator.startedAt > LATE_MS) return;
    void speak(`line-${view.narrator.id}-${view.narrator.first ? "first" : "short"}`, view.narrator.startedAt - now);
  }, [key, running, Boolean(view.paused)]); // eslint-disable-line react-hooks/exhaustive-deps

  // The music drops under the Narrator: for the whole of the explainer video intro, and while a phase's line is being spoken.
  const videoIntro = view.phase === "match" && view.match.intro?.step === "video";
  const talking = !view.paused && (videoIntro || (!!view.narrator && now >= view.narrator.startedAt && now < view.narrator.startedAt + view.narrator.seconds * 1000));
  useEffect(() => { duckMusic(talking); }, [talking]);

  return notice?.text ?? null;
}
