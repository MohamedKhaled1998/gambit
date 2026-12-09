import { describe, expect, it } from "vitest";
import { MASKED_HAND_SETTINGS as S } from "../../src/engine/masked-hand/deal";
import {
  accusationDeadline, accusationPresence, accusationReady, accuse, isAccusable, openAccusations, tickAccusations, type AccusationPhase,
} from "../../src/engine/masked-hand/accusation";

const table = [3, 4, 5, 9]; // ana: 3 4 5 6 7 is a 7 straight; ben: a pair of 10s
const deal = { ana: [6, 7], ben: [10, 10] };
const open = (here: (g: string) => boolean = () => true, now = 0) =>
  openAccusations(S, ["ana", "ben"], deal, table, 10, ["ben", "ana"], here, now);
const accuseOk = (p: AccusationPhase, g: string, a: Parameters<typeof accuse>[2]) => {
  const r = accuse(p, g, a);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};

describe("the Masked Hand's Accusation", () => {
  it("offers only hands that can exist", () => {
    expect(isAccusable({ rank: "straight", number: 3 })).toBe(false);
    expect(isAccusable({ rank: "straight", number: 5 })).toBe(true);
    expect(isAccusable({ rank: "pair", number: 11 })).toBe(false);
    expect(isAccusable({ rank: "two-pair", number: 1 })).toBe(false);
    expect(isAccusable({ rank: "four-of-a-kind", number: 1 })).toBe(true);
  });

  it("rejects an Accusation of a hand that can't exist", () => {
    expect(accuse(open(), "ana", { rank: "straight", number: 3 })).toEqual({ ok: false, reason: "no such hand" });
  });

  it("is sealed: nothing is shown until both have acted, and the ready count rises", () => {
    let p = open();
    expect(accusationReady(p)).toEqual({ ready: 0, of: 2 });
    p = accuseOk(p, "ana", { rank: "pair", number: 3 });
    expect(p.status).toBe("accusing");
    expect(p.showdown).toBeNull();
    expect(accusationReady(p)).toEqual({ ready: 1, of: 2 });
  });

  it("reveals both Accusations together, then holds the showdown for 5 s", () => {
    let p = accuseOk(open(), "ana", null);
    p = accuseOk(p, "ben", { rank: "pair", number: 10 }, );
    expect(p.status).toBe("showdown");
    expect(accusationDeadline(p)).toBe(5000);
    expect(tickAccusations(p, 5000).status).toBe("done");
  });

  it("makes a missed Accusation none at 20 s", () => {
    let p = accuseOk(open(), "ana", { rank: "straight", number: 7 });
    expect(accusationDeadline(p)).toBe(20_000);
    p = tickAccusations(p, 20_000);
    expect(p.status).toBe("showdown");
    expect(p.showdown!.accusations).toEqual({ ana: { rank: "straight", number: 7 }, ben: null });
    expect(accusationDeadline(p)).toBe(25_000);
  });

  it("gives an absent guest no Accusation without waiting for them", () => {
    let p = open((g) => g === "ana");
    p = accuseOk(p, "ana", null);
    expect(p.status).toBe("showdown");
    expect(p.showdown!.accusations.ben).toBeNull();
  });

  it("drops the phase's wait when the last present guest to act drops", () => {
    let p = accuseOk(open(), "ana", null);
    p = accusationPresence(p, "ben", false);
    expect(p.status).toBe("showdown");
  });

  it("sinks an accused hand, the accuser's own included, below an unaccused one", () => {
    // ben's pair of 10s is the better hand? ana: 3 4 5 6 7 straight beats pair, so ana wins unaccused.
    let p = accuseOk(open(), "ana", null);
    p = accuseOk(p, "ben", null);
    expect(p.showdown!.winners).toEqual(["ana"]);
    expect(p.showdown!.payouts).toEqual({ ana: 10, ben: 0 });
    // ana accuses her own straight: it falls to last, ben takes the pot.
    let q = accuseOk(open(), "ana", { rank: "straight", number: 7 });
    q = accuseOk(q, "ben", null);
    expect(q.showdown!.accused).toEqual({ ana: true, ben: false });
    expect(q.showdown!.winners).toEqual(["ben"]);
    // ben accuses ana's straight.
    let r = accuseOk(open(), "ben", { rank: "straight", number: 7 });
    r = accuseOk(r, "ana", null);
    expect(r.showdown!.winners).toEqual(["ben"]);
  });

  it("treats a missed Accusation as free", () => {
    let p = accuseOk(open(), "ana", { rank: "four-of-a-kind", number: 2 });
    p = accuseOk(p, "ben", { rank: "pair", number: 1 });
    expect(p.showdown!.accused).toEqual({ ana: false, ben: false });
    expect(p.showdown!.winners).toEqual(["ana"]);
  });

  it("splits the pot when both hands are accused, the odd chip to the second actor", () => {
    let p = openAccusations(S, ["ana", "ben"], deal, table, 11, ["ben", "ana"], () => true, 0);
    p = accuseOk(p, "ana", { rank: "straight", number: 7 });
    p = accuseOk(p, "ben", { rank: "pair", number: 10 });
    expect(p.showdown!.winners).toEqual(["ana", "ben"]);
    expect(p.showdown!.payouts).toEqual({ ana: 5, ben: 6 });
  });

  it("falls back to the hand ranking among unaccused hands, splitting a level one", () => {
    const level = openAccusations(S, ["ana", "ben"], { ana: [1, 2], ben: [2, 1] }, [6, 7, 8, 9], 7, ["ana", "ben"], () => true, 0);
    const p = accuseOk(accuseOk(level, "ana", null), "ben", null);
    expect(p.showdown!.payouts).toEqual({ ana: 4, ben: 3 });
  });
});
