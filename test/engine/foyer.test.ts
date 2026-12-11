import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CODE_LENGTH, CODE_LETTERS, makeInvitationCode, normaliseInvitationCode } from "../../src/engine/codes";
import { apply, doorsOpen, isDeleted, newGame, nextDeadline, viewFor } from "../../src/engine/game";
import type { Action, GameState } from "../../src/shared/types";
import { expectNoLeak } from "./leak-harness";
import { endedGame, foyerWith, must } from "./sim";


describe("Invitation codes", () => {
  it("are five letters without look-alikes", () => {
    for (const bad of "ILOB01S58Z2") expect(CODE_LETTERS).not.toContain(bad);
    fc.assert(
      fc.property(fc.integer(), (n) => {
        let x = n;
        const code = makeInvitationCode(() => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32));
        expect(code).toHaveLength(CODE_LENGTH);
        expect(normaliseInvitationCode(code)).toBe(code);
      }),
    );
  });
  it("are read case-insensitively and rejected when malformed", () => {
    expect(normaliseInvitationCode(" acdef ")).toBe("ACDEF");
    expect(normaliseInvitationCode("ACDE")).toBeNull();
    expect(normaliseInvitationCode("ACDEO")).toBeNull();
  });
});

describe("the Foyer", () => {
  it("makes the first guest to arrive the Host", () => {
    const s = foyerWith(2);
    expect(s.host).toBe("g0");
    expect(viewFor(s, "g1")?.host).toBe("g0");
  });

  it("shows both guests, as masks and names, in every guest's view", () => {
    const s = foyerWith(2);
    for (const g of ["g0", "g1"]) {
      const v = viewFor(s, g)!;
      expect(v.guests.map((x) => x.name)).toEqual(["Guest 0", "Guest 1"]);
      expect(v.guests.every((x) => x.mask.colour && x.mask.shape)).toBe(true);
      expect(v.you).toBe(g);
    }
  });

  it("gives each guest a different mask", () => {
    const masks = foyerWith(2).guests.map((g) => `${g.mask.colour}/${g.mask.shape}`);
    expect(new Set(masks).size).toBe(2);
  });

  it("gives the same masks to the same seed", () => {
    expect(foyerWith(2).guests.map((g) => g.mask)).toEqual(foyerWith(2).guests.map((g) => g.mask));
  });

  it("needs a name of 1-20 characters", () => {
    const s = newGame(1);
    expect(apply(s, { type: "join", guest: "a", name: "   " }, 0)).toEqual({ ok: false, reason: "name needed" });
    expect(apply(s, { type: "join", guest: "a", name: "x".repeat(21) }, 0)).toEqual({ ok: false, reason: "name too long" });
    expect(must(s, { type: "join", guest: "a", name: "  Ana " }).guests[0]?.name).toBe("Ana");
  });

  it("takes exactly two guests: a third is told no seat is free", () => {
    expect(apply(foyerWith(2), { type: "join", guest: "x", name: "X" }, 0)).toEqual({ ok: false, reason: "no seat is free" });
    expect(viewFor(foyerWith(2), "x")).toBeNull();
  });

  it("lets only the Host remove a guest, and frees the seat", () => {
    const s = foyerWith(2);
    expect(apply(s, { type: "removeGuest", guest: "g1", target: "g0" }, 0)).toEqual({ ok: false, reason: "only the Host can do that" });
    const after = must(s, { type: "removeGuest", guest: "g0", target: "g1" });
    expect(viewFor(after, "g0")!.guests.map((g) => g.id)).toEqual(["g0"]);
    expect(viewFor(after, "g1")).toBeNull();
    expect(must(after, { type: "join", guest: "g2", name: "Late" }).guests).toHaveLength(2);
  });

  it("won't remove the Host or a stranger", () => {
    const s = foyerWith(2);
    expect(apply(s, { type: "removeGuest", guest: "g0", target: "g0" }, 0)).toEqual({ ok: false, reason: "the Host can't be removed" });
    expect(apply(s, { type: "removeGuest", guest: "g0", target: "zz" }, 0)).toEqual({ ok: false, reason: "no such guest" });
  });

  it("starts only with exactly two guests and only from the Host", () => {
    expect(apply(foyerWith(1), { type: "start", guest: "g0" }, 0)).toEqual({ ok: false, reason: "need exactly 2 guests to start" });
    expect(apply(foyerWith(2), { type: "start", guest: "g1" }, 0)).toEqual({ ok: false, reason: "only the Host can do that" });
    expect(must(foyerWith(2), { type: "start", guest: "g0" }).phase).toBe("match");
  });

  it("enables the start button only for the Host, and only with exactly two guests", () => {
    expect(viewFor(foyerWith(1), "g0")).toMatchObject({ phase: "foyer", canStart: false });
    expect(viewFor(foyerWith(2), "g0")).toMatchObject({ phase: "foyer", canStart: true });
    expect(viewFor(foyerWith(2), "g1")).toMatchObject({ canStart: false });
  });

  it("tells only the Host that guests can be removed", () => {
    expect(viewFor(foyerWith(2), "g0")).toMatchObject({ canRemove: true });
    expect(viewFor(foyerWith(2), "g1")).toMatchObject({ canRemove: false });
  });

  it("keeps the doors open until the game starts", () => {
    expect(doorsOpen(foyerWith(2))).toBe(true);
    expect(doorsOpen(must(foyerWith(2), { type: "start", guest: "g0" }))).toBe(false);
  });

  it("closes the doors and fixes the seats when the game starts", () => {
    const started = must(foyerWith(2), { type: "start", guest: "g0" });
    expect(apply(started, { type: "join", guest: "late", name: "Late" }, 0)).toEqual({ ok: false, reason: "doors are closed" });
    expect(viewFor(started, "g1")).toMatchObject({ phase: "match", you: "g1" });
    expect(viewFor(started, "g1")!.guests).toHaveLength(2);
  });

  it("won't seat the same guest twice", () => {
    expect(apply(foyerWith(2), { type: "join", guest: "g0", name: "Again" }, 0)).toEqual({ ok: false, reason: "already joined" });
  });

  it("has no deadline in the Foyer, and a tick changes nothing", () => {
    const s = foyerWith(2);
    expect(nextDeadline(s)).toBeNull();
    expect(must(s, { type: "tick" }, 5)).toEqual(s);
  });

  it("does not mutate the state it is given", () => {
    const s = foyerWith(2);
    const copy = structuredClone(s);
    apply(s, { type: "start", guest: "g0" }, 0);
    apply(s, { type: "join", guest: "n", name: "N" }, 0);
    expect(s).toEqual(copy);
  });
});

