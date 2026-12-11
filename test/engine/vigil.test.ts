import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { VigilState } from "../../src/engine/vigil/vigil";
import type { VigilDef, VigilView } from "../../src/shared/types";

const vigil = MATCH_TYPES.vigil as unknown as MatchType<VigilDef, VigilState, { type: "press" | "release" }>;
const G: [string, string] = ["g0", "g1"];
const T0 = 1_000;
const s = (n: number) => n * 1000;

const DEF: VigilDef = {
  id: "test-vigil",
  name: "Test Vigil",
  type: "vigil",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "vigil", durationSeconds: 48, script: { en: "Vigil." }, captions: { en: [{ startSeconds: 0, endSeconds: 48, text: "Vigil." }] } },
  thinkSeconds: { first: 90, later: 30 },
  candleSeconds: 180,
  lots: 9,
  countdownSeconds: 5,
  resolutionSeconds: 0.5,
  pauseSeconds: { min: 0, max: 5 },
  resultSeconds: 3,
};

const start = (seed = 7, def: VigilDef = DEF) => vigil.start(def, G, seed, T0).state;
const act = (st: VigilState, type: "press" | "release", guest: string, now: number): VigilState => {
  const r = vigil.apply(st, { type }, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const refused = (st: VigilState, type: "press" | "release", guest: string, now: number): string => {
  const r = vigil.apply(st, { type }, guest, now);
  if (r.ok) throw new Error("accepted");
  return r.reason;
};
const view = (st: VigilState, guest: string, now?: number) => vigil.viewFor(now === undefined ? st : vigil.tick(st, now), guest) as VigilView;
/** Countdown of Lot 1 ends at: */
const BURN = T0 + s(5);

/** Both guests hold through the countdown, then let go after `a` and `b` seconds of burning; returns the state once the Lot has closed. */
const lotWith = (a: number | "out", b: number | "out", st = start()) => {
  const t0 = vigil.nextDeadline(st)!; // end of the countdown
  let x = st;
  const holds: [string, number | "out"][] = [["g0", a], ["g1", b]];
  for (const [g, h] of holds) if (h !== "out") x = act(x, "press", g, t0 - 1000);
  const rel = holds.filter(([, h]) => h !== "out").sort((p, q) => (p[1] as number) - (q[1] as number));
  for (const [g, h] of rel) x = act(x, "release", g, t0 + (h as number) * 1000);
  return x;
};

describe("Opening a Lot", () => {
  it("opens Lot 1 of 9 with a 5 s countdown, full Candles and no Favours", () => {
    const st = start();
    for (const g of G) expect(view(st, g)).toMatchObject({ step: "countdown", lot: 1, lots: 9, candleMs: s(180), holding: false, favours: { g0: 0, g1: 0 }, results: [], burnFrom: BURN, deadline: BURN });
    expect(vigil.nextDeadline(st)).toBe(BURN);
    expect(vigil.result(st)).toBeNull();
  });

  it("reads its settings from the match data", () => {
    const st = start(7, { ...DEF, candleSeconds: 60, lots: 3, countdownSeconds: 2 });
    expect(view(st, "g0")).toMatchObject({ lot: 1, lots: 3, candleMs: s(60), burnFrom: T0 + s(2) });
  });
});

describe("The countdown", () => {
  it("lets a guest press and let go freely, and nothing burns", () => {
    let st = start();
    st = act(st, "press", "g0", T0 + 100);
    expect(view(st, "g0")).toMatchObject({ holding: true, candleMs: s(180) });
    st = act(st, "release", "g0", T0 + s(2));
    st = act(st, "press", "g0", T0 + s(3));
    st = act(st, "release", "g0", T0 + s(4));
    expect(view(st, "g0")).toMatchObject({ holding: false, candleMs: s(180) });
    expect(view(st, "g0", BURN)).toMatchObject({ step: "pause", candleMs: s(180) });
  });

  it("enters a guest holding when it ends, and the Candle burns from that moment", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = vigil.tick(st, BURN);
    expect(view(st, "g0")).toMatchObject({ step: "burning", holding: true, burning: true });
    st = act(st, "release", "g0", BURN + 2_300);
    expect(view(st, "g0").candleMs).toBe(s(180) - 2_300);
  });

  it("sits out a guest not holding when it ends, for free", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = vigil.tick(st, BURN);
    expect(view(st, "g1")).toMatchObject({ burning: false, satOut: true, candleMs: s(180), candleMaxMs: s(180), resolutionMs: 500 });
    expect(view(st, "g0")).toMatchObject({ burning: true, satOut: false, candleMaxMs: s(180), resolutionMs: 500 });
    expect(refused(st, "press", "g1", BURN + s(1))).toBe("no such step is running");
    st = act(st, "release", "g0", BURN + s(1));
    expect(view(st, "g0")).toMatchObject({ step: "pause", satOut: false });
    expect(view(st, "g1")).toMatchObject({ step: "pause", satOut: true });
  });

  it("sits out a guest whose Candle is spent, who can't even press", () => {
    // Burn g0's whole Candle in Lot 1 with a short Candle, then hold through Lot 2's countdown.
    const def = { ...DEF, candleSeconds: 4, lots: 3 };
    let st = start(7, def);
    st = act(st, "press", "g0", T0 + s(1));
    st = vigil.tick(st, BURN + s(4)); // burns out on its own
    expect(view(st, "g0").candleMs).toBe(0);
    let lot2 = st;
    while (view(lot2, "g0").lot === 1 || view(lot2, "g0").step !== "countdown") lot2 = vigil.tick(lot2, vigil.nextDeadline(lot2)!);
    expect(view(lot2, "g0")).toMatchObject({ lot: 2, step: "countdown" });
    const t = vigil.nextDeadline(lot2)!;
    expect(refused(lot2, "press", "g0", t - 500)).toBe("no such step is running");
    expect(view(lot2, "g0", t)).toMatchObject({ burning: false, step: "pause" });
  });
});

