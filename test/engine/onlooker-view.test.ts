import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { apply, viewFor } from "../../src/engine/game";
import type { GameState, GuestId } from "../../src/shared/types";
import { CASES } from "./leak-harness";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const watch = (s: GameState, id = "o") => must(s, { type: "join", guest: id, name: id, role: "watch" }, 0);
const started = (seed?: number) => watch(must(foyerWith(2, seed), { type: "start", guest: "g0" }, 0));

describe("an onlooker's view of play", () => {
  it("shows the Prelude, with nothing to act on and nobody counted", () => {
    const v = viewFor(started(), "o")!;
    expect(v.phase).toBe("match");
    if (v.phase !== "match") return;
    expect(v.match.intro).toMatchObject({ step: "prelude", ready: 0, acted: false });
    expect(v.match.intro!.prelude).not.toBeNull();
  });

  it("never counts an onlooker in '1 of 2 ready', and can't skip", () => {
    const s = started();
    expect(apply(s, { type: "skipPrelude", guest: "o" }, 0).ok).toBe(false);
    const one = must(s, { type: "skipPrelude", guest: "g0" }, 0);
    const v = viewFor(one, "o")!;
    if (v.phase !== "match") throw new Error("match expected");
    expect(v.match.intro).toMatchObject({ ready: 1, acted: false });
  });

  it("shows think time", () => {
    const s = must(must(started(), { type: "skipPrelude", guest: "g0" }, 0), { type: "skipPrelude", guest: "g1" }, 0);
    const v = viewFor(s, "o")!;
    if (v.phase !== "match") throw new Error("match expected");
    expect(v.match.intro).toMatchObject({ step: "think", acted: false });
  });

  it("shows the Cipher without either secret or any pending guess", () => {
    let s = intoPlay(started(), 0);
    s = must(s, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 0);
    s = must(s, { type: "submitSecret", guest: "g1", tiles: [..."2×3^2=9×2"] }, 0);
    s = must(s, { type: "submitGuess", guest: "g0", tiles: [..."123456789"] }, 0);
    const v = viewFor(s, "o")!;
    if (v.phase !== "match" || v.match.view?.type !== "cipher") throw new Error("cipher expected");
    expect(v.match.view).toMatchObject({ secret: null, opponentSecret: null, guess: null, submitted: false, opponentGuessed: false, ready: 1 });
    expect(JSON.stringify(v.match.view)).not.toContain("18+63=9^2");
    expect(JSON.stringify(v.match.view)).not.toContain("2×3^2=9×2");
  });

  it("shows the Quadrille without a Routine being set", () => {
    const only = must(foyerWith(2), { type: "setAllowedMatches", guest: "g0", matches: ["the-quadrille"] }, 0);
    const s = intoPlay(must(watch(only), { type: "start", guest: "g0" }, 0), 0);
    const v = viewFor(s, "o")!;
    if (v.phase !== "match" || v.match.view?.type !== "quadrille") throw new Error("quadrille expected");
    expect(v.match.view.draft).toBeNull();
    expect(v.match.view.routines["g0"]!.every((r) => r.figure === null)).toBe(true);
  });

  it("shows everything at the unmasking, in the break", () => {
    const s = playMatch(started(), "g0", 0);
    const v = viewFor(s, "o")!;
    expect(v.phase).toBe("break");
    if (v.phase !== "break" || v.match.view.type !== "cipher") throw new Error("cipher break expected");
    expect(v.match.view.secret).not.toBeNull();
    expect(v.match.view.opponentSecret).not.toBeNull();
    expect(v).toMatchObject({ readied: false });
  });

  it("shows the end screen with no way to pick or accept", () => {
    const s = must(started(), { type: "endGame", guest: "g0" }, 0);
    expect(viewFor(s, "o")).toMatchObject({ phase: "ended" });
  });
});

describe("leaks to an onlooker", () => {
  it("never change an onlooker's view when either guest's private data changes", () => {
    const states: GameState[] = [];
    let s = intoPlay(started(), 0);
    states.push(s);
    s = must(s, { type: "submitSecret", guest: "g0", tiles: [..."18+63=9^2"] }, 0);
    s = must(s, { type: "submitSecret", guest: "g1", tiles: [..."2×3^2=9×2"] }, 0);
    states.push(s);
    states.push(must(s, { type: "submitGuess", guest: "g0", tiles: [..."123456789"] }, 0));
    states.push(started(), foyerWith(2));
    for (const c of CASES)
      fc.assert(
        fc.property(fc.constantFrom(...states), fc.integer(), fc.constantFrom<GuestId>("g0", "g1"), (state, value, who) => {
          fc.pre(!c.phases || c.phases.includes(state.phase));
          const base = state;
          const changed: GameState = c.setState ? c.setState(base, who, value, "o") : { ...base, guests: base.guests.map((g) => (g.id === who ? c.set!(g, value) : g)) };
          expect(viewFor(changed, "o"), c.name).toEqual(viewFor(base, "o"));
        }),
      );
  });
});