describe("leaks", () => {
  it("never show guest A anything that changes only with guest B's private data", () => {
    expectNoLeak();
  }, 60_000);
  it("the harness notices when public data changes", () => {
    expect(() => expectNoLeak({ extra: [{ name: "name", set: (g, v) => ({ ...g, name: String(v) || "x" }) }] })).toThrow();
  }, 60_000);
});

describe("ending the game early", () => {
  it("is refused in the Foyer, where there is nothing to end, and on the end screen", () => {
    expect(apply(foyerWith(2), { type: "endGame", guest: "g0" }, 0)).toEqual({ ok: false, reason: "the game hasn't started" });
    const ended = endedGame();
    expect(apply(ended, { type: "endGame", guest: "g0" }, 0)).toEqual({ ok: false, reason: "the game has ended" });
  });

  it("deletes the game 30 days after the end, by a tick", () => {
    const ended = endedGame(42, 100);
    const due = nextDeadline(ended)!;
    expect(due).toBe(100 + 30 * 24 * 60 * 60_000);
    expect(isDeleted(must(ended, { type: "tick" }, due - 1))).toBe(false);
    expect(isDeleted(must(ended, { type: "tick" }, due))).toBe(true);
  });
});

describe("cancelling or leaving the Foyer", () => {
  it("lets the Host cancel the Foyer, ending it for guests and onlookers and scheduling deletion", () => {
    const withOnlooker = must(foyerWith(2), { type: "join", guest: "o0", name: "Onlooker", role: "watch" }, 10);
    const cancelled = must(withOnlooker, { type: "cancelGame", guest: "g0" }, 500);
    expect(cancelled.phase).toBe("ended");
    expect(nextDeadline(cancelled)).toBe(500 + 30 * 24 * 60 * 60_000);
    for (const id of ["g0", "g1", "o0"]) {
      expect(viewFor(cancelled, id)).toMatchObject({ phase: "ended", cancelled: true, series: null, match: null, oneMore: null });
    }
    const due = nextDeadline(cancelled)!;
    expect(isDeleted(must(cancelled, { type: "tick" }, due))).toBe(true);
  });

  it("refuses cancelGame from a non-Host, an onlooker, after start, or after cancellation", () => {
    const withOnlooker = must(foyerWith(2), { type: "join", guest: "o0", name: "Onlooker", role: "watch" }, 10);
    expect(apply(withOnlooker, { type: "cancelGame", guest: "g1" }, 20)).toEqual({ ok: false, reason: "only the Host can do that" });
    expect(apply(withOnlooker, { type: "cancelGame", guest: "o0" }, 20)).toEqual({ ok: false, reason: "onlookers can't act on play" });
    const started = must(foyerWith(2), { type: "start", guest: "g0" }, 20);
    expect(apply(started, { type: "cancelGame", guest: "g0" }, 30)).toEqual({ ok: false, reason: "the game has started" });
    const cancelled = must(foyerWith(2), { type: "cancelGame", guest: "g0" }, 20);
    expect(apply(cancelled, { type: "cancelGame", guest: "g0" }, 30)).toEqual({ ok: false, reason: "the game has ended" });
    expect(apply(cancelled, { type: "join", guest: "g2", name: "Late" }, 30)).toEqual({ ok: false, reason: "the game has ended" });
    expect(apply(cancelled, { type: "join", guest: "o1", name: "Late", role: "watch" }, 30)).toEqual({ ok: false, reason: "the game has ended" });
    expect(apply(cancelled, { type: "rematch", guest: "g0" }, 30)).toEqual({ ok: false, reason: "the game has ended" });
    expect(apply(cancelled, { type: "pickOneMore", guest: "g0", match: "the-cipher" }, 30)).toEqual({ ok: false, reason: "the game has ended" });
    expect(apply(cancelled, { type: "rejoinLink", guest: "g0", target: "g1" }, 30)).toEqual({ ok: false, reason: "the game has ended" });
  });

  it("lets a non-Host guest leave the Foyer, freeing their seat, while the Host must cancel instead", () => {
    const withOnlooker = must(foyerWith(2), { type: "join", guest: "o0", name: "Onlooker", role: "watch" }, 10);
    expect(apply(withOnlooker, { type: "leave", guest: "g0" }, 20)).toEqual({ ok: false, reason: "the Host cancels the game in the Foyer" });
    expect(apply(withOnlooker, { type: "leave", guest: "o0" }, 20)).toEqual({ ok: false, reason: "onlookers can't act on play" });

    const left = must(withOnlooker, { type: "leave", guest: "g1" }, 20);
    expect(left.phase).toBe("foyer");
    expect(left.guests.map((g) => g.id)).toEqual(["g0"]);
    expect(viewFor(left, "g1")).toBeNull();
    // Seat is free again for an onlooker or a new guest.
    const taken = must(left, { type: "switchRole", guest: "o0", role: "play" }, 30);
    expect(taken.guests.map((g) => g.id)).toEqual(["g0", "o0"]);
  });
});

describe("the end screen", () => {
  it("still lets the Host show a re-join link, and nothing else", () => {
    const ended = endedGame();
    expect(apply(ended, { type: "rejoinLink", guest: "g0", target: "g1" }, 0)).toEqual({ ok: true, state: ended });
    expect(apply(ended, { type: "rejoinLink", guest: "g1", target: "g0" }, 0)).toEqual({ ok: false, reason: "only the Host can do that" });
    expect(apply(ended, { type: "setInPerson", guest: "g1", inPerson: true }, 0)).toEqual({ ok: false, reason: "the game has ended" });
  });
});