describe("Burning", () => {
  it("makes a release final for the Lot", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.tick(st, BURN);
    st = act(st, "release", "g0", BURN + s(1));
    expect(refused(st, "press", "g0", BURN + s(2))).toBe("no such step is running");
    expect(refused(st, "release", "g0", BURN + s(2))).toBe("no such step is running");
    expect(view(st, "g0").holding).toBe(false);
  });

  it("lets a Candle that burns out go on its own, at the exact deadline", () => {
    const def = { ...DEF, candleSeconds: 10 };
    let st = act(start(7, def), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.tick(st, BURN);
    expect(vigil.nextDeadline(st)).toBe(BURN + s(10));
    expect(view(st, "g0", BURN + s(10) - 1)).toMatchObject({ burning: true });
    expect(view(st, "g0", BURN + s(10))).toMatchObject({ burning: false, candleMs: 0, holding: false });
  });

  it("measures a hold by the server's clock at the moment the action arrives", () => {
    const a = lotWith(2.4, 1.9);
    expect(view(a, "g0").candleMs).toBe(s(180) - 2_400);
    expect(view(a, "g1").candleMs).toBe(s(180) - 1_900);
  });
});

describe("A guest who drops", () => {
  it("lets go at the moment the server sees them drop while holding, and bids that time", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.tick(st, BURN);
    st = vigil.presence(st, "g0", false, BURN + 2_700);
    expect(st.bids.g0).toBe(2_500);
    expect(st.candle.g0).toBe(s(180) - 2_700);
    expect(st.entered.g1).toBe(true);
    expect(vigil.presence(st, "g0", true, BURN + 3_000)).toEqual(st);
    st = act(st, "release", "g1", BURN + s(4));
    expect(st.lots[0]).toMatchObject({ bids: { g0: 2_500, g1: 4_000 }, winner: "g1" });
  });

  it("sits the Lot out when away as the countdown ends", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.presence(st, "g0", false, T0 + s(2));
    st = vigil.tick(st, BURN);
    expect(st.entered).toEqual({ g0: false, g1: true });
    st = act(st, "release", "g1", BURN + s(1));
    expect(st.lots[0]).toMatchObject({ bids: { g0: null, g1: 1_000 }, winner: "g1" });
  });

  it("closes the Lot when the last holder drops", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = vigil.tick(st, BURN);
    st = vigil.presence(st, "g0", false, BURN + s(2));
    expect(st.lots).toHaveLength(1);
    expect(st.step).toBe("pause");
  });
});

