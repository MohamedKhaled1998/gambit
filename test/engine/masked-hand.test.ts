import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MASKED_HAND_SETTINGS } from "../../src/engine/masked-hand/deal";
import { maskedHand, type MaskedHandAct, type MaskedHandState } from "../../src/engine/masked-hand/masked-hand";
import type { MaskedHandDef, MaskedHandUnmasking, MaskedHandView } from "../../src/shared/types";

const G: [string, string] = ["ana", "ben"];
const T0 = 1_000;

const DEF: MaskedHandDef = {
  id: "the-masked-hand", name: "The Masked Hand", type: "maskedHand", kind: "duel", guestCounts: [2],
  rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] }, explainer: { video: "masked-hand", durationSeconds: 52, script: { en: "Masked Hand." }, captions: { en: [{ startSeconds: 0, endSeconds: 52, text: "Masked Hand." }] } }, thinkSeconds: { first: 120, later: 30 },
  ...MASKED_HAND_SETTINGS,
};

const view = (s: MaskedHandState, g: string) => maskedHand.viewFor(s, g) as MaskedHandView;
const unmasked = (s: MaskedHandState) => maskedHand.unmasking(s) as MaskedHandUnmasking | null;
const act = (s: MaskedHandState, a: MaskedHandAct, g: string, now: number): MaskedHandState => {
  const r = maskedHand.apply(s, a, g, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
/** Runs to the next deadline. */
const tick = (s: MaskedHandState) => maskedHand.tick(s, maskedHand.nextDeadline(s)!);

/** Plays the match out: the policy answers each betting turn, and nobody accuses. */
function playOut(s: MaskedHandState, policy: (v: MaskedHandView, guest: string) => MaskedHandAct, now = T0): MaskedHandState {
  for (let i = 0; i < 500 && !maskedHand.result(s); i++) {
    const v = view(s, G[0]);
    if (v.turn) s = act(s, policy(view(s, v.turn.guest), v.turn.guest), v.turn.guest, now);
    else if (v.step === "accusing") for (const g of G) s = act(s, { type: "accuse", accusation: null }, g, now);
    else {
      now = maskedHand.nextDeadline(s)!;
      s = maskedHand.tick(s, now);
    }
  }
  return s;
}
/** The first to act bets 1 and the other folds: the first to act takes each Deal's pot. */
const betAndFold = (v: MaskedHandView, guest: string): MaskedHandAct => (guest === v.first ? { type: "bet", to: 1 } : { type: "fold" });

const start = (seed = 7, def: MaskedHandDef = DEF) => maskedHand.start(def, G, seed, T0).state;
const toBetting = (s: MaskedHandState) => tick(s);

describe("the Masked Hand's ending", () => {
  it("is a win for whoever has more chips after the 7th Deal", () => {
    const s = playOut(start(), betAndFold);
    const first = view(start(), "ana").first;
    expect(view(s, "ana").step).toBe("ended");
    expect(view(s, "ana").deal).toBe(7);
    // The first to act in Deals 1, 3, 5 and 7 takes 4 pots of 1 and loses 3.
    expect(maskedHand.result(s)).toEqual([[first], G.filter((g) => g !== first)]);
    expect(unmasked(s)).toMatchObject({ chips: { [first]: 61, [G.find((g) => g !== first)!]: 59 }, winner: first, why: "chips" });
  });

  it("is a tie with equal chips, which the series replays", () => {
    const s = playOut(start(7, { ...DEF, deals: 2 }), betAndFold);
    expect(maskedHand.result(s)).toEqual([G]);
    expect(unmasked(s)).toMatchObject({ chips: { ana: 60, ben: 60 }, winner: null, why: "level" });
  });

  it("is a win at once for the guest who can still pay the ante when the other can't", () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = playOut(start(seed, { ...DEF, startingChips: 1 }), betAndFold);
      const u = unmasked(s)!;
      if (u.deals[0]!.winners.length !== 1) continue; // a split pot leaves both with a chip
      const [winner] = u.deals[0]!.winners;
      expect(u).toMatchObject({ why: "ante", winner, chips: { [winner!]: 2 } });
      expect(u.deals).toHaveLength(1);
      expect(view(s, "ana").step).toBe("ended");
      expect(view(s, "ana").deal).toBe(1); // the Deals played: the second never opened
      expect(maskedHand.nextDeadline(s)).toBeNull();
      return;
    }
    throw new Error("no seed gave a decided first Deal");
  });

  it("has no result and no unmasking while the match runs", () => {
    const s = start();
    expect(maskedHand.result(s)).toBeNull();
    expect(unmasked(s)).toBeNull();
  });

  it("folds a missed turn and plays on through every deadline", () => {
    let s = start();
    for (let i = 0; i < 2000 && !maskedHand.result(s); i++) s = tick(s);
    expect(maskedHand.result(s)).not.toBeNull();
  });
});

