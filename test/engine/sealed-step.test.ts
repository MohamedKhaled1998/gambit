import { describe, expect, it } from "vitest";
import { openSealed, sealedDeadline, sealedDrop, sealedPresence, sealedReady, sealedResult, submitSealed, tickSealed } from "../../src/engine/sealed-step";

const guests = ["ana", "ben", "cleo"];
const open = (here: (g: string) => boolean = () => true) => openSealed<number | null>(guests, here, null, 0, 20_000);
const act = (s: ReturnType<typeof open>, g: string, v: number) => {
  const r = submitSealed(s, g, v);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};

describe("the sealed step", () => {
  it("stays open until every present guest has acted, and counts them as ready", () => {
    let s = open();
    s = act(s, "ana", 1);
    expect(sealedReady(s)).toEqual({ ready: 1, of: 3 });
    expect(s.status).toBe("open");
    s = act(s, "ben", 2);
    s = act(s, "cleo", 3);
    expect(s.status).toBe("revealed");
    expect(sealedResult(s)).toEqual({ ana: 1, ben: 2, cleo: 3 });
  });

  it("does not wait for an absent guest, and gives them the worst result", () => {
    let s = open((g) => g !== "cleo");
    expect(sealedReady(s)).toEqual({ ready: 0, of: 2 });
    s = act(s, "ana", 1);
    s = act(s, "ben", 2);
    expect(s.status).toBe("revealed");
    expect(sealedResult(s)).toEqual({ ana: 1, ben: 2, cleo: null });
  });

  it("closes when the last guest it waits on drops", () => {
    let s = act(open(), "ana", 1);
    s = act(s, "ben", 2);
    s = sealedPresence(s, "cleo", false);
    expect(s.status).toBe("revealed");
  });

  it("closes at the deadline, giving the worst result to whoever didn't act", () => {
    const s = act(open(), "ana", 1);
    expect(sealedDeadline(s)).toBe(20_000);
    expect(tickSealed(s, 19_999).status).toBe("open");
    const closed = tickSealed(s, 20_000);
    expect(sealedResult(closed)).toEqual({ ana: 1, ben: null, cleo: null });
  });

  it("runs to its deadline when nobody is here", () => {
    const s = open(() => false);
    expect(s.status).toBe("open");
    expect(tickSealed(s, 20_000).status).toBe("revealed");
  });

  it("rejects a second act, a guest not in the step, and an act after it closed", () => {
    const s = act(open(), "ana", 1);
    expect(submitSealed(s, "ana", 2)).toEqual({ ok: false, reason: "already acted" });
    expect(submitSealed(s, "dev", 2)).toEqual({ ok: false, reason: "not in this step" });
    expect(submitSealed(tickSealed(s, 20_000), "ben", 2)).toEqual({ ok: false, reason: "the step is closed" });
  });

  it("keeps acts hidden until the reveal", () => {
    const s = act(open(), "ana", 1);
    expect(() => sealedResult(s)).toThrow();
  });

  it("drops a guest's act and closes if all remaining present guests have acted", () => {
    let s = act(open(), "ana", 1);
    s = act(s, "ben", 2);
    const dropped = sealedDrop(s, "ana");
    expect(dropped.status).toBe("open");
    expect(dropped.here.ana).toBe(false);
    expect("ana" in dropped.acts).toBe(false);
    expect(sealedReady(dropped)).toEqual({ ready: 1, of: 2 });

    const closed = sealedDrop(dropped, "cleo");
    expect(closed.status).toBe("revealed");
    expect(sealedResult(closed)).toEqual({ ana: null, ben: 2, cleo: null });
  });
});