describe("Closing a Lot", () => {
  it("stays open while a guest holds, and closes when the last lets go", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.tick(st, BURN);
    st = act(st, "release", "g0", BURN + s(2));
    expect(st.step).toBe("burning");
    st = act(st, "release", "g1", BURN + s(4));
    expect(st.step).toBe("pause");
  });

  it("closes at once when both sit out", () => {
    const st = vigil.tick(start(), BURN);
    expect(view(st, "g0")).toMatchObject({ step: "pause" });
  });

  it("closes when one is in and the other sits out, as soon as the holder lets go", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = vigil.tick(st, BURN);
    expect(st.step).toBe("burning");
    st = act(st, "release", "g0", BURN + s(1));
    expect(st.step).toBe("pause");
  });

  it("pauses for a time drawn from the seed within the range, then shows the result for 3 s, then opens the next Lot", () => {
    const pauses = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const st = lotWith(2, 1, start(seed));
      const closed = BURN + s(2);
      const resultAt = vigil.nextDeadline(st)!;
      expect(resultAt).toBeGreaterThanOrEqual(closed);
      expect(resultAt).toBeLessThanOrEqual(closed + s(5));
      pauses.add(resultAt - closed);
      expect(view(st, "g0", resultAt - 1).step).toBe("pause");
      expect(view(st, "g0", resultAt).step).toBe("result");
      expect(vigil.tick(st, resultAt)).toSatisfy((x: VigilState) => vigil.nextDeadline(x) === resultAt + s(3));
      expect(view(st, "g0", resultAt + s(3) - 1).step).toBe("result");
      expect(view(st, "g0", resultAt + s(3))).toMatchObject({ step: "countdown", lot: 2, burnFrom: resultAt + s(3) + s(5) });
    }
    expect(pauses.size).toBeGreaterThan(5);
  });

  it("draws the same pause for the same seed", () => {
    expect(vigil.nextDeadline(lotWith(2, 1, start(5)))).toBe(vigil.nextDeadline(lotWith(2, 1, start(5))));
  });

  it("takes the pause range from the match data", () => {
    const st = lotWith(2, 1, start(3, { ...DEF, pauseSeconds: { min: 4, max: 4 } }));
    expect(vigil.nextDeadline(st)).toBe(BURN + s(2) + s(4));
  });
});

describe("Bids and the Favour", () => {
  const favours = (st: VigilState) => view(vigil.tick(st, 10_000_000), "g0").favours;
  const results = (st: VigilState) => view(vigil.tick(st, 10_000_000), "g0").results[0];

  it("gives the Favour to the higher bid, and both pay what they burned", () => {
    const st = lotWith(3.2, 1.7);
    expect(favours(st)).toEqual({ g0: 1, g1: 0 });
    expect(results(st)).toEqual({ lot: 1, winner: "g0" });
    expect(view(st, "g0").candleMs).toBe(s(180) - 3_200);
    expect(view(st, "g1").candleMs).toBe(s(180) - 1_700);
  });

  it("rounds a bid down to 0.5 s, so 1.9 s and 1.5 s are equal bids and void the Lot, though the Candle loses the exact time", () => {
    const st = lotWith(1.9, 1.5);
    expect(favours(st)).toEqual({ g0: 0, g1: 0 });
    expect(results(st)).toEqual({ lot: 1, winner: null });
    expect(view(st, "g0").candleMs).toBe(s(180) - 1_900);
    expect(view(st, "g1").candleMs).toBe(s(180) - 1_500);
  });

  it("separates bids that differ by a half-second step", () => {
    expect(favours(lotWith(1.4, 1.6))).toEqual({ g0: 0, g1: 1 });
  });

  it("lets any bid, 0 included, beat sitting out", () => {
    const st = act(start(), "press", "g1", T0 + s(1));
    const closed = act(vigil.tick(st, BURN), "release", "g1", BURN);
    expect(favours(closed)).toEqual({ g0: 0, g1: 1 });
    expect(view(closed, "g1").candleMs).toBe(s(180));
  });

  it("voids the Lot on two bids of 0", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.tick(st, BURN);
    st = act(st, "release", "g0", BURN + 100);
    st = act(st, "release", "g1", BURN + 400);
    expect(favours(st)).toEqual({ g0: 0, g1: 0 });
    expect(results(st)).toEqual({ lot: 1, winner: null });
  });

  it("gives no Favour when both sit out", () => {
    expect(favours(vigil.tick(start(), BURN))).toEqual({ g0: 0, g1: 0 });
    expect(results(vigil.tick(start(), BURN))).toEqual({ lot: 1, winner: null });
  });

  it("scores a Candle that burns out as a bid of the whole Candle", () => {
    const def = { ...DEF, candleSeconds: 10 };
    let st = act(start(7, def), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    st = vigil.tick(st, BURN);
    st = act(st, "release", "g1", BURN + s(6));
    expect(view(st, "g0", BURN + s(10)).candleMs).toBe(0);
    expect(favours(st)).toEqual({ g0: 1, g1: 0 });
  });

  it("never shows a past Lot's winner before its result", () => {
    const st = lotWith(3, 1);
    expect(view(st, "g1").results).toEqual([]);
    expect(view(st, "g1", vigil.nextDeadline(st)!).results).toEqual([{ lot: 1, winner: "g0" }]);
  });
});

