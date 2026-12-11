import { describe, expect, it } from "vitest";
import { newGame, viewFor } from "../../src/engine/game";
import { NARRATOR } from "../../src/content/narrator";
import { LIBRARY } from "../../src/content/library";
import { MEDIA_BASE_URL, explainerAudioUrl, explainerVideoUrl } from "../../src/shared/media";
import { IN_PERSON_CUE_VOLUME, cueVolume, explainerAudioRoute, cuesBetween, introAudible, musicAudible, narrationAudible, soundRole } from "../../src/shared/sound";
import type { GameState, GuestView } from "../../src/shared/types";
import { must } from "./sim";

function seated(): GameState {
  let s = newGame(11);
  for (let i = 0; i < 2; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return must(s, { type: "setInPerson", guest: "g1", inPerson: true });
}
const view = (s: GameState, id: string) => viewFor(s, id) as GuestView;

describe("media URL helpers", () => {
  it("resolves explainer video and per-locale voiceover URLs from MEDIA_BASE_URL", () => {
    expect(MEDIA_BASE_URL).toBe("");
    expect(explainerVideoUrl("cipher")).toBe("/video/cipher.mp4");
    expect(explainerAudioUrl("cipher", "en", "opus")).toBe("/narration/en/cipher.opus");
    expect(explainerAudioUrl("vigil", "ar", "m4a")).toBe("/narration/ar/vigil.m4a");
  });
});

describe("sound routing", () => {
  it("makes the Host's phone the Speaker, an in-person guest's silent, and every other guest remote", () => {
    const s = seated();
    expect(soundRole(view(s, "g0"))).toBe("speaker");
    expect(soundRole(view(s, "g1"))).toBe("inPerson");
    expect(soundRole({ you: "g1", host: "g0", inPerson: false })).toBe("remote");
  });

  it("keeps the Host a Speaker even with the switch on", () => {
    expect(soundRole({ you: "g0", host: "g0", inPerson: true })).toBe("speaker");
  });

  it("plays public cues aloud on the Speaker and remote phones and at 40% on an in-person guest's", () => {
    expect(cueVolume("speaker", "public")).toBe(1);
    expect(cueVolume("remote", "public")).toBe(1);
    expect(cueVolume("inPerson", "public")).toBe(IN_PERSON_CUE_VOLUME);
    expect(IN_PERSON_CUE_VOLUME).toBeCloseTo(0.4);
  });

  it("never plays a private cue on the Speaker's phone, and plays it at 40% in person", () => {
    expect(cueVolume("speaker", "private")).toBe(0);
    expect(cueVolume("remote", "private")).toBe(1);
    expect(cueVolume("inPerson", "private")).toBe(IN_PERSON_CUE_VOLUME);
  });

  it("keeps a visual cue silent for everyone", () => {
    for (const role of ["speaker", "inPerson", "remote"] as const) expect(cueVolume(role, "visual")).toBe(0);
  });

  it("plays music and narration only on the Speaker and remote phones", () => {
    const line = { narrator: { id: "x", first: true, text: "t", startedAt: 0, seconds: 5 } };
    expect(musicAudible("speaker")).toBe(true);
    expect(musicAudible("remote")).toBe(true);
    expect(musicAudible("inPerson")).toBe(false);
    expect(narrationAudible("speaker", line)).toBe(true);
    expect(narrationAudible("remote", line)).toBe(true);
    expect(narrationAudible("inPerson", line)).toBe(false);
    expect(narrationAudible("remote", { narrator: null })).toBe(false);
  });

  it("plays no cue for the first view, or for a move between the Foyer and the end screen", () => {
    const s = seated();
    expect(cuesBetween(null, view(s, "g0"))).toEqual([]);
    expect(cuesBetween(view(s, "g0"), view(must(s, { type: "start", guest: "g0" }), "g0"))).toEqual([]);
  });
});

describe("what the Narrator says", () => {
  const demoNames = /\b(Ana|Ben|Cleo|Dev|Cy|Dana|Eli)\b/i;
  const lines = Object.values(NARRATOR).flatMap((l) => [l.first, l.short]);
  const names = ["Guest 0", "Guest 1"];

  it("never names a guest in a scene-setting line", () => {
    for (const l of lines) {
      expect(l).not.toMatch(demoNames);
      for (const n of names) expect(l).not.toContain(n);
    }
  });

  it("never uses demo guest names or real guest names in explainer scripts or captions", () => {
    for (const m of LIBRARY) {
      const texts = [m.explainer.script.en, ...m.explainer.captions.en.map((c) => c.text)];
      for (const t of texts) {
        expect(t).not.toMatch(demoNames);
        for (const n of names) expect(t).not.toContain(n);
      }
    }
  });
});

describe("the explainer video's voiceover", () => {
  const play = () => must(seated(), { type: "start", guest: "g0" }, 1_000);

  it("plays on the Speaker's phone and a remote guest's, never on an in-person guest's or onlooker's, which show captions only", () => {
    const withOnlooker = must(play(), { type: "join", guest: "o", name: "Onlooker", role: "watch" }, 1_100);
    expect(introAudible(soundRole(view(withOnlooker, "g0")), view(withOnlooker, "g0"))).toBe(true);
    expect(introAudible("remote", view(withOnlooker, "g1"))).toBe(true);
    expect(introAudible(soundRole(view(withOnlooker, "g1")), view(withOnlooker, "g1"))).toBe(false);
    expect(introAudible(soundRole(view(withOnlooker, "o")), view(withOnlooker, "o"))).toBe(false);
  });

  it("plays only while the first-play video intro is showing", () => {
    expect(introAudible("speaker", view(seated(), "g0"))).toBe(false);
    let s = play();
    s = must(s, { type: "skipIntro", guest: "g0" }, 2_000);
    expect(introAudible("speaker", view(s, "g0"))).toBe(false);
    s = must(must(s, { type: "ready", guest: "g0" }, 3_000), { type: "ready", guest: "g1" }, 3_000);
    expect(introAudible("speaker", view(s, "g0"))).toBe(false);
  });
});

describe("the explainer's voiceover and caption languages by role", () => {
  it("plays the Host's phone in the room language with captions in the Host's device language", () => {
    expect(explainerAudioRoute("speaker", "ar", "en")).toEqual({ audible: true, voiceLocale: "ar", captionLocale: "en" });
    expect(explainerAudioRoute("speaker", "en", "ar")).toEqual({ audible: true, voiceLocale: "en", captionLocale: "ar" });
  });

  it("keeps an in-person guest or onlooker muted, with captions in their own device language whatever the room language", () => {
    expect(explainerAudioRoute("inPerson", "ar", "en")).toMatchObject({ audible: false, captionLocale: "en" });
    expect(explainerAudioRoute("inPerson", "en", "ar")).toMatchObject({ audible: false, captionLocale: "ar" });
  });

  it("plays a remote guest's voiceover and captions in their own device language, ignoring the room language", () => {
    expect(explainerAudioRoute("remote", "ar", "en")).toEqual({ audible: true, voiceLocale: "en", captionLocale: "en" });
    expect(explainerAudioRoute("remote", "en", "ar")).toEqual({ audible: true, voiceLocale: "ar", captionLocale: "ar" });
  });
});
