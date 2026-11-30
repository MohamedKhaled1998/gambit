import { describe, expect, it } from "vitest";
import { apply, newGame, viewFor } from "../../src/engine/game";
import type { Action, GameState } from "../../src/shared/types";
import { foyerWith, must } from "./sim";


describe("the in-person switch", () => {
  it("starts off for every guest", () => {
    expect(viewFor(foyerWith(2), "g1")!.inPerson).toBe(false);
  });

  it("is set in the Foyer and shown only to the guest who set it", () => {
    let s = foyerWith(2);
    s = must(s, { type: "setInPerson", guest: "g1", inPerson: true });
    expect(viewFor(s, "g1")!.inPerson).toBe(true);
    expect(viewFor(s, "g0")!.inPerson).toBe(false);
    expect(JSON.stringify(viewFor(s, "g0"))).not.toContain("inPerson\":true");
  });

  it("can be changed back and forth in the Foyer, and is kept when the game starts", () => {
    let s = foyerWith(2);
    s = must(s, { type: "setInPerson", guest: "g1", inPerson: true });
    s = must(s, { type: "setInPerson", guest: "g1", inPerson: false });
    s = must(s, { type: "setInPerson", guest: "g1", inPerson: true });
    s = must(s, { type: "start", guest: "g0" }, 10);
    expect(viewFor(s, "g1")!.inPerson).toBe(true);
  });

  it("is rejected for a guest who isn't seated", () => {
    const r = apply(foyerWith(2), { type: "setInPerson", guest: "nobody", inPerson: true }, 0);
    expect(r).toEqual({ ok: false, reason: "no such guest" });
  });
});