describe("The clock", () => {
  it("rejects actions from a guest who isn't in the match", () => {
    expect(refused(start(), "press", "someone", T0 + 1)).toBe("no such step is running");
  });

  it("runs past deadlines at the deadline's own time, however late the tick", () => {
    let st = act(start(), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    const late = vigil.tick(st, BURN + s(100_000));
    expect(view(late, "g0").candleMs).toBe(0);
    expect(view(late, "g0").lot).toBeGreaterThan(1);
  });
});

describe("What a guest sees while a Lot burns", () => {
  const LONG = { ...DEF, pauseSeconds: { min: 2, max: 2 } };
  const both = () => {
    let st = act(start(7, LONG), "press", "g0", T0 + s(1));
    st = act(st, "press", "g1", T0 + s(1));
    return vigil.tick(st, BURN);
  };

  it("is identical for a burning guest whether or not the rival has let go", () => {
    const holding = both();
    const letGo = act(both(), "release", "g1", BURN + s(2));
    const at = BURN + s(2) + 1;
    expect(view(letGo, "g0", at)).toEqual(view(holding, "g0", at));
    expect(view(holding, "g0", at).deadline).toBe(BURN + s(180));
  });

  it("is identical for a guest who has let go whether the rival still burns or let go too", () => {
    const mine = act(both(), "release", "g0", BURN + s(1));
    const rivalToo = act(mine, "release", "g1", BURN + s(2));
    const at = BURN + s(2) + 1;
    expect(view(rivalToo, "g0", at)).toEqual(view(mine, "g0", at));
  });

  it("shows a guest who sat out nothing of the rival's hold or release", () => {
    const sat = act(start(7, LONG), "press", "g1", T0 + s(1));
    const held = vigil.tick(sat, BURN);
    const letGo = act(held, "release", "g1", BURN + s(4));
    expect(view(letGo, "g0", BURN + s(4) + 1)).toEqual(view(held, "g0", BURN + s(4) + 1));
  });

  it("keeps Favours and results unchanged through the pause, until the result", () => {
    const st = lotWith(3, 1, start(7, LONG));
    const resultAt = vigil.nextDeadline(st)!;
    const before = view(start(7, LONG), "g1");
    const pausing = view(st, "g1", BURN + s(3) + 1);
    expect(pausing.favours).toEqual(before.favours);
    expect(pausing.results).toEqual([]);
    expect(pausing.deadline).toBeNull();
    expect(view(st, "g1", resultAt)).toMatchObject({ favours: { g0: 1, g1: 0 }, results: [{ lot: 1, winner: "g0" }] });
  });
});

/** Plays one Lot with the given holds (seconds burned, or "out") and runs on past its result to the next Lot or the end. */
const playLot = (st: VigilState, a: number | "out", b: number | "out") => {
  let x = a === "out" && b === "out" ? vigil.tick(st, vigil.nextDeadline(st)!) : lotWith(a, b, st);
  x = vigil.tick(x, vigil.nextDeadline(x)!); // the pause ends: the result shows
  return vigil.tick(x, vigil.nextDeadline(x)!); // the result ends
};
const play = (holds: [number | "out", number | "out"][], def: VigilDef = DEF) => holds.reduce((st, [a, b]) => playLot(st, a, b), start(7, def));
const SHORT = { ...DEF, lots: 3, candleSeconds: 60 };

describe("Winning the Vigil", () => {
  it("goes to the guest with more Favours after the last Lot", () => {
    const st = play([[2, 1], [1, 2], [3, 1]], SHORT);
    expect(vigil.result(st)).toEqual([["g0"], ["g1"]]);
    expect(vigil.nextDeadline(st)).toBeNull();
  });

  it("goes to more Candle left when Favours are level", () => {
    // g0 wins Lot 1 holding 5 s; g1 wins Lot 2 holding 2 s: g1 has more Candle left.
    const st = play([[5, 1], [1, 2], ["out", "out"]], SHORT);
    expect(view(st, "g0").favours).toEqual({ g0: 1, g1: 1 });
    expect(vigil.result(st)).toEqual([["g1"], ["g0"]]);
  });

  it("is a tie when Favours and Candles are level to the half-second, and the Candle left is compared rounded down", () => {
    const st = play([[2, 1], [1, 2], ["out", "out"]], SHORT);
    expect(vigil.result(st)).toEqual([["g0", "g1"]]);
    const close = play([[2.1, 1], [1.4, 2.9], ["out", "out"]], SHORT); // 3.5 s vs 3.9 s burned: different half-seconds
    expect(vigil.result(close)).toEqual([["g0"], ["g1"]]);
    const level = play([[2.2, 1], [1, 2.4], ["out", "out"]], SHORT); // 3.2 s and 3.4 s burned: both 3 s rounded down
    expect(vigil.result(level)).toEqual([["g0", "g1"]]);
  });

  it("is still running while the last Lot has not closed", () => {
    expect(vigil.result(play([[2, 1], [1, 2]], SHORT))).toBeNull();
  });
});

describe("Ending early", () => {
  it("ends once a lead is greater than the Lots left, after the Lot's result", () => {
    const st = play([[2, 1], [2, 1]], { ...SHORT, lots: 4 }); // 2-0 with 2 left: level with the Lots left
    expect(vigil.result(st)).toBeNull();
    const more = playLot(st, 2, 1); // 3-0 with 1 left
    expect(vigil.result(more)).toEqual([["g0"], ["g1"]]);
    expect(vigil.nextDeadline(more)).toBeNull();
  });

  it("doesn't end when the lead equals the Lots left", () => {
    expect(vigil.result(play([[2, 1], [2, 1]], { ...SHORT, lots: 4 }))).toBeNull();
  });

  it("doesn't end before the deciding result has shown", () => {
    let st = lotWith(2, 1, play([[2, 1], [2, 1]], { ...SHORT, lots: 4 }));
    st = vigil.tick(st, vigil.nextDeadline(st)!);
    expect(vigil.result(st)).toBeNull();
    expect(view(st, "g0").step).toBe("result");
  });
});

describe("The Vigil's unmasking", () => {
  it("is null while the match runs", () => {
    expect(vigil.unmasking(play([[2, 1]], SHORT))).toBeNull();
  });

  it("shows every Lot's bids (or sat out) and winner, both Candles left, and what decided it", () => {
    const st = play([[2, 1], ["out", 1], [3, 1]], SHORT);
    expect(vigil.unmasking(st)).toEqual({
      type: "vigil",
      lots: [
        { lot: 1, bids: { g0: 2000, g1: 1000 }, winner: "g0" },
        { lot: 2, bids: { g0: null, g1: 1000 }, winner: "g1" },
        { lot: 3, bids: { g0: 3000, g1: 1000 }, winner: "g0" },
      ],
      candleMs: { g0: s(55), g1: s(57) },
      winner: "g0",
      why: "favours",
    });
  });

  it("names the Candle when Favours were level, and a tie when nothing separates them", () => {
    expect(vigil.unmasking(play([[5, 1], [1, 2], ["out", "out"]], SHORT))).toMatchObject({ winner: "g1", why: "candle" });
    expect(vigil.unmasking(play([[2, 1], [1, 2], ["out", "out"]], SHORT))).toMatchObject({ winner: null, why: "level" });
  });
});

describe("What a guest and an onlooker see", () => {
  it("shows an onlooker only the Lot, Favours and results, never a Candle or a hold", () => {
    const st = act(start(), "press", "g0", T0 + s(1));
    expect(view(st, "watcher")).toMatchObject({ candleMs: 0, holding: false, burning: false });
    const burning = vigil.tick(st, BURN);
    expect(view(burning, "watcher")).toMatchObject({ step: "pause", deadline: null, candleMs: 0, holding: false, burning: false });
  });

  it("never lets a rival's hold, bid or Candle reach the other guest's view or an onlooker's before the unmasking", () => {
    const LONG = { ...DEF, pauseSeconds: { min: 60, max: 60 } };
    const run = (rival: { enters: boolean; letGoAt: number }) => {
      let st = act(start(7, LONG), "press", "g0", T0 + s(1));
      if (rival.enters) st = act(st, "press", "g1", T0 + s(1));
      st = vigil.tick(st, BURN);
      if (rival.enters) st = act(st, "release", "g1", BURN + rival.letGoAt);
      return st;
    };
    fc.assert(
      fc.property(fc.boolean(), fc.integer({ min: 0, max: 20_000 }), fc.boolean(), fc.integer({ min: 0, max: 20_000 }), fc.integer({ min: 21_000, max: 60_000 }), (e1, r1, e2, r2, at) => {
        const x = run({ enters: e1, letGoAt: r1 });
        const y = run({ enters: e2, letGoAt: r2 });
        // g0 is still burning in both, so the Lot is open: g0 and an onlooker see the same whatever g1 did.
        expect(view(x, "g0", BURN + at)).toEqual(view(y, "g0", BURN + at));
        expect(view(x, "watcher", BURN + at)).toEqual(view(y, "watcher", BURN + at));
      }),
    );
  });
});
