import { describe, expect, it } from "vitest";
import { apply, newGame, viewFor } from "../../src/engine/game";
import { maskKey } from "../../src/engine/masks";
import type { Action, GameState } from "../../src/shared/types";
import { foyerWith, must } from "./sim";

const watch = (s: GameState, id: string, now = 0) => must(s, { type: "join", guest: id, name: id, role: "watch" }, now);
const crowd = (s: GameState, n: number) => Array.from({ length: n }).reduce<GameState>((acc, _, i) => watch(acc, `o${i}`), s);

describe("joining to watch", () => {
  it("lets a joiner choose Watch while a seat is free, and leaves the seats alone", () => {
    const s = watch(foyerWith(1), "o0");
    expect(s.guests).toHaveLength(1);
    expect(s.onlookers.map((o) => o.id)).toEqual(["o0"]);
  });

  it("lets a joiner choose Play by default", () => {
    expect(foyerWith(1).onlookers).toEqual([]);
  });

  it("makes Watch the only choice once both seats are taken", () => {
    const full = foyerWith(2);
    expect(apply(full, { type: "join", guest: "x", name: "X" }, 0)).toEqual({ ok: false, reason: "no seat is free" });
    expect(apply(full, { type: "join", guest: "x", name: "X", role: "play" }, 0)).toEqual({ ok: false, reason: "no seat is free" });
    expect(watch(full, "x").onlookers).toHaveLength(1);
  });

  it("makes Watch the only choice once the doors have closed, and still lets onlookers in", () => {
    const started = must(foyerWith(2), { type: "start", guest: "g0" }, 0);
    expect(apply(started, { type: "join", guest: "x", name: "X" }, 0)).toEqual({ ok: false, reason: "doors are closed" });
    expect(watch(started, "x").onlookers).toHaveLength(1);
  });

  it("tells the 21st onlooker the game is full", () => {
    const twenty = crowd(foyerWith(2), 20);
    expect(twenty.onlookers).toHaveLength(20);
    expect(apply(twenty, { type: "join", guest: "late", name: "Late", role: "watch" }, 0)).toEqual({ ok: false, reason: "this game is full" });
  });

  it("needs a name, as a guest does", () => {
    expect(apply(foyerWith(0), { type: "join", guest: "x", name: " ", role: "watch" }, 0)).toEqual({ ok: false, reason: "name needed" });
  });

  it("gives every onlooker a mask from the seed, unlike every other mask in the game", () => {
    const s = crowd(foyerWith(2), 20);
    const keys = [...s.guests, ...s.onlookers].map((p) => `${p.mask.colour}/${p.mask.shape}`);
    expect(new Set(keys).size).toBe(22);
    expect(crowd(foyerWith(2), 20).onlookers.map((o) => maskKey(o.mask))).toEqual(s.onlookers.map((o) => maskKey(o.mask)));
  });

  it("starts an onlooker's in-person switch on", () => {
    expect(watch(foyerWith(2), "o").onlookers[0]!.inPerson).toBe(true);
    expect(foyerWith(2).guests[0]!.inPerson).not.toBe(true);
  });

  it("doesn't count onlookers towards starting", () => {
    expect(apply(watch(foyerWith(1), "o"), { type: "start", guest: "g0" }, 0)).toEqual({ ok: false, reason: "need exactly 2 guests to start" });
    expect(viewFor(watch(foyerWith(2), "o"), "g0")).toMatchObject({ canStart: true });
  });

  it("shows the Gallery as masks in a guest's Foyer view, without ids to act on", () => {
    const v = viewFor(watch(foyerWith(2), "o"), "g0")!;
    expect(v.gallery).toEqual([{ id: "o", name: "o", mask: expect.any(Object) }]);
  });
});

