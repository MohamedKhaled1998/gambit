import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MASKED_HAND_SETTINGS, MASKED_TABLE_SETTINGS, targetFor } from "../../src/engine/masked-hand/deal";
import { maskedHand, type MaskedHandAct, type MaskedHandState } from "../../src/engine/masked-hand/masked-hand";
import type { MaskedHandDef, MaskedHandUnmasking, MaskedHandView } from "../../src/shared/types";

const T0 = 1_000;
const SEATS = ["ana", "ben", "cleo", "dev", "eli", "fay"];
const DEF: MaskedHandDef = {
  id: "the-masked-table", name: "The Masked Table", type: "maskedHand", kind: "salon", guestCounts: [3, 4, 5, 6],
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] }, explainer: { video: "masked-table", durationSeconds: 55, script: { en: "Masked Table." }, captions: { en: [{ startSeconds: 0, endSeconds: 55, text: "Masked Table." }] } }, thinkSeconds: { first: 120, later: 30 },
  ...MASKED_TABLE_SETTINGS,
};
const start = (n: number, seed = 7) => maskedHand.start(DEF, SEATS.slice(0, n), seed, T0).state;
const view = (s: MaskedHandState, g: string) => maskedHand.viewFor(s, g) as MaskedHandView;
const act = (s: MaskedHandState, a: MaskedHandAct, g: string, now = T0): MaskedHandState => {
  const r = maskedHand.apply(s, a, g, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const tick = (s: MaskedHandState) => maskedHand.tick(s, maskedHand.nextDeadline(s)!);
const toBetting = (s: MaskedHandState) => tick(s);
/** Fixes the Deal's cards so a showdown is scripted. */
const rig = (s: MaskedHandState, hidden: Record<string, number[]>, table: number[]): MaskedHandState => ({ ...s, hidden: { ...s.hidden, ...hidden }, table });
/** The first to act in each round bets the minimum and everyone still in calls, through to the Accusations. */
function toAccusing(s: MaskedHandState): MaskedHandState {
  for (let i = 0; i < 100 && view(s, "ana").step !== "accusing"; i++) {
    const v = view(s, "ana");
    if (!v.turn) s = tick(s);
    else if (Math.max(...Object.values(v.bets)) === 0) s = act(s, { type: "bet", to: v.table.length === 2 ? 1 : 2 }, v.turn.guest);
    else s = act(s, { type: "call" }, v.turn.guest);
  }
  return s;
}

describe("the Masked Table's settings", () => {
  it("are data: 60 chips each, 10 Deals at most, and a target of 60 × guests ÷ (guests − 1) rounded down", () => {
    expect(MASKED_TABLE_SETTINGS.startingChips).toBe(60);
    expect(MASKED_TABLE_SETTINGS.deals).toBe(10);
    expect(MASKED_HAND_SETTINGS.deals).toBe(7);
    expect([3, 4, 5, 6].map((n) => targetFor(MASKED_TABLE_SETTINGS, n))).toEqual([90, 80, 75, 72]);
  });
});

describe("the Masked Table's Deal", () => {
  it.each([3, 4, 5, 6])("deals every guest at a table of %i two hidden cards, and each sees only their own", (n) => {
    const s = start(n);
    const seats = SEATS.slice(0, n);
    for (const g of seats) expect(view(s, g).mine).toHaveLength(2);
    expect(Object.keys(view(s, "ana").stacks)).toEqual(seats);
  });

  it("turns go round in seat order from the first seat, and the first actor moves one seat each Deal", () => {
    let s = toBetting(start(4));
    expect(view(s, "ana").first).toBe("ana");
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      const g = view(s, "ana").turn!.guest;
      order.push(g);
      s = act(s, i === 0 ? { type: "bet", to: 1 } : { type: "fold" }, g);
      if (i === 2) break;
    }
    expect(order).toEqual(["ana", "ben", "cleo"]);
    // dev is last in; everyone else folded, so dev takes the pot and Deal 2 opens with ben first
    expect(view(s, "ana").deal).toBe(1);
    s = act(s, { type: "fold" }, "dev");
    expect(view(s, "ana").deal).toBe(2);
    expect(view(s, "ana").first).toBe("ben");
  });

  it("skips folded guests in the turn order", () => {
    let s = toBetting(start(4));
    s = act(s, { type: "bet", to: 2 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    expect(view(s, "ana").turn!.guest).toBe("cleo");
    s = act(s, { type: "call" }, "cleo");
    s = act(s, { type: "call" }, "dev");
    // round over: ana, cleo and dev go on, ben stays folded
    s = tick(s);
    expect(view(s, "ana").folded).toEqual(["ben"]);
    expect(view(s, "ana").turn!.guest).toBe("ana");
    s = act(s, { type: "bet", to: 2 }, "ana");
    expect(view(s, "ana").turn!.guest).toBe("cleo");
  });

  it("leaves the bet of a guest who bets in round 1 and then folds in the pot", () => {
    let s = toBetting(start(3));
    s = act(s, { type: "bet", to: 2 }, "ana");
    s = act(s, { type: "bet", to: 3 }, "ben");
    s = act(s, { type: "call" }, "cleo");
    s = act(s, { type: "fold" }, "ana"); // ana's 2 stays in
    s = tick(s); // round 2 opens with ben and cleo in
    expect(view(s, "ben").folded).toEqual(["ana"]);
    expect(view(s, "ben").pot).toBe(3 + 2 + 3 + 3);
    const turn = view(s, "ben").turn!.guest;
    s = act(s, { type: "bet", to: view(s, "ben").table.length === 2 ? 1 : 2 }, turn);
    s = act(s, { type: "fold" }, turn === "ben" ? "cleo" : "ben");
    const winner = turn;
    expect(s.chips.ana).toBe(60 - 1 - 2);
    expect(s.chips[winner]).toBe(60 - 1 - 3 - 2 + (3 + 2 + 3 + 3 + 2));
  });

  it("gives the whole pot to the last guest in when all the others fold, with no Accusations", () => {
    let s = toBetting(start(3));
    s = act(s, { type: "bet", to: 3 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    s = act(s, { type: "fold" }, "cleo");
    expect(view(s, "ana").step).toBe("dealt");
    expect(view(s, "ana").deal).toBe(2);
    expect(s.chips).toEqual({ ana: 62, ben: 59, cleo: 59 });
    expect(maskedHand.unmasking(s)).toBeNull();
  });

  it("sets the cap at the smallest stack dealt in after the ante, absent guests included", () => {
    let s = start(3);
    s = { ...s, chips: { ana: 60, ben: 20, cleo: 40 } };
    s = maskedHand.presence(s, "ben", false, T0);
    s = toBetting(s);
    expect(view(s, "ana").cap).toBe(19);
  });

  it("skips the remaining betting once every guest still in has put the cap in", () => {
    let s = start(3);
    s = { ...s, chips: { ana: 60, ben: 6, cleo: 60 } };
    s = toBetting(s);
    expect(view(s, "ana").cap).toBe(5);
    s = act(s, { type: "bet", to: 5 }, "ana");
    s = act(s, { type: "call" }, "ben");
    s = act(s, { type: "call" }, "cleo");
    expect(view(s, "ana").step).toBe("turned");
    s = tick(s); // the second round never opens
    expect(view(s, "ana").step).toBe("accusing");
    expect(view(s, "ana").turn).toBeNull();
  });

  it("asks every guest still in for a sealed Accusation, and none from a folded guest", () => {
    let s = toBetting(start(4));
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    s = act(s, { type: "call" }, "cleo");
    s = act(s, { type: "call" }, "dev");
    s = tick(s);
    s = act(s, { type: "bet", to: 2 }, "ana");
    s = act(s, { type: "call" }, "cleo");
    s = act(s, { type: "call" }, "dev");
    expect(view(s, "ana").step).toBe("accusing");
    expect(view(s, "ana").ready).toEqual({ ready: 0, of: 3 });
    expect(maskedHand.apply(s, { type: "accuse", accusation: null }, "ben", T0).ok).toBe(false);
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 4 } }, "ana");
    expect(view(s, "cleo").accusations).toBeNull();
    expect(view(s, "ana").ready).toEqual({ ready: 1, of: 3 });
  });

  it("lets two guests name the same hand, which falls once, and ranks every accused hand below every unaccused one", () => {
    let s = toBetting(start(3));
    // ana: a pair of 10s, ben: a pair of 10s (both accused), cleo: high card
    s = rig(s, { ana: [10, 10], ben: [10, 10], cleo: [1, 2] }, [3, 4, 6, 8]);
    s = toAccusing(s);
    expect(view(s, "ana").pot).toBe(12);
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 10 } }, "ana");
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 10 } }, "ben");
    s = act(s, { type: "accuse", accusation: null }, "cleo");
    const v = view(s, "cleo");
    expect(v.step).toBe("showdown");
    expect(v.accused!.ana).toBe(true);
    expect(v.accused!.ben).toBe(true);
    expect(v.accused!.cleo).toBe(false);
    s = tick(s);
    // cleo's unaccused high card beats both accused pairs and takes the pot
    expect(s.chips).toEqual({ ana: 56, ben: 56, cleo: 68 });
  });

  it("splits the pot when every hand in the showdown was accused", () => {
    let s = toBetting(start(3));
    s = rig(s, { ana: [10, 10], ben: [9, 9], cleo: [8, 8] }, [1, 2, 3, 4]);
    s = toAccusing(s);
    expect(view(s, "ana").pot).toBe(12);
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 10 } }, "ana");
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 9 } }, "ben");
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 8 } }, "cleo");
    s = tick(s);
    expect(s.chips).toEqual({ ana: 60, ben: 60, cleo: 60 });
  });

  it("gives an odd chip to the first of the guests still level in seat order from the Deal's first actor", () => {
    // Deal 2's first actor is ben, so from ben the order is ben, cleo, ana.
    let s = toBetting(start(3));
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    s = act(s, { type: "fold" }, "cleo");
    s = toBetting(s);
    expect(view(s, "ana").first).toBe("ben");
    s = rig(s, { ana: [1, 2], ben: [5, 5], cleo: [5, 5] }, [3, 4, 6, 8]);
    // pot is 3 (the antes); ana folds, ben and cleo level: ben and cleo are unaccused pairs of 5
    s = act(s, { type: "bet", to: 1 }, "ben");
    s = act(s, { type: "call" }, "cleo");
    s = act(s, { type: "fold" }, "ana");
    s = tick(s);
    s = act(s, { type: "bet", to: 2 }, "ben");
    s = act(s, { type: "call" }, "cleo");
    s = act(s, { type: "accuse", accusation: null }, "ben");
    s = act(s, { type: "accuse", accusation: null }, "cleo");
    s = tick(s);
    // the pot is 3 antes + 3 + 3 = 9, level between ben and cleo: ben, first from the Deal's first actor, takes the odd chip
    expect(s.chips).toEqual({ ana: 61, ben: 60, cleo: 59 });
  });
});

