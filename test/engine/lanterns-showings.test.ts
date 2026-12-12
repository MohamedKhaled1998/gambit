import { describe, expect, it } from "vitest";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { LanternsAction, LanternsState } from "../../src/engine/lanterns/lanterns";
import type { LanternsDef, LanternsView } from "../../src/shared/types";

const lanterns = MATCH_TYPES.lanterns as unknown as MatchType<LanternsDef, LanternsState, LanternsAction>;
const G: [string, string] = ["g0", "g1"];
const T0 = 1_000;
const BUILT = T0 + 180_000;
const OPEN = 3_000;
const PLAY = 20_000;
const RESULT = 3_000;

const DEF: LanternsDef = {
  id: "test-lanterns",
  name: "Test Lanterns",
  type: "lanterns",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "",
  rulesCard: { goal: "", play: [], win: [], limits: [] },
  explainer: { video: "lanterns", durationSeconds: 50, script: { en: "Lanterns." }, captions: { en: [{ startSeconds: 0, endSeconds: 50, text: "Lanterns." }] } },
  thinkSeconds: { first: 90, later: 30 },
  glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
  fortunes: { min: 0, max: 9 },
  copies: 2,
  total: 30,
  buildSeconds: 180,
  playSeconds: 20,
  resultSeconds: 3,
  showings: 7,
};

// g0's and g1's Garlands; position 3 is the brightest Lantern, 0 and 6 the dim ones.
const A = [0, 1, 3, 4, 5, 8, 9];
const B = [2, 2, 4, 4, 5, 6, 7];

const act = (st: LanternsState, action: LanternsAction, guest: string, now: number): LanternsState => {
  const r = lanterns.apply(st, action, guest, now);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
};
const refused = (st: LanternsState, action: LanternsAction, guest: string, now: number): string => {
  const r = lanterns.apply(st, action, guest, now);
  if (r.ok) throw new Error("accepted");
  return r.reason;
};
const view = (st: LanternsState, guest: string) => lanterns.viewFor(st, guest) as LanternsView;
const show = (lantern: number): LanternsAction => ({ type: "show", lantern });
const choose = (lantern: number | null): LanternsAction => ({ type: "choose", lantern });

/** Both guests seal (g0 `a`, g1 `b`), so the Showings open at OPEN. */
function showings(seed = 7, a = A, b = B, def = DEF): LanternsState {
  let st = lanterns.start(def, G, seed, T0).state;
  st = act(st, { type: "sealGarland", fortunes: a }, "g0", 2_000);
  return act(st, { type: "sealGarland", fortunes: b }, "g1", OPEN);
}
const leaderOf = (st: LanternsState) => view(st, "g0").leader!;
const other = (g: string) => (g === "g0" ? "g1" : "g0");
/** A seed whose first leader is `g`. */
const seedLedBy = (g: string) => [1, 2, 3, 4, 5, 6, 7, 8].find((s) => leaderOf(showings(s)) === g)!;

describe("The first Showing", () => {
  it("opens once both Garlands are sealed, led by a guest drawn from the seed and shown to both", () => {
    const st = showings();
    const leader = leaderOf(st);
    expect(G).toContain(leader);
    for (const g of [...G, "onlooker"])
      expect(view(st, g)).toMatchObject({ step: "showings", showing: 1, showings: 7, leader, play: "lead", deadline: OPEN + PLAY });
    expect(lanterns.nextDeadline(st)).toBe(OPEN + PLAY);
    expect(leaderOf(showings(7))).toBe(leader);
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => leaderOf(showings(s)))).size).toBe(2);
  });

  it("opens at the building deadline when the Garlands were not both sealed", () => {
    const st = lanterns.tick(lanterns.start(DEF, G, 7, T0).state, BUILT);
    expect(view(st, "g1")).toMatchObject({ step: "showings", showing: 1, play: "lead", deadline: BUILT + PLAY });
  });
});

