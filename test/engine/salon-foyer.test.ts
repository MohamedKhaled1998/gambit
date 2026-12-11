import { describe, expect, it, vi } from "vitest";
import { TEST_SALON_ANY, TEST_SALON_MID, type TestSalonState } from "./salon-test-match";

// The test Salon matches are added to the library for this file alone; the real Salon match is left out, so these tests control which fit.
vi.mock("../../src/content/library", async (original) => {
  const real = await original<typeof import("../../src/content/library")>();
  return { ...real, LIBRARY: [...real.LIBRARY.filter((m) => m.kind !== "salon"), TEST_SALON_ANY, TEST_SALON_MID] };
});

import { apply, newGame, viewFor } from "../../src/engine/game";
import { maskKey } from "../../src/engine/masks";
import type { Action, GameState } from "../../src/shared/types";
import { must } from "./sim";

const salonFoyer = (n: number, seed = 5): GameState => {
  let s = newGame(seed, "salon");
  for (let i = 0; i < n; i++) s = must(s, { type: "join", guest: `g${i}`, name: `Guest ${i}` }, i);
  return s;
};
const foyerView = (s: GameState, guest = "g0") => viewFor(s, guest) as Extract<NonNullable<ReturnType<typeof viewFor>>, { phase: "foyer" }>;
const reason = (s: GameState, a: Action) => {
  const r = apply(s, a, 0);
  return r.ok ? null : r.reason;
};
const matchGuests = (s: GameState) => (s.match!.state as TestSalonState).guests;

/** Gets a started Salon through its explainer video and think time so the match type has started. */
function intoMatch(s: GameState): GameState {
  const ids = s.guests.map((g) => g.id);
  let t = s;
  while (t.match?.intro) {
    if (t.match.intro.step === "video") t = must(t, { type: "skipIntro", guest: t.host! }, 100);
    else for (const guest of ids) if (t.match?.intro?.step === "think") t = must(t, { type: "ready", guest }, 100);
  }
  return t;
}

describe("creating a game", () => {
  it("is a Duel unless it names a Salon, and a Duel keeps its two seats", () => {
    expect(newGame(1).kind).toBe("duel");
    expect(newGame(1, "salon").kind).toBe("salon");
    let d = newGame(1);
    d = must(must(d, { type: "join", guest: "a", name: "A" }), { type: "join", guest: "b", name: "B" });
    expect(reason(d, { type: "join", guest: "c", name: "C" })).toBe("no seat is free");
    expect(reason(d, { type: "join", guest: "c", name: "C", role: "watch" })).toBeNull();
  });

  it("shows every guest which kind of game it is", () => {
    expect(foyerView(salonFoyer(1)).kind).toBe("salon");
    expect(foyerView(salonFoyer(1)).seats).toBe(8);
  });
});