describe("what a Masked Hand guest sees", () => {
  it("shows your own hidden cards and never the other's", () => {
    const s = toBetting(start());
    expect(view(s, "ana").mine).toEqual(s.hidden.ana);
    expect(view(s, "ben").mine).toEqual(s.hidden.ben);
    expect(JSON.stringify(view(s, "ana"))).not.toContain(`"mine":${JSON.stringify(s.hidden.ben)}`);
  });

  it("turns table cards up two, then two", () => {
    let s = start();
    expect(view(s, "ana").table).toEqual(s.table.slice(0, 2));
    s = toBetting(s);
    const first = view(s, "ana").first;
    const other = G.find((g) => g !== first)!;
    s = act(s, { type: "bet", to: 1 }, first, T0 + 4000);
    expect(view(s, "ana").table).toHaveLength(2);
    s = act(s, { type: "call" }, other, T0 + 4000);
    expect(view(s, "ana").table).toEqual(s.table);
  });

  it("shows bets, the pot and the stacks", () => {
    let s = toBetting(start());
    const first = view(s, "ana").first;
    s = act(s, { type: "bet", to: 3 }, first, T0 + 4000);
    const v = view(s, "ben");
    expect(v.bets[first]).toBe(3);
    expect(v.pot).toBe(5);
    expect(v.stacks[first]).toBe(56);
    expect(v.cap).toBe(59);
    expect(v.turn?.guest).not.toBe(first);
  });

  it("shows the room left in the round: the cap less what the guest has already committed", () => {
    let s = toBetting(start());
    const first = view(s, "ana").first;
    const other = G.find((g) => g !== first)!;
    expect(view(s, first).room).toBe(59);
    s = act(s, { type: "bet", to: 3 }, first, T0 + 4000);
    s = act(s, { type: "call" }, other, T0 + 4000);
    s = tick(s); // the second round opens
    expect(view(s, first).room).toBe(56);
    expect(view(s, "watcher").room).toBe(56);
  });

  it("keeps a folded hand hidden, to the other guest and to an onlooker", () => {
    let s = toBetting(start());
    const first = view(s, "ana").first;
    s = act(s, { type: "fold" }, first, T0 + 4000);
    for (const who of [...G, "watcher"]) {
      const v = view(s, who);
      expect(v.past[0]).toMatchObject({ shown: null, winners: [G.find((g) => g !== first)] });
    }
    expect(JSON.stringify(view(s, "watcher"))).not.toContain(JSON.stringify(s.past[0]!.hidden));
  });

  it("keeps Accusations hidden until both are in, then shows both hands in the showdown", () => {
    let s = start(7, { ...DEF, startingChips: 1 }); // the cap is 0: straight to the Accusations
    while (view(s, "ana").step !== "accusing") s = tick(s);
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 4 } }, "ana", T0 + 9000);
    expect(view(s, "ben")).toMatchObject({ step: "accusing", accusations: null, shown: null, ready: { ready: 1, of: 2 }, sealed: false });
    expect(view(s, "ana").sealed).toBe(true);
    s = act(s, { type: "accuse", accusation: null }, "ben", T0 + 9000);
    const v = view(s, "ben");
    expect(v.step).toBe("showdown");
    expect(v.accusations).toEqual({ ana: { rank: "pair", number: 4 }, ben: null });
    expect(v.shown).toEqual(s.hidden);
  });

  it("gives an onlooker the public view: no hidden cards before the showdown", () => {
    const s = toBetting(start());
    const v = view(s, "watcher");
    expect(v.mine).toEqual([]);
    expect(v.shown).toBeNull();
    expect(v.table).toHaveLength(2);
  });

  it("unmasks every Deal's cards, folded hands included, with its Accusations", () => {
    const s = playOut(start(7, { ...DEF, deals: 2 }), betAndFold);
    const u = unmasked(s)!;
    expect(u.deals).toHaveLength(2);
    for (const d of u.deals) {
      expect(d.hidden.ana).toHaveLength(2);
      expect(d.hidden.ben).toHaveLength(2);
      expect(d.table).toHaveLength(4);
      expect(d.folded).toHaveLength(1);
      expect(d.pot).toBe(3);
    }
  });

  it("unmasks an Accusation and whether it hit", () => {
    let s = start(7, { ...DEF, startingChips: 1, deals: 1 });
    while (view(s, "ana").step !== "accusing") s = tick(s);
    s = act(s, { type: "accuse", accusation: { rank: "four-of-a-kind", number: 10 } }, "ana", T0 + 9000);
    s = act(s, { type: "accuse", accusation: null }, "ben", T0 + 9000);
    while (!maskedHand.result(s)) s = tick(s);
    const d = unmasked(s)!.deals[0]!;
    expect(d.accusations.ana).toMatchObject({ rank: "four-of-a-kind", number: 10, hit: false });
    expect(d.accusations.ben).toBeNull();
  });

  it("attributes Accusation hits to the accuser and exposes showdown hands and winners during showdown", () => {
    let s = start(7, { ...DEF, startingChips: 1, deals: 1 });
    while (view(s, "ana").step !== "accusing") s = tick(s);
    // Force known hands: table [9, 6, 10, 4], ana [9, 9] (three 9s), ben [7, 8] (10 straight).
    s.table = [9, 6, 10, 4];
    s.hidden = { ana: [9, 9], ben: [7, 8] };
    s.accusation!.table = [9, 6, 10, 4];
    s.accusation!.hidden = { ana: [9, 9], ben: [7, 8] };
    s = act(s, { type: "accuse", accusation: { rank: "straight", number: 10 } }, "ana", T0 + 9000);
    s = act(s, { type: "accuse", accusation: { rank: "pair", number: 10 } }, "ben", T0 + 9000);
    const v = view(s, "ana");
    expect(v.step).toBe("showdown");
    expect(v.accusationHits).toEqual({ ana: true, ben: false });
    expect(v.accused).toEqual({ ana: false, ben: true });
    expect(v.showdown).toEqual({
      winners: ["ana"],
      pot: 2,
      hands: { ana: { rank: "three-of-a-kind", numbers: [9] }, ben: { rank: "straight", numbers: [10] } },
    });
  });
});

