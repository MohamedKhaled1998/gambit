import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { VigilState } from "../../src/engine/vigil/vigil";
import type { VigilDef, VigilUnmasking, VigilView } from "../../src/shared/types";

const vigil = MATCH_TYPES.vigil as unknown as MatchType<VigilDef, VigilState, { type: "press" | "release" }>;
const G = ["g0", "g1", "g2", "g3"];
const T0 = 1_000;
const s = (n: number) => n * 1000;

/** A Salon Vigil: the Vigil's settings, played by several guests. */
const DEF: VigilDef = {
  id: "test-candlelit-vigil",
  name: "Test Candlelit Vigil",
  type: "vigil",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "candlelit-vigil", durationSeconds: 50, script: { en: "Vigil." }, captions: { en: [{ startSeconds: 0, endSeconds: 50, text: "Vigil." }] } },
  thinkSeconds: { first: 90, later: 30 },
  candleSeconds: 180,
  lots: 9,
  countdownSeconds: 5,
  resolutionSeconds: 0.5,
  pauseSeconds: { min: 0, max: 5 },
  resultSeconds: 3,
};

const start = (guests = G, seed = 7) => vigil.start(DEF, guests, seed, T0).state;
const act = (st: VigilState, type: "press" | "release", guest: string, now: number): VigilState => {
  const r = vigil.apply(st, { type }, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const view = (st: VigilState, guest: string) => vigil.viewFor(st, guest) as VigilView;

/** Every guest holds through the countdown (or sits out), then lets go after their hold in seconds; returns the state once the Lot has closed. */
function lot(st: VigilState, holds: Record<string, number | "out">): VigilState {
  const t0 = vigil.nextDeadline(st)!;
  let x = st;
  for (const [g, h] of Object.entries(holds)) if (h !== "out") x = act(x, "press", g, t0 - 1000);
  const rel = Object.entries(holds).filter(([, h]) => h !== "out").sort((p, q) => (p[1] as number) - (q[1] as number));
  for (const [g, h] of rel) x = act(x, "release", g, t0 + (h as number) * 1000);
  // Nobody entered: the Lot closes as its countdown ends.
  return rel.length === 0 ? vigil.tick(x, t0) : x;
}
/** Runs the pause and the result, to the next Lot's countdown (or the end). */
const onward = (st: VigilState) => {
  let x = st;
  for (let i = 0; i < 2 && x.step !== "countdown" && x.step !== "done"; i++) x = vigil.tick(x, vigil.nextDeadline(x)!);
  return x;
};
const lastLot = (st: VigilState) => st.lots[st.lots.length - 1]!;

describe("A Salon Vigil", () => {
  it("gives every guest a full Candle and no Favours", () => {
    const st = start();
    for (const g of G) expect(view(st, g)).toMatchObject({ step: "countdown", lot: 1, lots: 9, candleMs: s(180), favours: { g0: 0, g1: 0, g2: 0, g3: 0 } });
  });

  it("gives the Favour to the single highest bid, and every guest pays what they burned", () => {
    const st = lot(start(), { g0: 4, g1: 9, g2: 2, g3: "out" });
    expect(lastLot(st)).toMatchObject({ winner: "g1", bids: { g0: s(4), g1: s(9), g2: s(2), g3: null } });
    expect(st.candle).toEqual({ g0: s(176), g1: s(171), g2: s(178), g3: s(180) });
  });

  it("voids the Lot when two guests tie for the highest bid, even with a lower bid below them, and everyone still pays", () => {
    const st = lot(start(), { g0: 6, g1: 6.3, g2: 2, g3: "out" });
    expect(lastLot(st).winner).toBeNull();
    expect(st.candle).toMatchObject({ g0: s(174), g1: s(173.7), g2: s(178) });
  });

  it("stays open until every guest who entered has let go", () => {
    const t0 = vigil.nextDeadline(start())!;
    let st = start();
    for (const g of ["g0", "g1", "g2"]) st = act(st, "press", g, t0 - 1000);
    st = act(st, "release", "g0", t0 + s(1));
    st = act(st, "release", "g1", t0 + s(2));
    expect(st.step).toBe("burning");
    st = act(st, "release", "g2", t0 + s(3));
    expect(st.step).toBe("pause");
  });

  it("plays every Lot, however far ahead a guest is", () => {
    let st = start();
    for (let i = 0; i < 8; i++) {
      st = onward(lot(st, { g0: 0, g1: "out", g2: "out", g3: "out" }));
      expect(st.step).toBe("countdown");
    }
    st = onward(lot(st, { g0: 0, g1: "out", g2: "out", g3: "out" }));
    expect(st.step).toBe("done");
    expect(st.lot).toBe(9);
  });

  it("ranks by Favours, then Candle left to the half-second, and guests still level share a place", () => {
    let st = start();
    // g0 takes three Favours for free; g1 takes two, burning 1 s each; g2 and g3 take one each at 0.2 s, which rounds to the same Candle.
    const plan: Record<string, number | "out">[] = [
      { g0: 0, g1: "out", g2: "out", g3: "out" },
      { g0: 0, g1: "out", g2: "out", g3: "out" },
      { g0: 0, g1: "out", g2: "out", g3: "out" },
      { g0: "out", g1: 1, g2: "out", g3: "out" },
      { g0: "out", g1: 1, g2: "out", g3: "out" },
      { g0: "out", g1: "out", g2: 0.2, g3: "out" },
      { g0: "out", g1: "out", g2: "out", g3: 0.4 },
      { g0: "out", g1: "out", g2: "out", g3: "out" },
      { g0: "out", g1: "out", g2: "out", g3: "out" },
    ];
    for (const holds of plan) st = onward(lot(st, holds));
    expect(st.step).toBe("done");
    expect(vigil.result(st)).toEqual([["g0"], ["g1"], ["g2", "g3"]]);
  });

  it("breaks level Favours on Candle left", () => {
    let st = start(["g0", "g1", "g2"]);
    const plan: Record<string, number | "out">[] = [
      { g0: 3, g1: "out", g2: "out" },
      { g0: "out", g1: 1, g2: "out" },
      { g0: "out", g1: "out", g2: 2 },
      ...Array.from({ length: 6 }, () => ({ g0: "out", g1: "out", g2: "out" }) as Record<string, number | "out">),
    ];
    for (const holds of plan) st = onward(lot(st, holds));
    expect(vigil.result(st)).toEqual([["g1"], ["g2"], ["g0"]]);
  });

  it("is still running before the last Lot's result", () => {
    expect(vigil.result(start())).toBeNull();
  });

  it("unmasks every Lot's bids for every guest, every Candle left, and that the Ranking decided it", () => {
    let st = start(["g0", "g1", "g2"]);
    for (let i = 0; i < 9; i++) st = onward(lot(st, { g0: 1, g1: "out", g2: 0 }));
    const u = vigil.unmasking(st) as VigilUnmasking;
    expect(u.lots).toHaveLength(9);
    expect(u.lots[0]).toEqual({ lot: 1, bids: { g0: s(1), g1: null, g2: 0 }, winner: "g0" });
    expect(u.candleMs).toEqual({ g0: s(171), g1: s(180), g2: s(180) });
    expect(u).toMatchObject({ winner: "g0", why: "ranking" });
  });

  it("never shows a guest whether any other guest holds, entered, let go, or how much Candle they have", () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(fc.constant<"out">("out"), fc.integer({ min: 0, max: 20 })), { minLength: 3, maxLength: 3 }), fc.integer({ min: 0, max: 20 }), (others, mine) => {
        // g0's view mid-Lot, holding for `mine` seconds, is the same whatever g1–g3 do.
        const t0 = vigil.nextDeadline(start())!;
        const at = t0 + s(mine) - 1;
        const base = (holds: (number | "out")[]) => {
          let st = act(start(), "press", "g0", t0 - 1000);
          holds.forEach((h, i) => { if (h !== "out") st = act(st, "press", G[i + 1]!, t0 - 1000); });
          holds.forEach((h, i) => { if (h !== "out" && t0 + s(h) <= at) st = act(st, "release", G[i + 1]!, t0 + s(h)); });
          return vigil.viewFor(vigil.tick(st, at), "g0");
        };
        expect(base(others)).toEqual(base(["out", "out", "out"]));
      }),
    );
  });
});