describe("switching seats in the Foyer", () => {
  it("lets an onlooker take a free seat", () => {
    const s = must(watch(foyerWith(1), "o"), { type: "switchRole", guest: "o", role: "play" });
    expect(s.guests.map((g) => g.id)).toEqual(["g0", "o"]);
    expect(s.onlookers).toEqual([]);
  });

  it("refuses an onlooker when both seats are taken", () => {
    expect(apply(watch(foyerWith(2), "o"), { type: "switchRole", guest: "o", role: "play" }, 0)).toEqual({ ok: false, reason: "no seat is free" });
  });

  it("lets a guest switch to Watch, freeing the seat", () => {
    const s = must(foyerWith(2), { type: "switchRole", guest: "g1", role: "watch" });
    expect(s.guests.map((g) => g.id)).toEqual(["g0"]);
    expect(s.onlookers.map((o) => o.id)).toEqual(["g1"]);
  });

  it("keeps the Host in a seat", () => {
    expect(apply(foyerWith(2), { type: "switchRole", guest: "g0", role: "watch" }, 0)).toEqual({ ok: false, reason: "the Host keeps their seat" });
  });

  it("fixes the seats once the doors close", () => {
    const started = watch(must(foyerWith(2), { type: "start", guest: "g0" }), "o");
    expect(apply(started, { type: "switchRole", guest: "o", role: "play" }, 0)).toEqual({ ok: false, reason: "the game has started" });
    expect(apply(started, { type: "switchRole", guest: "g1", role: "watch" }, 0)).toEqual({ ok: false, reason: "the game has started" });
  });

  it("refuses a switch to the role one already has", () => {
    expect(apply(foyerWith(2), { type: "switchRole", guest: "g1", role: "play" }, 0)).toEqual({ ok: false, reason: "already joined" });
  });

  it("can't make a full Gallery over 20 by a guest switching", () => {
    const s = crowd(foyerWith(2), 20);
    expect(apply(s, { type: "switchRole", guest: "g1", role: "watch" }, 0)).toEqual({ ok: false, reason: "this game is full" });
  });
});

describe("what an onlooker may do", () => {
  const PLAY: Action["type"][] = ["start", "removeGuest", "setSeriesLength", "setAllowedMatches", "submitSecret", "submitGuess", "setGarland", "sealGarland", "choose", "show", "chooseFirst", "placeThreads", "callKnot", "setPaths", "giveUp", "submitRoutine", "move", "endGame", "cancelGame", "skipIntro", "ready", "rematch", "pickOneMore", "acceptOneMore", "leave", "rejoinLink"];

  it("rejects every play action, in every phase, with a reason", () => {
    const foyer = watch(foyerWith(2), "o");
    const playing = watch(must(foyerWith(2), { type: "start", guest: "g0" }), "o");
    const ended = must(playing, { type: "endGame", guest: "g0" });
    for (const state of [foyer, playing, ended])
      for (const type of PLAY) {
        const r = apply(state, { type, guest: "o", target: "g1", order: [], tiles: [], match: "x", matches: [], length: "single", first: "me", threads: [], paths: {}, piece: "p", row: 0, column: 0 } as unknown as Action, 0);
        expect(r, `${type} in ${state.phase}`).toEqual({ ok: false, reason: "onlookers can't act on play" });
      }
  });

  it("lets an onlooker set their own in-person switch", () => {
    const s = must(watch(foyerWith(2), "o"), { type: "setInPerson", guest: "o", inPerson: false });
    expect(s.onlookers[0]!.inPerson).toBe(false);
  });

  it("keeps an onlooker's seat and the guests' state untouched by their rejected actions", () => {
    const s = watch(foyerWith(2), "o");
    expect(apply(s, { type: "start", guest: "o" }, 0).ok).toBe(false);
    expect(s.guests).toHaveLength(2);
  });
});

describe("an onlooker's view", () => {
  it("is the Foyer, as seen by someone who can't act", () => {
    const v = viewFor(watch(foyerWith(2), "o"), "o")!;
    expect(v).toMatchObject({ phase: "foyer", you: "o", canStart: false, canRemove: false, canChoose: false });
    expect(v.guests.map((g) => g.id)).toEqual(["g0", "g1"]);
  });

  it("is never a guest's seat: ids don't cross", () => {
    expect(viewFor(foyerWith(2), "o")).toBeNull();
  });
});

describe("a game saved before onlookers", () => {
  it("still has a Gallery, empty", async () => {
    const { normalizeState } = await import("../../src/engine/game");
    const { onlookers: _, ...old } = newGame(1);
    expect(normalizeState(old as GameState).onlookers).toEqual([]);
  });
});