describe("Showing a Lantern", () => {
  it("keeps a pending choice private and changeable until the guest shows", () => {
    const st = showings(seedLedBy("g0"));
    let chosen = act(st, choose(3), "g0", 4_000);
    chosen = act(chosen, choose(5), "g0", 5_000);
    expect(view(chosen, "g0")).toMatchObject({ choice: 5, shown: [], play: "lead" });
    expect(view(chosen, "g1")).toEqual(view(st, "g1"));
    expect(view(chosen, "onlooker")).toEqual(view(st, "onlooker"));
    expect(view(act(chosen, choose(null), "g0", 6_000), "g0").choice).toBeNull();
  });

  it("lets the follower choose ahead while the leader is still choosing", () => {
    const st = act(showings(seedLedBy("g0")), choose(2), "g1", 4_000);
    expect(view(st, "g1").choice).toBe(2);
    expect(view(st, "g0")).toEqual(view(showings(seedLedBy("g0")), "g0"));
  });

  it("makes the leader's glow public at once, never its position, and gives the follower 20 s to answer", () => {
    const shown = act(act(showings(seedLedBy("g0")), choose(5), "g0", 4_000), show(3), "g0", 5_000);
    expect(view(shown, "g0")).toMatchObject({ play: "answer", shown: [3], choice: null, deadline: 5_000 + PLAY });
    for (const g of ["g1", "onlooker"])
      expect(view(shown, g)).toMatchObject({
        play: "answer",
        deadline: 5_000 + PLAY,
        record: [{ leader: "g0", glows: { g0: "brightest" }, fortunes: null, result: null }],
      });
  });

  it("never tells the rival which of two Lanterns of the same glow was shown", () => {
    const st = showings(seedLedBy("g0"));
    const left = act(st, show(0), "g0", 5_000);
    const right = act(st, show(6), "g0", 5_000);
    expect(view(left, "g1")).toEqual(view(right, "g1"));
    expect(view(left, "onlooker")).toEqual(view(right, "onlooker"));
  });

  it("reveals both Fortunes together once the follower answers, and the higher wins the Showing", () => {
    let st = act(showings(seedLedBy("g0")), show(3), "g0", 5_000);
    st = act(st, show(0), "g1", 9_000);
    for (const g of [...G, "onlooker"])
      expect(view(st, g)).toMatchObject({
        play: "result",
        deadline: 9_000 + RESULT,
        record: [{ leader: "g0", glows: { g0: "brightest", g1: "dim" }, fortunes: { g0: 4, g1: 2 }, result: "g0" }],
      });
    expect(view(st, "g1").shown).toEqual([0]);
  });

  it("holds the result for 3 s, then opens the next Showing led by its winner", () => {
    let st = act(showings(seedLedBy("g0")), show(0), "g0", 5_000);
    st = act(st, show(6), "g1", 9_000); // 0 against 7: g1 wins
    expect(view(lanterns.tick(st, 9_000 + RESULT - 1), "g0")).toMatchObject({ showing: 1, play: "result" });
    const next = lanterns.tick(st, 9_000 + RESULT);
    expect(view(next, "g0")).toMatchObject({ showing: 2, leader: "g1", play: "lead", deadline: 9_000 + RESULT + PLAY });
    expect(view(next, "g0").record[1]).toEqual({ leader: "g1", glows: {}, fortunes: null, result: null });
  });

  it("passes the lead to the other guest after an Even Showing", () => {
    for (const leader of G) {
      let st = act(showings(seedLedBy(leader)), show(4), leader, 5_000);
      st = act(st, show(4), other(leader), 6_000); // A[4] = 5, B[4] = 5: Even
      expect(view(st, "g0").record[0]!.result).toBe("even");
      expect(view(lanterns.tick(st, 6_000 + RESULT), "g0")).toMatchObject({ showing: 2, leader: other(leader) });
    }
  });
});

describe("Plays the engine refuses", () => {
  it("refuses showing or choosing a Lantern already shown", () => {
    let st = act(showings(seedLedBy("g0")), show(3), "g0", 5_000);
    st = lanterns.tick(act(st, show(3), "g1", 6_000), 6_000 + RESULT); // 4 against 4: Even, g1 leads
    expect(refused(st, show(3), "g1", 10_000)).toBe("that Lantern has been shown");
    expect(refused(st, choose(3), "g1", 10_000)).toBe("that Lantern has been shown");
    expect(refused(st, choose(3), "g0", 10_000)).toBe("that Lantern has been shown");
  });

  it("refuses a show or a choice from a guest whose play it isn't", () => {
    const st = showings(seedLedBy("g0"));
    expect(refused(st, show(1), "g1", 4_000)).toBe("it isn't your play in this Showing");
    const shown = act(st, show(1), "g0", 4_000);
    expect(refused(shown, show(2), "g0", 5_000)).toBe("it isn't your play in this Showing");
    expect(refused(shown, choose(2), "g0", 5_000)).toBe("it isn't your play in this Showing");
    expect(refused(shown, show(1), "onlooker", 5_000)).toBe("no such step is running");
  });

  it("refuses any play during the result", () => {
    const st = act(act(showings(seedLedBy("g0")), show(1), "g0", 4_000), show(1), "g1", 5_000);
    for (const g of G) {
      expect(refused(st, show(2), g, 6_000)).toBe("no such step is running");
      expect(refused(st, choose(2), g, 6_000)).toBe("no such step is running");
    }
  });

  it("refuses a Lantern that isn't on the Garland", () => {
    const st = showings(seedLedBy("g0"));
    for (const lantern of [-1, 7, 1.5]) {
      expect(refused(st, show(lantern), "g0", 4_000)).toBe("no such Lantern");
      expect(refused(st, choose(lantern), "g0", 4_000)).toBe("no such Lantern");
    }
  });

  it("refuses a play at its exact deadline", () => {
    const st = showings(seedLedBy("g0"));
    expect(refused(st, show(3), "g0", OPEN + PLAY)).toBe("time is up");
    expect(refused(st, choose(3), "g0", OPEN + PLAY)).toBe("time is up");
  });

  it("refuses playing a Showing while the Garlands are built", () => {
    const st = lanterns.start(DEF, G, 7, T0).state;
    expect(refused(st, show(0), "g0", 2_000)).toBe("no such step is running");
    expect(refused(st, choose(0), "g0", 2_000)).toBe("no such step is running");
  });
});

