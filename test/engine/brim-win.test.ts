import { describe, expect, it } from "vitest";
import { apply } from "../../src/engine/game";
import { brim, type BrimAct, type BrimState } from "../../src/engine/brim/brim";
import { BRIM_SETTINGS } from "../../src/engine/brim/deal";
import { MATCH_TYPES } from "../../src/engine/match-type";
import { isClientAction, type BrimDef, type BrimUnmasking, type BrimView } from "../../src/shared/types";
import { foyerWith, must } from "./sim";

const G: [string, string] = ["ana", "ben"];
const T0 = 1_000;

const DEF: BrimDef = {
  id: "the-brim", name: "The Brim", type: "brim", kind: "duel", guestCounts: [2],
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "brim", durationSeconds: 52, script: { en: "Brim." }, captions: { en: [{ startSeconds: 0, endSeconds: 52, text: "Brim." }] } },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIM_SETTINGS,
};

const view = (s: BrimState, g: string) => brim.viewFor(s, g) as BrimView;
const other = (s: BrimState, g: string) => s.guests.find((x) => x !== g)!;
const act = (s: BrimState, a: BrimAct, g: string, now: number): BrimState => {
  const r = brim.apply(s, a, g, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
/** Nobody acts: every step takes its worst result at its deadline, so the first guest to act folds each Deal. */
function playOnTheClock(s: BrimState): BrimState {
  for (let i = 0; i < 200 && brim.nextDeadline(s) !== null; i++) s = brim.tick(s, brim.nextDeadline(s)!);
  return s;
}
const unmasking = (s: BrimState) => brim.unmasking(s) as BrimUnmasking;

describe("The Brim's end", () => {
  it("runs while Deals remain and a guest can pay the ante: no result, no unmasking", () => {
    const s = brim.start(DEF, G, 3, T0).state;
    expect(brim.result(s)).toBeNull();
    expect(brim.unmasking(s)).toBeNull();
  });

  it("ends after the 7th Deal, and the guest with more chips wins", () => {
    const start = brim.start(DEF, G, 3, T0).state;
    const s = playOnTheClock(start);
    expect(view(s, "ana").step).toBe("ended");
    expect(brim.nextDeadline(s)).toBeNull();
    expect(unmasking(s).deals).toHaveLength(7);
    // The guest who didn't act first in Deal 1 folded 3 times and took the pot 4 times.
    const winner = other(s, s.start);
    expect(s.chips[winner]).toBe(61);
    expect(brim.result(s)).toEqual([[winner], [s.start]]);
    expect(unmasking(s)).toMatchObject({ winner, why: "chips" });
  });

  it("ends in a tie, [[a, b]], when the chips are level after the 7th Deal", () => {
    const start = brim.start(DEF, G, 3, T0).state;
    const s = playOnTheClock({ ...start, chips: { [start.start]: 61, [other(start, start.start)]: 59 } });
    expect(s.chips).toEqual({ ana: 60, ben: 60 });
    expect(brim.result(s)).toEqual([[...G]]);
    expect(unmasking(s)).toMatchObject({ winner: null, why: "level" });
  });

  it("ends at the start of a Deal when a guest can't pay the ante, and the other wins", () => {
    const start = brim.start(DEF, G, 3, T0).state;
    const broke = start.start;
    // The guest with one chip folds Deal 1 (their ante is gone), and can't pay for Deal 2.
    const s = playOnTheClock({ ...start, chips: { [broke]: 1, [other(start, broke)]: 119 } });
    expect(view(s, "ana").step).toBe("ended");
    expect(unmasking(s).deals).toHaveLength(1);
    expect(brim.result(s)).toEqual([[other(s, broke)], [broke]]);
    expect(unmasking(s)).toMatchObject({ winner: other(s, broke), why: "ante" });
  });

  it("is over for good: an ended match takes no more acts and has no clock", () => {
    const s = playOnTheClock(brim.start(DEF, G, 3, T0).state);
    expect(brim.apply(s, { type: "pick", card: 0 }, "ana", 9e9)).toMatchObject({ ok: false });
    expect(brim.tick(s, 9e9)).toEqual(s);
  });
});

describe("The Brim's unmasking", () => {
  it("shows for every Deal the brim, both goblets' cards (folded ones too), each total, who spilled and who took the pot", () => {
    const s = playOnTheClock(brim.start(DEF, G, 11, T0).state);
    const u = unmasking(s);
    expect(u.type).toBe("brim");
    expect(u.chips).toEqual(s.chips);
    for (const d of u.deals) {
      expect(d.brim).toBeGreaterThanOrEqual(5);
      expect(d.brim).toBeLessThanOrEqual(12);
      expect(d.folded).toHaveLength(1);
      expect(d.showdown).toBe(false);
      expect(d.winners).toEqual([G.find((g) => g !== d.folded[0])!]);
      expect(d.payouts).toEqual({ [d.winners[0]!]: d.pot });
      for (const g of G) {
        const goblet = d.goblets[g]!;
        expect(goblet.down).toHaveLength(2);
        expect(goblet.up).toHaveLength(1);
        expect(goblet.total).toBe([...goblet.down, ...goblet.up].reduce((a, b) => a + b, 0));
        expect(goblet.spilled).toBe(goblet.total > d.brim);
      }
    }
  });

  it("shows a Deal that went to a showdown: pours, totals and how the pot was paid", () => {
    let s = brim.start(DEF, G, 5, T0).state;
    s = brim.tick(s, brim.nextDeadline(s)!);
    s = act(act(s, { type: "pick", card: 0 }, "ana", T0 + 3_000), { type: "pick", card: 0 }, "ben", T0 + 3_000);
    const first = view(s, "ana").first;
    s = act(act(s, { type: "bet", to: 1 }, first, T0 + 4_000), { type: "call" }, other(s, first), T0 + 4_000);
    s = act(act(s, { type: "refill", choice: "settle" }, "ana", T0 + 4_000), { type: "refill", choice: "settle" }, "ben", T0 + 4_000);
    s = act(act(s, { type: "bet", to: 2 }, first, T0 + 4_000), { type: "call" }, other(s, first), T0 + 4_000);
    expect(view(s, "ana").step).toBe("showdown");
    const ended = playOnTheClock(s);
    const d = unmasking(ended).deals[0]!;
    expect(d.showdown).toBe(true);
    expect(d.folded).toEqual([]);
    expect(Object.values(d.payouts).reduce((a, b) => a + b, 0)).toBe(d.pot);
    expect(d.pot).toBeGreaterThan(2);
    expect(d.goblets.ana!.down).toHaveLength(2);
  });
});

describe("The Brim in a Duel has no Grace", () => {
  it("keeps the same state and clock when a guest leaves, goes away or comes back", () => {
    const s = brim.start(DEF, G, 3, T0).state;
    expect(brim.presence(s, "ana", false, T0 + 1)).toEqual(s);
    expect(brim.leave(s, "ana", T0 + 1)).toEqual(s);
    expect(brim.nextDeadline(brim.presence(s, "ben", false, T0 + 2))).toBe(brim.nextDeadline(s));
  });
});

describe("The Brim among the game's match types", () => {
  it("is registered, and pick and refill reach it as client actions through the game", () => {
    expect(MATCH_TYPES.brim).toBe(brim);
    expect(isClientAction({ type: "pick", card: 1 })).toBe(true);
    expect(isClientAction({ type: "refill", choice: "pour" })).toBe(true);
    let game = must(must(foyerWith(2), { type: "start", guest: "g0" }, 0), { type: "skipIntro", guest: "g0" }, 0);
    const started = brim.start(DEF, ["g0", "g1"], 3, T0).state;
    game = { ...game, match: { def: DEF, state: brim.tick(started, brim.nextDeadline(started)!), intro: null } };
    const picked = must(game, { type: "pick", guest: "g0", card: 1 }, T0 + 3_000);
    expect((picked.match!.state as BrimState).pick!.acts).toHaveProperty("g0");
    const rejected = apply(picked, { type: "pick", guest: "g0", card: 1 }, T0 + 3_001);
    expect(rejected).toMatchObject({ ok: false, reason: "you have already submitted" });
  });
});