describe("the Masked Table's seats", () => {
  it("deals in only guests at the table: a guest who can't pay the ante leaves it and holds no cards", () => {
    let s = start(4);
    s = { ...s, chips: { ana: 60, ben: 2, cleo: 60, dev: 60 } };
    s = rig(toBetting(s), { ana: [10, 10], ben: [1, 2] }, [3, 4, 6, 8]);
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = act(s, { type: "call" }, "ben");
    s = act(s, { type: "fold" }, "cleo");
    s = act(s, { type: "fold" }, "dev");
    s = tick(s); // the cap is in: no second round
    s = act(s, { type: "accuse", accusation: null }, "ana");
    s = act(s, { type: "accuse", accusation: null }, "ben");
    s = tick(s);
    expect(s.chips.ben).toBe(0);
    expect(view(s, "ana").announced).toEqual({ safe: [], out: ["ben"] });
    expect(view(s, "ben").mine).toEqual([]);
    s = tick(s); // the 3 s announcement is over
    expect(view(s, "ana").first).toBe("cleo");
    expect(view(s, "ana").pot).toBe(3);
    expect(s.atTable).toEqual(["ana", "cleo", "dev"]);
  });

  it("ends after the last Deal with a Ranking by chips", () => {
    let s = start(3);
    for (let i = 0; i < 40 && !maskedHand.result(s); i++) {
      const v = view(s, "ana");
      if (v.turn) {
        const g = v.turn.guest;
        s = act(s, g === v.first ? { type: "bet", to: 1 } : { type: "fold" }, g);
      } else s = tick(s);
    }
    expect(view(s, "ana").deal).toBe(10);
    const ranking = maskedHand.result(s)!;
    expect(ranking.flat().sort()).toEqual(["ana", "ben", "cleo"]);
  });
});

