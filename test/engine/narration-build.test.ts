import { describe, expect, it } from "vitest";
import type { MatchDef } from "../../src/shared/types";
import type { NarratorLineDef } from "../../src/content/narrator";
import { NARRATION_SETTINGS, manifestFor, narrationScript as script, pickLines, planBuild, type Existing } from "../../src/content/narration-script";

const NARRATOR: Record<string, NarratorLineDef> = {
  hello: { first: "Welcome to the house.", seconds: 5, short: "Welcome." },
  break: { first: "Take a breath.", seconds: 4, short: "Break." },
};
const LIBRARY = [{ id: "cipher", prelude: [{ seconds: 5, caption: "Ana builds a secret." }, { seconds: 5, caption: "Ben guesses." }] }] as unknown as MatchDef[];
const narrationScript = () => script(LIBRARY, NARRATOR);

const done = (script = narrationScript()): Map<string, Existing> =>
  new Map(script.map((l) => [l.id, { manifest: manifestFor(l, "voice-1"), wav: true, opus: true, aac: true }]));
const lookup = (m: Map<string, Existing>) => (id: string): Existing => m.get(id) ?? { manifest: null, wav: false, opus: false, aac: false };

describe("the narration content build", () => {
  it("scripts every Narrator line and every Prelude beat, each with its own file", () => {
    const script = narrationScript();
    const ids = script.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of Object.keys(NARRATOR)) expect(ids).toEqual(expect.arrayContaining([`line-${id}-first`, `line-${id}-short`]));
    for (const def of LIBRARY) for (let i = 1; i <= def.prelude.length; i++) expect(ids).toContain(`prelude-${def.id}-${i}`);
  });

  it("scripts nothing while the library and the Narrator have no lines", () => {
    expect(script([], {})).toEqual([]);
  });

  it("generates every line when nothing is built yet", () => {
    const plan = planBuild(narrationScript(), "voice-1", lookup(new Map()));
    expect(plan.generate).toHaveLength(narrationScript().length);
  });

  it("does nothing, and so needs no API, when every file is up to date", () => {
    const plan = planBuild(narrationScript(), "voice-1", lookup(done()));
    expect(plan.generate).toEqual([]);
    expect(plan.encode).toEqual([]);
  });

  it("regenerates only a line whose script changed", () => {
    const script = narrationScript();
    const files = done(script);
    const changed = script.map((l, i) => (i === 3 ? { ...l, text: l.text + " Do." } : l));
    const plan = planBuild(changed, "voice-1", lookup(files));
    expect(plan.generate.map((l) => l.id)).toEqual([script[3]!.id]);
  });

  it("regenerates everything when the voice changes", () => {
    expect(planBuild(narrationScript(), "voice-2", lookup(done())).generate).toHaveLength(narrationScript().length);
  });

  it("re-encodes from the WAV master, without the API, when an Opus or AAC file is missing", () => {
    const script = narrationScript();
    const files = done(script);
    files.set(script[0]!.id, { ...files.get(script[0]!.id)!, aac: false });
    const plan = planBuild(script, "voice-1", lookup(files));
    expect(plan.generate).toEqual([]);
    expect(plan.encode.map((l) => l.id)).toEqual([script[0]!.id]);
  });

  it("keeps the script, model, voice and settings in each file's manifest, and never the API key", () => {
    const m = manifestFor(narrationScript()[0]!, "voice-1");
    expect(m).toMatchObject({ model: NARRATION_SETTINGS.model, voiceId: "voice-1", settings: { provider: "ElevenLabs", seed: NARRATION_SETTINGS.seed, format: "wav_44100" } });
    expect(JSON.stringify(m)).not.toMatch(/key|token|secret/i);
  });

  it("speaks a line again when it is asked for by id, though its take is current", () => {
    const script = narrationScript();
    const plan = planBuild(script, "voice-1", lookup(done(script)), ["prelude-cipher-2"]);
    expect(plan.generate.map((l) => l.id)).toEqual(["prelude-cipher-2"]);
    expect(plan.current).toHaveLength(script.length - 1);
  });

  it("picks lines by id, or by an id prefix ending in *, and names the ids it doesn't know", () => {
    const { picked, unknown } = pickLines(narrationScript(), ["prelude-cipher-*", "line-hello-first", "line-nobody-short"]);
    expect(picked.map((l) => l.id)).toEqual(["line-hello-first", "prelude-cipher-1", "prelude-cipher-2"]);
    expect(unknown).toEqual(["line-nobody-short"]);
  });

  it("gives each Prelude beat the beats either side as context, and a Narrator line none", () => {
    const byId = new Map(narrationScript().map((l) => [l.id, l]));
    expect(byId.get("prelude-cipher-1")).toMatchObject({ next: "Ben guesses." });
    expect(byId.get("prelude-cipher-1")!.previous).toBeUndefined();
    expect(byId.get("prelude-cipher-2")).toMatchObject({ previous: "Ana builds a secret." });
    expect(byId.get("line-hello-first")!.previous).toBeUndefined();
  });

  it("speaks every line again once, when the Narrator moves from Fish Audio to ElevenLabs", () => {
    const script = narrationScript();
    const fish = new Map(script.map((l) => [l.id, { manifest: { ...manifestFor(l, "voice-1"), scriptHash: "fish" }, wav: true, opus: true, aac: true }]));
    expect(planBuild(script, "voice-1", lookup(fish)).generate).toHaveLength(script.length);
  });
});
