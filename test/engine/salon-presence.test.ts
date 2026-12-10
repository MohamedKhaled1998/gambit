import { describe, expect, it, vi } from "vitest";
import { TEST_SALON_ANY, TEST_SALON_MID, type TestSalonState } from "./salon-test-match";

vi.mock("../../src/content/library", async (original) => {
  const real = await original<typeof import("../../src/content/library")>();
  return { ...real, LIBRARY: [...real.LIBRARY.filter((m) => m.kind !== "salon"), TEST_SALON_ANY, TEST_SALON_MID] };
});

import { apply, newGame, viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { must } from "./sim";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `g${i}`);
const started = (n: number): GameState => {
  let s = newGame(5, "salon");
  for (const g of ids(n)) s = must(s, { type: "join", guest: g, name: g }, 0);
  return must(s, { type: "start", guest: "g0" }, 0);
};
const here = (s: GameState, present: string[], now = 1) => must(s, { type: "presence", present }, now);
const intro = (s: GameState, g = "g0") => (viewFor(s, g) as Extract<GuestView, { phase: "match" }>).match.intro!;

describe("a Salon's steps everyone acts in at once", () => {
  it("ends the Prelude once every present guest has skipped, and counts present guests only", () => {
    let s = here(started(5), ["g0", "g1", "g2"]);
    s = must(s, { type: "skipPrelude", guest: "g0" }, 2);
    expect(intro(s)).toMatchObject({ step: "prelude", ready: 1, of: 3 });
    s = must(s, { type: "skipPrelude", guest: "g1" }, 3);
    s = must(s, { type: "skipPrelude", guest: "g2" }, 3);
    expect(intro(s).step).toBe("think");
  });

  it("ends think time when the last guest who hasn't acted drops", () => {
    let s = here(started(3), ["g0", "g1", "g2"]);
    for (const g of ids(3)) s = must(s, { type: "skipPrelude", guest: g }, 2);
    s = must(s, { type: "ready", guest: "g0" }, 3);
    s = must(s, { type: "ready", guest: "g1" }, 3);
    expect(intro(s)).toMatchObject({ step: "think", ready: 2, of: 3 });
    s = here(s, ["g0", "g1"], 4);
    expect(s.match!.intro).toBeNull();
  });

  it("runs to its deadline when nobody is here", () => {
    let s = here(started(3), []);
    expect(intro(s)).toMatchObject({ ready: 0, of: 0 });
    expect(s.match!.intro!.step).toBe("prelude");
    const deadline = s.deadline!;
    s = must(s, { type: "tick" }, deadline - 1);
    expect(s.match!.intro!.step).toBe("prelude");
    s = must(s, { type: "tick" }, deadline);
    expect(s.match!.intro!.step).toBe("think");
  });

  it("counts present guests in the break too", () => {
    let s = started(4);
    for (const g of ids(4)) s = must(s, { type: "skipPrelude", guest: g }, 2);
    for (const g of ids(4)) s = must(s, { type: "ready", guest: g }, 3);
    const st = s.match!.state as TestSalonState;
    s = must({ ...s, match: { ...s.match!, state: { ...st, ranking: [[0, 1, 2, 3].map((i) => `g${i}`)] } } }, { type: "tick" }, 4);
    s = here(s, ["g0", "g1", "g2"], 5);
    s = must(s, { type: "ready", guest: "g0" }, 6);
    expect(viewFor(s, "g0")).toMatchObject({ phase: "break", ready: 1, of: 3 });
  });
});

describe("the minimum to continue", () => {
  const finish = (s: GameState, now: number): GameState => {
    const st = s.match!.state as TestSalonState;
    const ranking = s.guests.map((g) => [g.id]);
    return must({ ...s, match: { ...s.match!, state: { ...st, ranking } } }, { type: "tick" }, now);
  };
  const intoPlay = (s: GameState): GameState => {
    for (const g of s.guests) s = must(s, { type: "skipPrelude", guest: g.id }, 2);
    for (const g of s.guests) s = must(s, { type: "ready", guest: g.id }, 3);
    return s;
  };

  it("ends the Soirée after the match in play when fewer than three guests remain, naming a winner on its score so far", () => {
    let s = intoPlay(started(4));
    s = { ...s, left: ["g2", "g3"] };
    expect(s.phase).toBe("match");
    s = finish(s, 10);
    expect(s.phase).toBe("ended");
    expect(viewFor(s, "g0")).toMatchObject({ phase: "ended", series: { soiree: { winners: [s.guests.find((g) => !["g2", "g3"].includes(g.id))!.id] } } });
  });

  it("goes on while enough guests remain", () => {
    let s = intoPlay(started(4));
    s = finish({ ...s, left: ["g3"] }, 10);
    expect(s.phase).toBe("break");
  });

  it("treats a guest who has left as absent whoever is connected", () => {
    const s = here({ ...started(4), left: ["g3"] }, ["g0", "g1", "g2", "g3"]);
    expect(s.absent).toContain("g3");
  });

  it("ends the Soirée at once when the break is open and too few remain", () => {
    let s = intoPlay(started(4));
    s = finish(s, 10);
    expect(s.phase).toBe("break");
    s = here({ ...s, left: ["g2", "g3"] }, ["g0", "g1"], 11);
    expect(s.phase).toBe("ended");
    void apply;
  });
});
