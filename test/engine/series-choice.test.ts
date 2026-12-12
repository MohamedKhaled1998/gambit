import { describe, expect, it } from "vitest";
import { LIBRARY } from "../../src/content/library";
import { apply, normalizeState, viewFor } from "../../src/engine/game";
import type { GameState } from "../../src/shared/types";
import { foyerWith, intoPlay, must, playMatch } from "./sim";

const started = (s = foyerWith(2)) => must(s, { type: "start", guest: "g0" }, 0);

describe("the Host's series choice", () => {
  it("defaults to the best of three with every match allowed, in both guests' views", () => {
    for (const g of ["g0", "g1"]) {
      const v = viewFor(foyerWith(2), g)!;
      expect(v).toMatchObject({ seriesLength: "best-of-three", canChoose: g === "g0" });
      expect((v as { matches: { allowed: boolean }[] }).matches.every((m) => m.allowed)).toBe(true);
    }
  });

  it("shows both guests the length and matches the Host sets", () => {
    let s = must(foyerWith(2), { type: "setSeriesLength", guest: "g0", length: "single" });
    s = must(s, { type: "setAllowedMatches", guest: "g0", matches: ["the-cipher"] });
    const v = viewFor(s, "g1") as { seriesLength: string; matches: { id: string; allowed: boolean }[] };
    expect(v.seriesLength).toBe("single");
    expect(v.matches.filter((m) => m.allowed).map((m) => m.id)).toEqual(["the-cipher"]);
  });

  it("rejects a guest who isn't the Host, an empty set, an unknown match and a started game", () => {
    const s = foyerWith(2);
    expect(apply(s, { type: "setSeriesLength", guest: "g1", length: "single" }, 0)).toEqual({ ok: false, reason: "only the Host can do that" });
    expect(apply(s, { type: "setAllowedMatches", guest: "g1", matches: ["the-cipher"] }, 0)).toEqual({ ok: false, reason: "only the Host can do that" });
    expect(apply(s, { type: "setAllowedMatches", guest: "g0", matches: [] }, 0)).toEqual({ ok: false, reason: "allow at least one match" });
    expect(apply(s, { type: "setAllowedMatches", guest: "g0", matches: ["nope"] }, 0)).toEqual({ ok: false, reason: "no such match" });
    const go = started(s);
    expect(apply(go, { type: "setSeriesLength", guest: "g0", length: "single" }, 0)).toEqual({ ok: false, reason: "the game has started" });
    expect(apply(go, { type: "setAllowedMatches", guest: "g0", matches: ["the-cipher"] }, 0)).toEqual({ ok: false, reason: "the game has started" });
  });

  it("draws only the allowed matches, and teaches a lone allowed match once", () => {
    let s = must(foyerWith(2, 7), { type: "setAllowedMatches", guest: "g0", matches: ["the-weave"] });
    s = started(s);
    expect(s.match!.def.id).toBe("the-weave");
    expect(s.match!.intro!.step).toBe("video");
    s = playMatch(s, "g0", 10);
    expect(s.phase).toBe("break");
    expect(s.series!.next!.id).toBe("the-weave");
    s = must(must(s, { type: "ready", guest: "g0" }, 11), { type: "ready", guest: "g1" }, 11);
    expect(s.match!.intro!.step).toBe("think");
    expect(s.match!.intro!.later).toBe(true);
  });

  it("ends a single match at its first win, and replays a tie", () => {
    let s = must(foyerWith(2), { type: "setSeriesLength", guest: "g0", length: "single" });
    s = started(s);
    const tied = playMatch(s, "tie", 5);
    expect(tied.phase).toBe("match");
    expect(tied.series!.results).toEqual([]);
    const won = playMatch(intoPlay(tied, 6), "g1", 7);
    expect(won).toMatchObject({ phase: "ended" });
    expect(won.series!.winner).toBe("g1");
  });

  it("keeps the length and allowed matches through a Rematch", () => {
    let s = must(foyerWith(2), { type: "setSeriesLength", guest: "g0", length: "single" });
    s = must(s, { type: "setAllowedMatches", guest: "g0", matches: ["the-cipher"] });
    s = playMatch(started(s), "g0", 5);
    expect(s.phase).toBe("ended");
    s = must(must(s, { type: "rematch", guest: "g0" }, 6), { type: "rematch", guest: "g1" }, 6);
    expect(s).toMatchObject({ phase: "match", seriesLength: "single", allowed: ["the-cipher"] });
    expect(s.match!.def.id).toBe("the-cipher");
  });
});

describe("a game saved before the Host's choice existed", () => {
  it("is normalised to the best of three with every match allowed, and starts a series", () => {
    const { seriesLength: _a, allowed: _b, ...legacy } = foyerWith(2);
    const s = normalizeState(legacy as unknown as GameState);
    expect(s).toMatchObject({ seriesLength: "best-of-three", allowed: LIBRARY.filter((m) => m.kind === "duel").map((m) => m.id) });
    expect(viewFor(s, "g0")).toMatchObject({ phase: "foyer", seriesLength: "best-of-three" });
    expect(started(s).phase).toBe("match");
  });

  it("keeps a state's own choice", () => {
    const s = must(foyerWith(2), { type: "setSeriesLength", guest: "g0", length: "single" });
    expect(normalizeState(s)).toEqual(s);
  });

  it("rejects an unknown series length", () => {
    expect(apply(foyerWith(2), { type: "setSeriesLength", guest: "g0", length: "best-of-nine" as never }, 0)).toEqual({ ok: false, reason: "no such series length" });
  });
});
