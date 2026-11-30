import { describe, expect, it } from "vitest";
import { apply, newGame, viewFor } from "../../src/engine/game";
import { NARRATOR } from "../../src/content/narrator";
import { LIBRARY } from "../../src/content/library";
import { IN_PERSON_CUE_VOLUME, preludeAudible, cueVolume, cuesBetween, musicAudible, narrationAudible, soundRole } from "../../src/shared/sound";
import { PRELUDE_GUESTS, type Action, type GameState, type GuestView } from "../../src/shared/types";
import { must } from "./sim";

function seated(): GameState {
  let s = newGame(11);
  for (let i = 0; i < 2; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return must(s, { type: "setInPerson", guest: "g1", inPerson: true });
}
const view = (s: GameState, id: string) => viewFor(s, id) as GuestView;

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
  // Ana and Ben are the made-up guests of a Prelude's worked example, not guests of the game.
  const made = /\b(Ana|Ben)\b/g;
  const lines = Object.values(NARRATOR).flatMap((l) => [l.first, l.short]);
  const names = ["Guest 0", "Guest 1"];

  it("never names a guest in a scene-setting line", () => {
    for (const l of lines) {
      expect(l).not.toMatch(made);
      for (const n of names) expect(l).not.toContain(n);
    }
  });

  it("names only the made-up guests in a Prelude", () => {
    const allowed = new Set(PRELUDE_GUESTS.map((g) => g.name));
    for (const m of LIBRARY) for (const beat of m.prelude) {
      expect(beat.caption.replace(made, "")).not.toMatch(/\b(Guest|Dana|Eli)\b/);
      for (const n of beat.caption.match(made) ?? []) expect(allowed.has(n)).toBe(true);
    }
  });
});

describe("the Prelude's narration", () => {
  const play = () => must(seated(), { type: "start", guest: "g0" }, 1_000);
  it("plays on the Speaker's phone and a remote guest's, never on an in-person guest's, which shows captions only", () => {
    const s = play();
    expect(preludeAudible(soundRole(view(s, "g0")), view(s, "g0"))).toBe(true);
    expect(preludeAudible("remote", view(s, "g1"))).toBe(true);
    expect(preludeAudible(soundRole(view(s, "g1")), view(s, "g1"))).toBe(false);
  });

  it("plays only while a Prelude is showing", () => {
    expect(preludeAudible("speaker", view(seated(), "g0"))).toBe(false);
    let s = play();
    s = must(must(s, { type: "skipPrelude", guest: "g0" }, 2_000), { type: "skipPrelude", guest: "g1" }, 2_000);
    expect(preludeAudible("speaker", view(s, "g0"))).toBe(false);
    expect(preludeAudible("speaker", view(must(s, { type: "replayPrelude", guest: "g1" }, 3_000), "g0"))).toBe(true);
  });
});
