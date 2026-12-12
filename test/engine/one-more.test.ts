import { describe, expect, it } from "vitest";
import { LIBRARY } from "../../src/content/library";
import { apply, viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, must, playMatch } from "./sim";

/** A 2–0 series for g0, over on its end screen. */
function sweep(): GameState {
  let s = must(foyerWith(2), { type: "start", guest: "g0" }, 0);
  s = playMatch(s, "g0", 1);
  s = must(must(s, { type: "ready", guest: "g0" }, 2), { type: "ready", guest: "g1" }, 2);
  s = playMatch(s, "g0", 3);
  expect(s.phase).toBe("ended");
  return s;
}
const ended = (s: GameState, g: string) => viewFor(s, g) as Extract<GuestView, { phase: "ended" }>;

describe("One more", () => {
  it("plays The Quadrille as a single match after a 2–0 series, once both guests accept", () => {
    let s = sweep();
    s = must(s, { type: "pickOneMore", guest: "g0", match: "the-quadrille" }, 10);
    s = must(s, { type: "acceptOneMore", guest: "g0" }, 11);
    expect(s.phase).toBe("ended");
    expect(ended(s, "g1").oneMore).toMatchObject({ picked: "the-quadrille", accepted: 1, acceptedByYou: false });
    s = must(s, { type: "acceptOneMore", guest: "g1" }, 12);
    expect(s).toMatchObject({ phase: "match", seriesLength: "single" });
    expect(s.match!.def.id).toBe("the-quadrille");
    expect(s.guests.map((g) => g.id)).toEqual(["g0", "g1"]);
    s = playMatch(s, "g1", 20);
    expect(s.phase).toBe("ended");
    const v = ended(s, "g0");
    expect(v.series).toMatchObject({ winner: "g1", results: [{ matchId: "the-quadrille", name: "The Quadrille", winner: "g1" }] });
    expect(v.oneMore).toMatchObject({ canPick: true, picked: null });
  });

  it("lists the matches not played in the series first, and only to the Host as pickable", () => {
    const s = sweep();
    const played = s.series!.results.map((r) => r.matchId);
    const choices = ended(s, "g0").oneMore!.choices;
    const firstPlayed = choices.findIndex((c) => c.played);
    expect(played.length).toBe(2);
    expect(choices.slice(0, firstPlayed === -1 ? choices.length : firstPlayed).every((c) => !c.played)).toBe(true);
    expect(choices.map((c) => c.id).sort()).toEqual(LIBRARY.filter((m) => m.kind === "duel").map((m) => m.id).sort());
    expect(ended(s, "g1").oneMore!.canPick).toBe(false);
  });

  it("rejects a pick from a guest who isn't the Host, an unknown match, an accept before a pick, and any time but the end screen", () => {
    const s = sweep();
    expect(apply(s, { type: "pickOneMore", guest: "g1", match: "the-quadrille" }, 10)).toEqual({ ok: false, reason: "only the Host can do that" });
    expect(apply(s, { type: "pickOneMore", guest: "g0", match: "nope" }, 10)).toEqual({ ok: false, reason: "no such match" });
    expect(apply(s, { type: "acceptOneMore", guest: "g1" }, 10)).toEqual({ ok: false, reason: "no such step is running" });
    const running = must(foyerWith(2), { type: "start", guest: "g0" }, 0);
    expect(apply(running, { type: "pickOneMore", guest: "g0", match: "the-quadrille" }, 1)).toEqual({ ok: false, reason: "the game hasn't ended" });
  });

  it("clears the accepts when the Host changes the pick, and leaves the finished series' result alone", () => {
    let s = sweep();
    const before = structuredClone(s.series!.results);
    s = must(s, { type: "pickOneMore", guest: "g0", match: "the-quadrille" }, 10);
    s = must(s, { type: "acceptOneMore", guest: "g1" }, 11);
    expect(apply(s, { type: "acceptOneMore", guest: "g1" }, 12)).toEqual({ ok: false, reason: "you have already submitted" });
    s = must(s, { type: "pickOneMore", guest: "g0", match: "the-weave" }, 12);
    expect(ended(s, "g1").oneMore).toMatchObject({ picked: "the-weave", accepted: 0 });
    expect(s.series!.results).toEqual(before);
    expect(s.series!.winner).toBe("g0");
  });
});