describe("A missed play", () => {
  it("shows the leader's leftmost unshown Lantern at the exact deadline, whatever they had chosen", () => {
    const st = act(showings(seedLedBy("g0")), choose(3), "g0", 4_000);
    expect(view(lanterns.tick(st, OPEN + PLAY - 1), "g1")).toMatchObject({ play: "lead", record: [{ glows: {} }] });
    const missed = lanterns.tick(st, OPEN + PLAY);
    expect(view(missed, "g0")).toMatchObject({ play: "answer", shown: [0], deadline: OPEN + 2 * PLAY });
    expect(view(missed, "g1").record[0]!.glows).toEqual({ g0: "dim" });
  });

  it("shows the follower's leftmost unshown Lantern 20 s after the leader showed", () => {
    let st = act(showings(seedLedBy("g0")), show(6), "g0", 5_000);
    st = lanterns.tick(st, 5_000 + PLAY);
    expect(view(st, "g1")).toMatchObject({ play: "result", shown: [0], deadline: 5_000 + PLAY + RESULT });
    expect(view(st, "g1").record[0]).toMatchObject({ fortunes: { g0: 9, g1: 2 }, result: "g0" });
  });

  it("plays the Showings on the clock alone for guests who miss every play, until the match is done", () => {
    for (const seed of [1, 2, 3, 7]) {
      const st = showings(seed);
      const first = leaderOf(st);
      const at = (n: number) => OPEN + n * (2 * PLAY + RESULT);
      // One tick at each deadline, as the server's alarm would.
      let s = st;
      while (lanterns.nextDeadline(s) !== null) s = lanterns.tick(s, lanterns.nextDeadline(s)!);
      const late = lanterns.tick(st, at(7) + 60_000);
      for (const end of [s, late]) {
        const v = view(end, "g0");
        // A by position: 0 1 3 4 5 8 9; B: 2 2 4 4 5 6 7. g1 leads 3–0 with two Showings left after the fifth, so it ends there.
        expect(v).toMatchObject({ step: "done", play: null, deadline: null, showing: 5, shown: [0, 1, 2, 3, 4] });
        expect(view(end, "g1").shown).toEqual([0, 1, 2, 3, 4]);
        expect(v.record.map((r) => r.result)).toEqual(["g1", "g1", "g1", "even", "even"]);
        // g1 wins and leads, then the first Even passes the lead to g0, the second back to g1.
        expect(v.record.map((r) => r.leader)).toEqual([first, "g1", "g1", "g1", "g0"]);
      }
      expect(lanterns.nextDeadline(s)).toBeNull();
    }
  });

  it("runs every overdue play at its own deadline, however late the tick", () => {
    const st = showings(seedLedBy("g1"));
    const late = lanterns.tick(st, OPEN + 2 * PLAY + RESULT + 5_000);
    expect(view(late, "g0")).toMatchObject({ showing: 2, play: "lead", deadline: OPEN + 2 * PLAY + RESULT + PLAY });
  });

  it("answers for a follower who misses every play while the leader plays on", () => {
    let st = showings(seedLedBy("g0"));
    let now = OPEN;
    while (view(st, "g0").step === "showings") {
      if (view(st, "g0").play === "lead" && view(st, "g0").leader === "g0") {
        const lantern = [6, 5, 4, 3, 2, 1, 0].find((l) => !view(st, "g0").shown.includes(l))!;
        st = act(st, show(lantern), "g0", now + 1_000);
      }
      now = lanterns.nextDeadline(st)!;
      st = lanterns.tick(st, now);
    }
    expect(view(st, "g1").shown).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(view(st, "g0").shown.length).toBe(7);
  });
});