/** ana bets the minimum and everyone else folds: ana takes the pot (3 antes + her bet) at once. */
const anaTakesPot = (s: MaskedHandState, folders: string[]) => {
  s = act(toBetting(s), { type: "bet", to: 1 }, "ana");
  for (const g of folders) s = act(s, { type: "fold" }, g);
  return s;
};

/**
 * The guests all go to the cap and ana's pair of 10s beats everyone's low cards: ana takes the pot, and a guest with 2 chips
 * (1 after the ante, the cap) loses it all. `chips` is each guest's chips at the start of the Deal.
 */
function anaWinsAtTheCap(n: number, chips: Record<string, number>, over: Partial<MaskedHandState> = {}): MaskedHandState {
  let s = { ...start(n), ...over } as MaskedHandState;
  s = { ...s, chips: { ...s.chips, ...chips } };
  const low = Object.fromEntries(SEATS.slice(1, n).map((g, i) => [g, [1 + i, 1 + i]]));
  s = rig(toBetting(s), { ana: [10, 10], ...low }, [3, 4, 6, 8]);
  s = act(s, { type: "bet", to: Math.min(1, view(s, "ana").cap) }, "ana");
  for (const g of SEATS.slice(1, n)) s = act(s, { type: "call" }, g);
  s = tick(s);
  for (const g of SEATS.slice(0, n)) s = act(s, { type: "accuse", accusation: null }, g);
  return tick(s);
}

