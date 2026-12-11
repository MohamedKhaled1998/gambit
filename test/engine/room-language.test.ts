import { describe, expect, it } from "vitest";
import { apply, newGame, normalizeState, viewFor } from "../../src/engine/game";
import { endedGame, foyerWith, must } from "./sim";

describe("the Host room speaker language", () => {
  it("is English when a game is made without one, and the Host's device language when given", () => {
    expect(viewFor(foyerWith(1), "g0")!.roomLanguage).toBe("en");
    const s = must(newGame(1, "duel", "ar"), { type: "join", guest: "g0", name: "Ana" });
    expect(viewFor(s, "g0")!.roomLanguage).toBe("ar");
  });

  it("is English for a game saved before it existed", () => {
    const { roomLanguage: _gone, ...old } = foyerWith(1);
    expect(normalizeState(old as never).roomLanguage).toBe("en");
  });

  it("is changed by the Host in the Foyer and seen by every guest and onlooker", () => {
    let s = must(foyerWith(2), { type: "join", guest: "w", name: "Wen", role: "watch" });
    s = must(s, { type: "setRoomLanguage", guest: "g0", language: "ar" });
    for (const id of ["g0", "g1", "w"]) expect(viewFor(s, id)!.roomLanguage).toBe("ar");
    s = must(s, { type: "setRoomLanguage", guest: "g0", language: "en" });
    for (const id of ["g0", "g1", "w"]) expect(viewFor(s, id)!.roomLanguage).toBe("en");
  });

  it("is changed by the Host during think time and the match, and kept through the break", () => {
    let s = must(foyerWith(2), { type: "start", guest: "g0" }, 10);
    s = must(s, { type: "setRoomLanguage", guest: "g0", language: "ar" }, 11);
    expect(viewFor(s, "g1")!.roomLanguage).toBe("ar");
    expect(s.phase).toBe("match");
  });

  it("can be changed while the game is paused, since the menu stays open", () => {
    let s = must(foyerWith(2), { type: "start", guest: "g0" }, 10);
    s = must(s, { type: "pause", guest: "g0" }, 11);
    expect(viewFor(must(s, { type: "setRoomLanguage", guest: "g0", language: "ar" }, 12), "g1")!.roomLanguage).toBe("ar");
  });

  it("is rejected once the game has ended, because no explainer plays any more", () => {
    expect(apply(endedGame(), { type: "setRoomLanguage", guest: "g0", language: "ar" }, 1)).toEqual({ ok: false, reason: "the game has ended" });
  });

  it("is rejected from a guest who isn't the Host, in the Foyer and in play", () => {
    const foyer = foyerWith(2);
    expect(apply(foyer, { type: "setRoomLanguage", guest: "g1", language: "ar" }, 1)).toEqual({ ok: false, reason: "only the Host can do that" });
    const playing = must(foyer, { type: "start", guest: "g0" }, 10);
    expect(apply(playing, { type: "setRoomLanguage", guest: "g1", language: "ar" }, 11)).toEqual({ ok: false, reason: "only the Host can do that" });
  });

  it("is rejected from an onlooker and from someone with no seat", () => {
    const s = must(foyerWith(2), { type: "join", guest: "w", name: "Wen", role: "watch" });
    expect(apply(s, { type: "setRoomLanguage", guest: "w", language: "ar" }, 1)).toEqual({ ok: false, reason: "onlookers can't act on play" });
    expect(apply(s, { type: "setRoomLanguage", guest: "nobody", language: "ar" }, 1)).toEqual({ ok: false, reason: "no such guest" });
  });

  it("rejects a language the game doesn't speak", () => {
    expect(apply(foyerWith(1), { type: "setRoomLanguage", guest: "g0", language: "fr" as never }, 1)).toEqual({ ok: false, reason: "no such language" });
  });
});
