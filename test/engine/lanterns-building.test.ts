import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import { checkGarland } from "../../src/engine/lanterns/garland";
import type { LanternsAction, LanternsState } from "../../src/engine/lanterns/lanterns";
import type { LanternsDef, LanternsView } from "../../src/shared/types";

const lanterns = MATCH_TYPES.lanterns as unknown as MatchType<LanternsDef, LanternsState, LanternsAction>;
const G: [string, string] = ["g0", "g1"];
const T0 = 1_000;
const BUILT = T0 + 180_000;

const DEF: LanternsDef = {
  id: "test-lanterns",
  name: "Test Lanterns",
  type: "lanterns",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "lanterns", durationSeconds: 50, script: { en: "Lanterns." }, captions: { en: [{ startSeconds: 0, endSeconds: 50, text: "Lanterns." }] } },
  thinkSeconds: { first: 90, later: 30 },
  glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
  fortunes: { min: 0, max: 9 },
  copies: 2,
  total: 30,
  buildSeconds: 180,
  playSeconds: 20,
  resultSeconds: 3,
  showings: 7,
};

const start = (seed = 7, def: LanternsDef = DEF) => lanterns.start(def, G, seed, T0).state;
const act = (st: LanternsState, action: LanternsAction, guest: string, now: number): LanternsState => {
  const r = lanterns.apply(st, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const refused = (st: LanternsState, action: LanternsAction, guest: string, now: number): string => {
  const r = lanterns.apply(st, action, guest, now);
  if (r.ok) throw new Error("accepted");
  return r.reason;
};
const view = (st: LanternsState, guest: string) => lanterns.viewFor(st, guest) as LanternsView;
const seal = (fortunes: unknown): LanternsAction => ({ type: "sealGarland", fortunes: fortunes as number[] });
const set = (fortunes: unknown): LanternsAction => ({ type: "setGarland", fortunes: fortunes as (number | null)[] });
const _ = null;
const A = [0, 1, 3, 4, 5, 8, 9];
const B = [2, 2, 4, 4, 5, 6, 7];

describe("Building a Garland", () => {
  it("opens a 3-minute building step with the match's settings, nothing set and nobody ready", () => {
    const st = start();
    expect(lanterns.nextDeadline(st)).toBe(BUILT);
    for (const g of G)
      expect(view(st, g)).toEqual({
        type: "lanterns",
        step: "building",
        glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
        fortunes: { min: 0, max: 9 },
        copies: 2,
        total: 30,
        garland: [_, _, _, _, _, _, _],
        sealed: false,
        ready: 0,
        of: 2,
        showing: 0,
        showings: 7,
        leader: null,
        play: null,
        choice: null,
        shown: [],
        record: [],
        showingsWon: { g0: 0, g1: 0 },
        unshown: { g0: { dim: 2, low: 2, bright: 2, brightest: 1 }, g1: { dim: 2, low: 2, bright: 2, brightest: 1 } },
        deadline: BUILT,
      });
  });

  it("takes its settings from the match data", () => {
    const st = start(7, { ...DEF, glows: ["dim", "bright", "dim"], total: 12, buildSeconds: 60 });
    expect(lanterns.nextDeadline(st)).toBe(T0 + 60_000);
    expect(view(st, "g0")).toMatchObject({ glows: ["dim", "bright", "dim"], total: 12, garland: [_, _, _] });
  });

  it("seals a valid Garland for good and counts '1 of 2 ready' for both guests", () => {
    const st = act(start(), seal(A), "g0", 2_000);
    expect(view(st, "g0")).toMatchObject({ step: "building", garland: A, sealed: true, ready: 1, of: 2 });
    expect(view(st, "g1")).toMatchObject({ step: "building", garland: [_, _, _, _, _, _, _], sealed: false, ready: 1, of: 2 });
    expect(refused(st, seal(B), "g0", 3_000)).toBe("you have already submitted");
    expect(refused(st, set(B), "g0", 3_000)).toBe("you have already submitted");
  });

  const invalid: [string, unknown, string][] = [
    ["goes down", [0, 1, 3, 2, 5, 8, 9], "that Garland goes down"],
    ["holds a Fortune three times", [1, 1, 1, 2, 3, 4, 5], "that Garland holds a Fortune too many times"],
    ["adds up to over 30", [1, 2, 3, 4, 5, 8, 9], "that Garland adds up to too much"],
    ["holds a Fortune out of range", [0, 1, 2, 3, 4, 5, 10], "that Garland holds a Fortune out of range"],
    ["has the wrong number of Lanterns", [0, 1, 2, 3, 4, 5], "that Garland has the wrong number of Lanterns"],
    ["is no list at all", "0123456", "that Garland has the wrong number of Lanterns"],
    ["is still being built", [0, 1, 2, _, 4, 5, 6], "that Garland holds a Fortune out of range"],
  ];
  for (const [name, fortunes, reason] of invalid) {
    it(`rejects sealing a Garland that ${name}, with its reason`, () => {
      const st = start();
      expect(refused(st, seal(fortunes), "g0", 2_000)).toBe(reason);
      expect(view(st, "g0").sealed).toBe(false);
    });
  }

  it("ends the step once both guests have sealed", () => {
    let st = act(start(), seal(A), "g0", 2_000);
    st = act(st, seal(B), "g1", 3_000);
    expect(view(st, "g0")).toMatchObject({ step: "showings", garland: A, ready: 2 });
    expect(view(st, "g1")).toMatchObject({ step: "showings", garland: B, ready: 2 });
    expect(refused(st, set(A), "g0", 4_000)).toBe("no such step is running");
  });

  it("keeps a pending Garland private and changeable until it is sealed", () => {
    let st = act(start(), set([0, 1, _, _, _, _, _]), "g0", 2_000);
    const rival = JSON.stringify(view(st, "g1"));
    expect(view(st, "g0")).toMatchObject({ garland: [0, 1, _, _, _, _, _], sealed: false, ready: 0 });
    st = act(st, set([0, 2, 2, _, _, _, _]), "g0", 3_000);
    expect(view(st, "g0").garland).toEqual([0, 2, 2, _, _, _, _]);
    expect(JSON.stringify(view(st, "g1"))).toBe(rival);
    expect(JSON.stringify(view(st, "onlooker"))).toBe(JSON.stringify(view(start(), "onlooker")));
  });

  it("accepts a pending Garland that breaks a rule, but not one of the wrong shape", () => {
    const st = start();
    expect(view(act(st, set([9, 0, 9, 9, _, _, _]), "g0", 2_000), "g0").garland).toEqual([9, 0, 9, 9, _, _, _]);
    expect(refused(st, set([0, 1]), "g0", 2_000)).toBe("that Garland has the wrong number of Lanterns");
    expect(refused(st, set([0, 1, 2, 3, 4, 5, 12]), "g0", 2_000)).toBe("that Garland holds a Fortune out of range");
  });

  it("shows an onlooker no Garland", () => {
    const st = act(act(start(), set(A), "g0", 2_000), seal(B), "g1", 2_500);
    expect(view(st, "onlooker")).toMatchObject({ garland: null, sealed: false, ready: 1, of: 2 });
  });
});

describe("The building deadline", () => {
  it("waits until the exact deadline, and refuses a Garland sealed at it", () => {
    const st = act(start(), set(A), "g0", 2_000);
    expect(view(lanterns.tick(st, BUILT - 1), "g0")).toMatchObject({ step: "building", sealed: false });
    expect(refused(st, seal(A), "g0", BUILT)).toBe("time is up");
    expect(refused(st, set(B), "g0", BUILT)).toBe("time is up");
    expect(view(lanterns.tick(st, BUILT), "g0")).toMatchObject({ step: "showings", sealed: true });
  });

  it("seals a complete, valid pending Garland as it is", () => {
    let st = act(start(), set([0, 1, 3, 4, 5, 8, 8]), "g0", 2_000);
    st = act(st, seal(B), "g1", 3_000);
    expect(view(lanterns.tick(st, BUILT), "g0").garland).toEqual([0, 1, 3, 4, 5, 8, 8]);
  });

  it("keeps a guest's sealed Garland and their rival's valid pending one through the deadline", () => {
    let st = act(start(), seal(A), "g0", 2_000);
    st = act(st, set(B), "g1", 3_000);
    const done = lanterns.tick(st, BUILT);
    expect(view(done, "g0").garland).toEqual(A);
    expect(view(done, "g1").garland).toEqual(B);
  });

  const replaced: [string, (number | null)[] | undefined][] = [
    ["no pending Garland", undefined],
    ["an unfinished one", [0, 1, 3, 4, 5, 8, _]],
    ["one that goes down", [0, 1, 3, 2, 5, 8, 9]],
    ["one that adds up to over 30", [1, 2, 3, 4, 5, 8, 9]],
    ["one with a Fortune three times", [1, 1, 1, 2, 3, 4, 5]],
  ];
  for (const [name, pending] of replaced) {
    it(`gives a guest with ${name} a random valid Garland drawn from the seed`, () => {
      const build = (seed: number) => {
        let st = start(seed);
        if (pending) st = act(st, set(pending), "g0", 2_000);
        return view(lanterns.tick(st, BUILT), "g0").garland;
      };
      const drawn = build(7);
      expect(checkGarland(DEF, drawn).ok).toBe(true);
      expect(drawn).not.toEqual(pending);
      expect(build(7)).toEqual(drawn);
      expect(new Set([7, 8, 9, 10, 11].map((seed) => JSON.stringify(build(seed)))).size).toBeGreaterThan(1);
    });
  }

  it("never leaves a Garland in play that isn't valid, whatever was pending", () => {
    const pending = fc.array(fc.option(fc.integer({ min: 0, max: 9 }), { nil: null }), { minLength: 7, maxLength: 7 });
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), pending, pending, (seed, a, b) => {
        const st = lanterns.tick(act(act(start(seed), set(a), "g0", 2_000), set(b), "g1", 2_000), BUILT);
        return G.every((g) => checkGarland(DEF, view(st, g).garland).ok);
      }),
    );
  });
});