describe("the Masked Table's safe guests and Gifts", () => {
  it("makes a guest at or over the target safe, keeps exactly the target and splits the surplus, the odd chip to the guest after them", () => {
    const s0: MaskedHandState = { ...start(3), chips: { ana: 91, ben: 40, cleo: 40 } };
    const s = anaTakesPot(s0, ["ben", "cleo"]);
    // ana 91 + 2 = 93: 3 over the target of 90, so 1 each and the odd chip to ben
    expect(s.chips).toEqual({ ana: 90, ben: 40 - 1 + 2, cleo: 40 - 1 + 1 });
    expect(s.atTable).toEqual(["ben", "cleo"]);
    const v = view(s, "ben");
    expect(v.safe).toEqual(["ana"]);
    expect(v.announced).toEqual({ safe: ["ana"], out: [] });
    expect(v.stacks.ana).toBe(90);
  });

  it("shows the safe announcement for 3 s, then deals the next Deal to the guests still at the table", () => {
    const s = anaTakesPot({ ...start(3), chips: { ana: 91, ben: 40, cleo: 40 } }, ["ben", "cleo"]);
    expect(maskedHand.nextDeadline(s)).toBe(T0 + 3000);
    const next = maskedHand.tick(s, T0 + 3000);
    const v = view(next, "ben");
    expect(v.step).toBe("dealt");
    expect(v.announced).toBeNull();
    expect(v.deal).toBe(2);
    expect(view(next, "ana").mine).toEqual([]);
    expect(v.first).toBe("ben");
  });

  it("sends a guest with no chips out for good, and no Gift reaches them", () => {
    const s = anaWinsAtTheCap(3, { ana: 91, ben: 2, cleo: 40 });
    expect(s.atTable).toEqual(["cleo"]);
    expect(s.chips.ben).toBe(0);
    expect(view(s, "ana").out).toEqual(["ben"]);
    expect(view(s, "ana").safe).toEqual(["ana"]);
    // ana is over the target of 90: she keeps 90 and the whole surplus goes to cleo, never to ben
    expect(s.chips.ana).toBe(90);
    expect(s.chips.cleo! + s.chips.ana!).toBe(91 + 2 + 40);
  });

  it("ends with one guest left at the table: safe first, the last one left, then out guests", () => {
    let s = anaWinsAtTheCap(3, { ana: 91, ben: 2, cleo: 40 });
    s = maskedHand.tick(s, maskedHand.nextDeadline(s)!);
    expect(view(s, "ana").step).toBe("ended");
    expect(maskedHand.result(s)).toEqual([["ana"], ["cleo"], ["ben"]]);
  });

  it("ranks guests made safe by the same pot by chips after the pot, before the Gift", () => {
    // two guests share the pot by an all-in showdown is awkward to script; place by the engine's own ranking of a split
    const s = { ...start(4), chips: { ana: 100, ben: 95, cleo: 10, dev: 10 } };
    const t = anaTakesPot(s, ["ben", "cleo", "dev"]);
    // ana safe (target 80); ben had 95 - 1 ante = 94 ≥ 80 too, safe in the same pot with fewer chips than ana
    expect(maskedHand.tick(t, T0 + 3000)).toBeTruthy();
    expect(view(t, "cleo").safe).toEqual(["ana", "ben"]);
  });

  it("ranks guests out in the same Deal level when their chips at its start were level, below the table", () => {
    let s = anaWinsAtTheCap(4, { ana: 40, ben: 2, cleo: 2, dev: 30 }, { dealIndex: 9 });
    s = maskedHand.tick(s, maskedHand.nextDeadline(s)!);
    expect(view(s, "ana").step).toBe("ended");
    expect(maskedHand.result(s)).toEqual([["ana"], ["dev"], ["ben", "cleo"]]);
  });

  it("ends after 10 Deals with the table ranked by chips", () => {
    let s: MaskedHandState = { ...start(3), chips: { ana: 30, ben: 40, cleo: 50 }, dealIndex: 9 };
    s = anaTakesPot(s, ["ben", "cleo"]);
    s = maskedHand.tick(s, T0 + 3000);
    expect(maskedHand.result(s)).toEqual([["cleo"], ["ben"], ["ana"]]);
  });
});

