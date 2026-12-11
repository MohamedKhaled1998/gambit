import { describe, expect, it } from "vitest";
import { viewFor } from "../../src/engine/game";
import type { GameState, GuestView } from "../../src/shared/types";
import { foyerWith, must, playMatch } from "./sim";

describe("every view that names a match carries its id, so a client words it in its own language", () => {
  it("carries the id of the running match, the finished match, the next match and the counted results", () => {
    let s: GameState = must(foyerWith(2), { type: "start", guest: "g0" }, 0);
    const running = viewFor(s, "g0") as Extract<GuestView, { phase: "match" }>;
    expect(running.match.matchId).toBe(s.match!.def.id);

    s = playMatch(s, "g0", 1);
    const played = s.series!.results[0]!.matchId;
    const breakView = viewFor(s, "g1") as Extract<GuestView, { phase: "break" }>;
    expect(breakView.phase).toBe("break");
    expect(breakView.match.matchId).toBe(played);
    expect(breakView.next.matchId).toBe(s.series!.next!.id);
    expect(breakView.series!.results[0]).toMatchObject({ matchId: played });

    s = must(must(s, { type: "ready", guest: "g0" }, 2), { type: "ready", guest: "g1" }, 2);
    s = playMatch(s, "g0", 3);
    const ended = viewFor(s, "g0") as Extract<GuestView, { phase: "ended" }>;
    expect(ended.match!.matchId).toBe(s.series!.results[1]!.matchId);
    expect(ended.series!.results.map((r) => r.matchId)).toEqual(s.series!.results.map((r) => r.matchId));
    for (const c of ended.oneMore!.choices) expect(c.id).toMatch(/^the-/);
  });
});
