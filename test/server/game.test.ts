import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "cloudflare:workers";
import { abortAllDurableObjects, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { createGame } from "../../src/server/create";
import { CLOSE_WATCH_ONLY } from "../../src/shared/types";
import { Client, createGameOverHttp, endedGame, startedGame } from "./helpers";

describe("creating a game", () => {
  it("gives the Host an Invitation code and a seat", async () => {
    const grant = await createGameOverHttp("Ana");
    expect(grant.code).toMatch(/^[ACDEFGHJKMNPQRTUVWXY]{5}$/);
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    expect(host.lastView()).toMatchObject({ phase: "foyer", you: grant.guest, host: grant.guest });
  });

  it("tries another code when the code's Durable Object already holds a game", async () => {
    const first = await createGame(env, "Ana", () => 0);
    const again = await createGame(env, "Bo", sequence([0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5]));
    expect(first).toMatchObject({ code: "AAAAA" });
    expect(again).toMatchObject({ code: "NNNNN" });
  });
});

function sequence(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)]!;
}

describe("the Foyer over WebSockets", () => {
  it("shows an arriving guest to everyone without a reload", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    const guest = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await host.until(() => (host.lastView()?.guests.length ?? 0) === 2);
    expect(host.lastView()!.guests.map((g) => g.name)).toEqual(["Ana", "Bo"]);
    expect(guest.client.lastView()!.guests).toHaveLength(2);
  });

  it("starts only with exactly two guests, then closes the doors and refuses a late guest", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    expect(host.lastView()).toMatchObject({ canStart: false });
    host.send({ type: "action", id: "early", action: { type: "start" } });
    await host.until(() => host.errors().includes("need exactly 2 guests to start"));
    await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await host.until(() => (host.lastView()?.guests.length ?? 0) === 2);
    expect(host.lastView()).toMatchObject({ canStart: true });
    host.send({ type: "action", id: "s1", action: { type: "start" } });
    await host.until(() => host.lastView()?.phase === "match");
    const late = await Client.connect(grant.code);
    late.send({ type: "join", name: "Cy" });
    await late.until(() => late.errors().includes("doors are closed"));
    expect(late.lastView()).toBeUndefined();
  });

  it("tells a third guest no seat is free, and closes their socket so they can watch instead", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await host.until(() => (host.lastView()?.guests.length ?? 0) === 2);
    const third = await Client.connect(grant.code);
    third.send({ type: "join", name: "Cy" });
    await third.until(() => third.errors().includes("no seat is free"));
    await third.until(() => third.closed !== null);
    expect(third.closed!.code).toBe(CLOSE_WATCH_ONLY);
    expect(third.lastView()).toBeUndefined();
    expect(host.lastView()!.guests).toHaveLength(2);
  });

  it("lets only the Host remove a guest, and closes the removed guest's socket", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    bo.client.send({ type: "action", id: "r0", action: { type: "removeGuest", target: grant.guest } });
    await bo.client.until(() => bo.client.errors().includes("only the Host can do that"));
    host.send({ type: "action", id: "r1", action: { type: "removeGuest", target: bo.guest } });
    await bo.client.until(() => bo.client.closed !== null);
    await host.until(() => host.lastView()?.guests.length === 1);
    const back = await Client.connect(grant.code, bo.token);
    await back.until(() => back.closed !== null);
    expect(back.lastView()).toBeUndefined();
  });
});

describe("seats", () => {
  it("takes back the same seat from another tab and closes the old socket", async () => {
    const grant = await createGameOverHttp("Ana");
    const tab1 = await Client.connect(grant.code, grant.token);
    await tab1.until(() => tab1.views().length > 0);
    const tab2 = await Client.connect(grant.code, grant.token);
    await tab2.until(() => tab2.views().length > 0);
    await tab1.until(() => tab1.closed !== null);
    expect(tab1.closed!.code).toBe(4001);
    expect(tab2.lastView()).toMatchObject({ you: grant.guest });
  });

  it("gives no seat to a guest without a token, or with a wrong one", async () => {
    const grant = await createGameOverHttp("Ana");
    const anon = await Client.connect(grant.code);
    anon.send({ type: "action", id: "x", action: { type: "start" } });
    await anon.until(() => anon.errors().includes("no seat"));
    expect(anon.views()).toHaveLength(0);
    const wrong = await Client.connect(grant.code, "nope");
    await wrong.until(() => wrong.closed !== null);
    expect(wrong.views()).toHaveLength(0);
  });

  it("keeps the same guest across a reconnect with the token", async () => {
    const grant = await createGameOverHttp("Ana");
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    bo.client.ws.close();
    const again = await Client.connect(grant.code, bo.token);
    await again.until(() => again.views().length > 0);
    expect(again.lastView()).toMatchObject({ you: bo.guest });
    expect(again.lastView()!.guests).toHaveLength(2);
  });

  it("rejects a game that doesn't exist", async () => {
    const c = await Client.connect("ZZZZZ");
    await c.until(() => c.closed !== null);
    expect(c.errors()).toContain("no such game");
  });
});