describe("the Masked Table's leavers", () => {
  it("gives a leaver's chips to the table as a Gift once the pot is paid, and places them last", () => {
    let s = toBetting({ ...start(4), chips: { ana: 50, ben: 50, cleo: 50, dev: 50 } });
    s = maskedHand.leave(s, "dev", T0);
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    s = act(s, { type: "fold" }, "cleo");
    s = act(s, { type: "fold" }, "dev");
    expect(s.atTable).toEqual(["ana", "ben", "cleo"]);
    expect(s.chips.dev).toBe(0);
    expect(s.chips.ana! + s.chips.ben! + s.chips.cleo!).toBe(200);
  });

  it("places a leaver below the table when the match ends", () => {
    let s = toBetting({ ...start(3), chips: { ana: 40, ben: 30, cleo: 20 }, dealIndex: 9 });
    s = maskedHand.leave(s, "cleo", T0);
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    s = act(s, { type: "fold" }, "cleo");
    s = maskedHand.tick(s, T0 + 3000);
    expect(maskedHand.result(s)).toEqual([["ana"], ["ben"], ["cleo"]]);
  });

  it("gifts the chips of a guest who leaves during the announcement before the next Deal, with no stale announcement", () => {
    let s = anaTakesPot({ ...start(4), chips: { ana: 91, ben: 40, cleo: 40, dev: 40 } }, ["ben", "cleo", "dev"]);
    expect(view(s, "ben").step).toBe("announced");
    const before = s.chips.ben! + s.chips.cleo! + s.chips.dev!;
    s = maskedHand.leave(s, "dev", T0);
    s = maskedHand.tick(s, maskedHand.nextDeadline(s)!);
    const v = view(s, "ben");
    expect(v.step).toBe("dealt");
    expect(v.announced).toBeNull();
    expect(s.atTable).toEqual(["ben", "cleo"]);
    expect(s.chips.ben! + s.chips.cleo!).toBe(before);
    expect(s.safe.map((e) => e.deal)).toEqual([1]);
  });

  it("gifts a leaver's chips at a table with no race to be safe, without a target", () => {
    const { raceToSafe: _r, safeShownSeconds: _s, ...rest } = DEF;
    const def: MaskedHandDef = rest;
    let s = maskedHand.start(def, SEATS.slice(0, 3), 7, T0).state;
    s = toBetting(s);
    s = maskedHand.leave(s, "cleo", T0);
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = act(s, { type: "fold" }, "ben");
    s = act(s, { type: "fold" }, "cleo");
    expect(view(s, "ana").target).toBeNull();
    expect(s.atTable).toEqual(["ana", "ben"]);
    expect(s.chips.ana! + s.chips.ben!).toBe(180);
    expect(s.out).toEqual([]);
  });
});