describe("the Masked Hand's leak property", () => {
  /** A state part-way through a match, from a seed and a run of choices. */
  const reach = (seed: number, steps: number[]) => {
    let s = start(seed);
    let now = T0;
    for (const n of steps) {
      if (maskedHand.result(s)) break;
      const v = view(s, "ana");
      if (v.turn) {
        const g = v.turn.guest;
        const a: MaskedHandAct = n % 3 === 0 ? { type: "fold" } : n % 3 === 1 ? { type: "call" } : { type: "bet", to: 1 + (n % 5) };
        const r = maskedHand.apply(s, a, g, now);
        if (r.ok) s = r.state;
        else {
          const f = maskedHand.apply(s, { type: "bet", to: 2 + (n % 2) }, g, now);
          s = f.ok ? f.state : maskedHand.apply(s, { type: "fold" }, g, now).ok ? (maskedHand.apply(s, { type: "fold" }, g, now) as { state: MaskedHandState }).state : s;
        }
      } else if (v.step === "accusing") {
        const g = G[n % 2]!;
        const r = maskedHand.apply(s, { type: "accuse", accusation: n % 4 === 0 ? null : { rank: "pair", number: 1 + (n % 10) } }, g, now);
        if (r.ok) s = r.state;
        else s = tick(s);
      } else s = tick(s);
      now = Math.max(now, maskedHand.nextDeadline(s) ?? now) - 1;
    }
    return s;
  };

  /** Overwrites a guest's hidden cards in the Deal now up, and in every past Deal that no showdown turned up. */
  const swap = (s: MaskedHandState, guest: string, a: number, b: number, current: boolean): MaskedHandState => {
    const t = structuredClone(s);
    if (current) {
      t.hidden[guest] = [a, b];
      if (t.accusation) t.accusation.hidden[guest] = [a, b];
    }
    for (const d of t.past) if (!d.showdown) d.hidden[guest] = [a, b];
    return t;
  };

  it("never lets a guest's hidden cards reach the other's view or an onlooker's before the showdown", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.array(fc.nat(50), { maxLength: 30 }), fc.integer({ min: 1, max: 10 }), fc.integer({ min: 1, max: 10 }), (seed, steps, a, b) => {
        const s = reach(seed, steps);
        // Cards of the Deal now up are revealed once a showdown shows them, or gone once the match has ended.
        const current = !maskedHand.result(s) && !view(s, "ana").shown;
        for (const [mine, other] of [["ana", "ben"], ["ben", "ana"]] as const) expect(view(swap(s, other, a, b, current), mine)).toEqual(view(s, mine));
        for (const g of G) expect(view(swap(s, g, a, b, current), "watcher")).toEqual(view(s, "watcher"));
      }),
      { numRuns: 200 },
    );
  });

  it("shows a folded Deal as hidden cards and no Accusations to both guests and an onlooker", () => {
    let s = toBetting(start());
    s = act(s, { type: "fold" }, view(s, "ana").first, T0 + 4000);
    for (const who of [...G, "watcher"]) expect(view(s, who).past).toEqual([expect.objectContaining({ shown: null, accusations: {} })]);
  });

  it("never lets a table card show before it turns up", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.array(fc.nat(50), { maxLength: 30 }), fc.integer({ min: 1, max: 10 }), (seed, steps, c) => {
        const s = reach(seed, steps);
        if (maskedHand.result(s)) return;
        const up = view(s, "ana").table.length;
        const t = structuredClone(s);
        for (let i = up; i < t.table.length; i++) t.table[i] = c;
        if (t.accusation) t.accusation.table = t.table;
        for (const g of [...G, "watcher"]) expect(view(t, g)).toEqual(view(s, g));
      }),
      { numRuns: 200 },
    );
  });

  it("never lets a sealed Accusation reach the other's view or an onlooker's before the reveal", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.array(fc.nat(50), { maxLength: 30 }), fc.integer({ min: 1, max: 10 }), (seed, steps, n) => {
        const s = reach(seed, steps);
        if (!s.accusation || s.accusation.status !== "accusing") return;
        for (const [mine, other] of [["ana", "ben"], ["ben", "ana"]] as const) {
          const t = structuredClone(s);
          if (other in t.accusation!.step.acts) t.accusation!.step.acts[other] = { rank: "pair", number: n };
          expect(view(t, mine)).toEqual(view(s, mine));
        }
        for (const g of G) {
          const t = structuredClone(s);
          if (g in t.accusation!.step.acts) t.accusation!.step.acts[g] = { rank: "pair", number: n };
          expect(view(t, "watcher")).toEqual(view(s, "watcher"));
        }
      }),
      { numRuns: 200 },
    );
  });
});