describe("the loop", () => {
  it("applies an action with the same client id only once", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await host.until(() => host.lastView()?.guests.length === 2);
    host.send({ type: "action", id: "same", action: { type: "removeGuest", target: bo.guest } });
    await host.until(() => host.lastView()?.guests.length === 1);
    // The same id again, now aimed at a guest who is gone, is dropped without an error.
    host.send({ type: "action", id: "same", action: { type: "removeGuest", target: "nobody" } });
    host.send({ type: "action", id: "other", action: { type: "removeGuest", target: "nobody" } });
    await host.until(() => host.errors().includes("no such guest"));
    expect(host.errors().filter((e) => e === "no such guest")).toHaveLength(1);
  });

  it("sends a view again only when its hash changes", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await host.until(() => host.views().length === 2);
    // Bo's second tab runs the send loop again; Ana's view is unchanged, so she gets nothing new.
    const boTab2 = await Client.connect(grant.code, bo.token);
    await boTab2.until(() => boTab2.views().length > 0);
    await bo.client.until(() => bo.client.closed !== null);
    expect(host.views()).toHaveLength(2);
    expect(boTab2.views()).toHaveLength(1);
  });

  it("stamps every view with the server's build id", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    expect(host.views()[0]!.build).toBe("test-build");
  });

  it("reloads the state and seats from storage after the object is evicted", async () => {
    const grant = await createGameOverHttp("Ana");
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await abortAllDurableObjects();
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    expect(host.lastView()!.guests.map((g) => g.name)).toEqual(["Ana", "Bo"]);
    const boBack = await Client.connect(grant.code, bo.token);
    await boBack.until(() => boBack.views().length > 0);
    expect(boBack.lastView()).toMatchObject({ you: bo.guest });
    // A connection that came back from storage can still be taken over, and still acts.
    const boAgain = await Client.connect(grant.code, bo.token);
    await boBack.until(() => boBack.closed !== null);
    expect(boBack.closed!.code).toBe(4001);
    host.send({ type: "action", id: "after", action: { type: "removeGuest", target: bo.guest } });
    await host.until(() => host.lastView()?.guests.length === 1);
    await boAgain.until(() => boAgain.closed !== null);
  });

  it("refuses a tick sent by a client", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    host.send({ type: "action", id: "t", action: { type: "tick" } });
    await host.until(() => host.errors().includes("unknown action"));
  });
});

describe("the clock", () => {
  afterEach(() => vi.useRealTimers());

  it("keeps no alarm in the Foyer", async () => {
    const grant = await createGameOverHttp("Ana");
    const stub = env.Game.get(env.Game.idFromName(grant.code));
    expect(await runInDurableObject(stub, async (_i, state) => state.storage.getAlarm())).toBeNull();
  });

  it("deletes its storage 30 days after the end, by alarm", async () => {
    const game = await endedGame();
    const host = game.guests[0].client;
    const stub = env.Game.get(env.Game.idFromName(game.code));
    const alarm = () => runInDurableObject(stub, async (_, state) => state.storage.getAlarm());
    const endedAt = Date.now();
    // The alarm waits 30 days after the end.
    expect(await alarm()).toBeGreaterThanOrEqual(endedAt + 30 * 24 * 60 * 60_000 - 5000);
    const rows = () =>
      runInDurableObject(stub, async (_, state) =>
        ["game", "actions", "seats"].map((t) => (state.storage.sql.exec(`SELECT count(*) AS n FROM ${t}`).one() as { n: number }).n),
      );
    expect((await rows()).every((n) => n > 0)).toBe(true);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(endedAt + 30 * 24 * 60 * 60_000 + 10_000);
    await runDurableObjectAlarm(stub);
    expect(await rows()).toEqual([0, 0, 0]);
    expect(await alarm()).toBeNull();
    await host.until(() => host.closed !== null);
  });
});