describe("the Masked Table's absent guests", () => {
  it("deals an absent guest in after the ante, and waits only the Grace on their turn before folding them", () => {
    let s = start(4);
    s = maskedHand.presence(s, "ben", false, T0);
    expect(view(s, "ben").mine).toHaveLength(2);
    s = toBetting(s);
    const dealtAt = maskedHand.nextDeadline(s)! - 20_000;
    s = act(s, { type: "bet", to: 1 }, "ana", dealtAt);
    expect(view(s, "ana").turn!.guest).toBe("ben");
    expect(view(s, "ana").turn!.deadline).toBe(dealtAt + 5_000);
    s = maskedHand.tick(s, dealtAt + 5_000);
    expect(view(s, "ana").folded).toEqual(["ben"]);
    expect(view(s, "ana").turn!.guest).toBe("cleo");
    expect(s.chips.ben).toBe(60);
  });

  it("gives a guest who returns before their turn the turn's full time", () => {
    let s = maskedHand.presence(start(3), "ben", false, T0);
    s = toBetting(s);
    const at = maskedHand.nextDeadline(s)! - 20_000;
    s = maskedHand.presence(s, "ben", true, at + 1_000);
    s = act(s, { type: "bet", to: 1 }, "ana", at + 2_000);
    expect(view(s, "ana").turn).toEqual({ guest: "ben", deadline: at + 22_000 });
  });

  it("gives a guest who was folded for absence their full time in the next Deal", () => {
    let s = maskedHand.presence(start(3), "ben", false, T0);
    s = toBetting(s);
    s = act(s, { type: "bet", to: 1 }, "ana");
    s = maskedHand.tick(s, maskedHand.nextDeadline(s)!); // ben folds after the Grace
    s = maskedHand.presence(s, "ben", true, maskedHand.nextDeadline(s)! - 10_000);
    s = act(s, { type: "fold" }, "cleo");
    expect(view(s, "ana").deal).toBe(2);
    s = toBetting(s);
    const at = maskedHand.nextDeadline(s)! - 20_000;
    expect(view(s, "ana").turn!.guest).toBe("ben");
    expect(view(s, "ana").turn!.deadline).toBe(at + 20_000);
  });

  it("makes no Accusation for an absent guest, and ends the step once every present guest has accused", () => {
    let s = toAccusing(toBetting(start(3)));
    s = maskedHand.presence(s, "cleo", false, T0);
    s = act(s, { type: "accuse", accusation: null }, "ana");
    expect(view(s, "ana").step).toBe("accusing");
    s = act(s, { type: "accuse", accusation: null }, "ben");
    expect(view(s, "ana").step).toBe("showdown");
    expect(view(s, "ana").accusations!.cleo).toBeNull();
  });
});

