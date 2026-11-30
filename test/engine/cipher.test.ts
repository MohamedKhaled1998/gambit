import { describe, expect, it } from "vitest";
import { THE_CIPHER } from "../../src/content/library";
import { MATCH_TYPES, type MatchType } from "../../src/engine/match-type";
import type { CipherState } from "../../src/engine/cipher/cipher";
import { checkSecret } from "../../src/engine/cipher/secret";
import { apply, nextDeadline, viewFor } from "../../src/engine/game";
import type { CipherDef, CipherView, GameState, GuestView } from "../../src/shared/types";
import { expectNoLeak } from "./leak-harness";
import { foyerWith, must } from "./sim";

const startedAt = 1_000;
const started = () => must(foyerWith(2), { type: "start", guest: "g0" }, startedAt);
const secretSeconds = THE_CIPHER.secretSeconds * 1000;
const cipherView = (s: GameState, guest: string): CipherView => {
  const v = viewFor(s, guest) as Extract<GuestView, { phase: "match" }>;
  return v.match.view;
};
const A = [..."18+63=9^2"];
const B = [..."2×3^2=9×2"];

describe("The Cipher's secret phase", () => {
  it("is 5 minutes, with a 9-tile secret and the sixteen tiles on offer", () => {
    const s = started();
    expect(s.phase).toBe("match");
    expect(nextDeadline(s)).toBe(startedAt + 5 * 60_000);
    expect(cipherView(s, "g0")).toMatchObject({ step: "secret", submitted: false, ready: 0, secret: null, secretLength: 9 });
    expect(cipherView(s, "g0").tiles).toHaveLength(16);
  });

  it("shows a '1 of 2 ready' counter after one guest submits, and keeps their own secret for them", () => {
    const s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(cipherView(s, "g0")).toMatchObject({ submitted: true, ready: 1, secret: A });
    expect(cipherView(s, "g1")).toMatchObject({ submitted: false, ready: 1, secret: null });
  });

  it("ends early once both guests have submitted", () => {
    let s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(s.phase).toBe("match");
    s = must(s, { type: "submitSecret", guest: "g1", tiles: B }, 3_000);
    // For now the match ends after the secret phase, well before the 5 minutes are up.
    expect(s.phase).toBe("ended");
  });

  it("ends at 5 minutes otherwise, drawing a valid secret for a guest who didn't submit", () => {
    const s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(must(s, { type: "tick" }, startedAt + secretSeconds - 1).phase).toBe("match");
    expect(must(s, { type: "tick" }, startedAt + secretSeconds).phase).toBe("ended");

    // The match itself: the guest who submitted keeps their secret, the other is given a valid one.
    const type = MATCH_TYPES.cipher as unknown as MatchType<CipherDef, CipherState>;
    const run = type.start(THE_CIPHER, ["g0", "g1"], 7, 0).state;
    const submitted = type.apply(run, { type: "submitSecret", tiles: A } as never, "g0", 1);
    if (!submitted.ok) throw new Error("rejected");
    const over = type.tick(submitted.state, secretSeconds);
    const mine = type.viewFor(over, "g0") as CipherView;
    const theirs = type.viewFor(over, "g1") as CipherView;
    expect(mine.secret).toEqual(A);
    expect(checkSecret(theirs.secret!)).toEqual({ ok: true });
    expect(type.tick(submitted.state, secretSeconds)).toEqual(over);
  });

  it("rejects a second submit", () => {
    const s = must(started(), { type: "submitSecret", guest: "g0", tiles: A }, 2_000);
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: B }, 3_000)).toEqual({ ok: false, reason: "you have already submitted" });
    expect(cipherView(s, "g0").secret).toEqual(A);
  });

  it("rejects an invalid secret, and a submit after the deadline", () => {
    const s = started();
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: [..."08+73=9^2"] }, 2_000)).toEqual({ ok: false, reason: "that secret isn't valid" });
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: "nope" as unknown as string[] }, 2_000)).toEqual({ ok: false, reason: "that secret isn't valid" });
    expect(apply(s, { type: "submitSecret", guest: "g0", tiles: A }, startedAt + secretSeconds)).toEqual({ ok: false, reason: "time is up" });
  });

  it("rejects a submit outside a match and from a stranger", () => {
    expect(apply(foyerWith(2), { type: "submitSecret", guest: "g0", tiles: A }, 0)).toEqual({ ok: false, reason: "the game hasn't started" });
    expect(apply(started(), { type: "submitSecret", guest: "zz", tiles: A }, 0)).toEqual({ ok: false, reason: "no such guest" });
  });

  it("never puts the opponent's secret in a guest's view", () => {
    const s = must(started(), { type: "submitSecret", guest: "g1", tiles: B }, 2_000);
    expect(JSON.stringify(viewFor(s, "g0"))).not.toContain(B.join(""));
    expect(JSON.stringify(viewFor(s, "g0"))).not.toContain(JSON.stringify(B));
  });

  it("leaks nothing of the opponent's secret", () => {
    expectNoLeak();
  });
});