describe("a Salon's Foyer", () => {
  it("seats eight guests and then offers only Watch", () => {
    const full = salonFoyer(8);
    expect(full.guests).toHaveLength(8);
    expect(reason(full, { type: "join", guest: "late", name: "Late" })).toBe("no seat is free");
    expect(reason(full, { type: "join", guest: "late", name: "Late", role: "watch" })).toBeNull();
    const watcher = must(full, { type: "join", guest: "w", name: "W", role: "watch" });
    expect(reason(watcher, { type: "switchRole", guest: "w", role: "play" })).toBe("no seat is free");
  });

  it("lists only matches of its own kind as allowed matches", () => {
    const view = foyerView(salonFoyer(4));
    expect(view.matches.map((m) => m.id)).toEqual(["test-salon-any", "test-salon-mid"]);
    expect(foyerView(must(newGame(1), { type: "join", guest: "g0", name: "A" })).matches.map((m) => m.id)).not.toContain("test-salon-any");
  });

  it("rejects ticking a match of the other kind", () => {
    expect(reason(salonFoyer(3), { type: "setAllowedMatches", guest: "g0", matches: ["the-cipher"] })).toBe("no such match");
  });

  it("disables start below three guests, with its reason", () => {
    const two = salonFoyer(2);
    expect(foyerView(two).canStart).toBe(false);
    expect(foyerView(two).startReason).toBe("need at least 3 guests to start");
    expect(reason(two, { type: "start", guest: "g0" })).toBe("need at least 3 guests to start");
  });

  it("enables start at three guests when an allowed match fits", () => {
    const three = salonFoyer(3);
    expect(foyerView(three).canStart).toBe(true);
    expect(foyerView(three).startReason).toBeNull();
    expect(foyerView(three, "g1").canStart).toBe(false);
  });

  it("marks an allowed match that doesn't fit the guests present, and disables start when none fits", () => {
    const three = salonFoyer(3);
    const view = foyerView(three);
    expect(view.matches.find((m) => m.id === "test-salon-mid")).toMatchObject({ allowed: true, needs: { min: 4, max: 6 } });
    expect(view.matches.find((m) => m.id === "test-salon-any")!.needs).toBeNull();
    const onlyMid = must(three, { type: "setAllowedMatches", guest: "g0", matches: ["test-salon-mid"] });
    expect(foyerView(onlyMid).canStart).toBe(false);
    expect(foyerView(onlyMid).startReason).toBe("no allowed match fits these guests");
    expect(reason(onlyMid, { type: "start", guest: "g0" })).toBe("no allowed match fits these guests");
    expect(foyerView(must(onlyMid, { type: "join", guest: "g3", name: "D" })).canStart).toBe(true);
  });

  it("keeps the Host's ticks when a match doesn't fit", () => {
    const four = must(salonFoyer(4), { type: "setAllowedMatches", guest: "g0", matches: ["test-salon-mid"] });
    const three = must(four, { type: "removeGuest", guest: "g0", target: "g3" });
    expect(three.allowed).toEqual(["test-salon-mid"]);
    expect(foyerView(three).matches.find((m) => m.id === "test-salon-mid")!.allowed).toBe(true);
  });

  it("lets a non-Host guest leave the Salon Foyer, updating start eligibility, and lets the Host cancel it", () => {
    const three = salonFoyer(3);
    expect(reason(three, { type: "leave", guest: "g0" })).toBe("the Host cancels the game in the Foyer");
    const two = must(three, { type: "leave", guest: "g2" }, 10);
    expect(two.phase).toBe("foyer");
    expect(two.guests.map((g) => g.id)).toEqual(["g0", "g1"]);
    expect(foyerView(two).canStart).toBe(false);
    expect(foyerView(two).startReason).toBe("need at least 3 guests to start");
    const cancelled = must(two, { type: "cancelGame", guest: "g0" }, 20);
    expect(cancelled.phase).toBe("ended");
    expect(viewFor(cancelled, "g1")).toMatchObject({ phase: "ended", cancelled: true });
  });
});

describe("starting a Salon", () => {
  it("closes the doors to guests but not to onlookers", () => {
    const started = must(salonFoyer(4), { type: "start", guest: "g0" }, 100);
    expect(reason(started, { type: "join", guest: "late", name: "Late" })).toBe("doors are closed");
    expect(reason(started, { type: "join", guest: "late", name: "Late", role: "watch" })).toBeNull();
  });

  it("never draws a match that doesn't fit the guests", () => {
    for (let seed = 0; seed < 30; seed++) {
      const s = must(salonFoyer(3, seed), { type: "start", guest: "g0" }, 100);
      expect(s.match!.def.id).toBe("test-salon-any");
    }
  });

  it("draws the seat order from the seed, fixed for the Soirée", () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const a = must(salonFoyer(6, seed), { type: "start", guest: "g0" }, 100);
      const b = must(salonFoyer(6, seed), { type: "start", guest: "g0" }, 999);
      const order = a.guests.map((g) => g.id);
      expect([...order].sort()).toEqual(["g0", "g1", "g2", "g3", "g4", "g5"]);
      expect(b.guests.map((g) => g.id)).toEqual(order);
      orders.add(order.join());
    }
    expect(orders.size).toBeGreaterThan(5);
  });

  it("brings the guests to the match in seat order, with everyone's Ready counted", () => {
    const started = must(salonFoyer(5), { type: "start", guest: "g0" }, 100);
    const order = started.guests.map((g) => g.id);
    expect(started.host).toBe("g0");
    const playing = intoMatch(started);
    expect(playing.match!.intro).toBeNull();
    expect(matchGuests(playing)).toEqual(order);
    expect(playing.guests.map((g) => g.id)).toEqual(order);
    // Every screen lists the guests in seat order.
    expect(viewFor(playing, "g0")!.guests.map((g) => g.id)).toEqual(order);
    // Ready doesn't end think time until all five have tapped; non-Host skip doesn't end video intro early.
    const mid = must(must(started, { type: "skipIntro", guest: "g1" }, 100), { type: "skipIntro", guest: "g2" }, 100);
    expect(mid.match!.intro!.step).toBe("video");
  });
});

describe("the masks", () => {
  it("are 28 or more, so eight guests and 20 onlookers all wear different ones", () => {
    let s = salonFoyer(8);
    for (let i = 0; i < 20; i++) s = must(s, { type: "join", guest: `w${i}`, name: `W${i}`, role: "watch" });
    const masks = [...s.guests, ...s.onlookers].map((g) => g.mask);
    expect(masks).toHaveLength(28);
    expect(new Set(masks.map((m) => `${m.colour}/${m.shape}`)).size).toBe(28);
    expect(new Set(masks.map(maskKey)).size).toBe(28);
  });
});