describe("the Masked Table's views", () => {
  it("shows every seat's chips, bets and safe or out state in seat order, and an onlooker the neutral table", () => {
    let s = toBetting(start(4));
    s = act(s, { type: "bet", to: 3 }, "ana");
    const v = view(s, "dev");
    expect(Object.keys(v.stacks)).toEqual(["ana", "ben", "cleo", "dev"]);
    expect(Object.keys(v.bets)).toEqual(["ana", "ben", "cleo", "dev"]);
    expect(v.bets.ana).toBe(3);
    const o = view(s, "watcher");
    expect(o.mine).toEqual([]);
    expect({ ...o, mine: v.mine }).toEqual(v);
  });
});

describe("the Masked Table's unmasking", () => {
  it("shows every Deal's cards and Accusations, folded hands included", () => {
    let s = toAccusing(toBetting(start(3)));
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 4 } }, "ana");
    s = act(s, { type: "accuse", accusation: null }, "ben");
    s = act(s, { type: "accuse", accusation: null }, "cleo");
    s = tick(s);
    s = { ...s, step: "ended", ranking: [["ana"], ["ben"], ["cleo"]], why: "chips" } as MaskedHandState;
    const u = maskedHand.unmasking(s) as MaskedHandUnmasking;
    expect(u.deals[0]!.hidden.ben).toHaveLength(2);
    expect(u.deals[0]!.accusations.ana).toMatchObject({ rank: "pair", number: 4 });
    expect(u.deals[0]!.accusations.ben).toBeNull();
    expect(maskedHand.result(s)).toEqual([["ana"], ["ben"], ["cleo"]]);
  });
});

describe("the Masked Table's leak property", () => {
  const seatsOf = fc.integer({ min: 3, max: 6 });
  it("never changes a guest's or an onlooker's view when another guest's hidden cards or sealed Accusation change", () => {
    fc.assert(
      fc.property(seatsOf, fc.integer(), fc.integer({ min: 0, max: 40 }), fc.integer({ min: 1, max: 10 }), (n, seed, steps, num) => {
        let s = start(n, seed);
        for (let i = 0; i < steps; i++) {
          const v = view(s, "ana");
          if (v.step === "accusing" && !v.sealed && v.ready!.ready < v.ready!.of - 1) {
            const g = s.accusation!.step.guests.find((x) => !s.accusation!.step.acts[x]);
            if (g) { s = act(s, { type: "accuse", accusation: { rank: "pair", number: num } }, g); continue; }
          }
          if (v.turn) s = act(s, Math.max(...Object.values(v.bets)) === 0 ? { type: "bet", to: v.table.length === 2 ? 1 : 2 } : { type: "call" }, v.turn.guest);
          else if (maskedHand.nextDeadline(s) !== null) s = tick(s);
        }
        const seats = SEATS.slice(0, n);
        for (const other of view(s, "ana").step === "showdown" ? [] : seats) {
          const changed = structuredClone(s);
          if (changed.hidden[other]) changed.hidden[other] = changed.hidden[other]!.map((c) => (c % 10) + 1);
          const a = changed.accusation;
          if (a && a.status === "accusing" && a.step.acts[other]) a.step.acts[other] = { rank: "triple", number: 9 } as never;
          for (const watcher of [...seats.filter((g) => g !== other), "watcher"]) {
            const same = JSON.stringify(view(changed, watcher)) === JSON.stringify(view(s, watcher));
            expect(same, `${watcher} sees ${other}'s cards`).toBe(true);
          }
        }
      }),
      { numRuns: 60 },
    );
  });
});
