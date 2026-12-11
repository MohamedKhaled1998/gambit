import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "cloudflare:workers";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { CLOSE_NO_SEAT, CLOSE_REMOVED, type GuestView, type ServerMessage } from "../../src/shared/types";
import { Client, createGameOverHttp, endedGame, startedGame, watchGame } from "./helpers";

const rejoinOf = (c: Client) => c.messages.find((m): m is Extract<ServerMessage, { type: "rejoin" }> => m.type === "rejoin");

describe("a re-join link", () => {
  it("gives a guest a fresh seat token and invalidates the old one", async () => {
    const { code, guests } = await startedGame();
    const [host, bo] = guests;
    host.client.send({ type: "action", id: "rj", action: { type: "rejoinLink", target: bo.guest } });
    await host.client.until(() => !!rejoinOf(host.client));
    const fresh = rejoinOf(host.client)!;
    expect(fresh.guest).toBe(bo.guest);
    expect(fresh.token).not.toBe(bo.token);

    const old = await Client.connect(code, bo.token);
    await old.until(() => old.closed !== null);
    expect(old.closed!.code).toBe(4002);

    const back = await Client.connect(code, fresh.token);
    await back.until(() => back.views().length > 0);
    expect(back.lastView()).toMatchObject({ you: bo.guest });
  });

  it("is the Host's alone", async () => {
    const { guests } = await startedGame();
    const [host, bo] = guests;
    bo.client.send({ type: "action", id: "rj", action: { type: "rejoinLink", target: host.guest } });
    await bo.client.until(() => bo.client.errors().includes("only the Host can do that"));
    expect(rejoinOf(bo.client)).toBeUndefined();
  });
});

describe("absence over the socket", () => {
  it("marks a guest whose socket closed as disconnected, and clears it when they return", async () => {
    const { code, guests } = await startedGame();
    const [host, bo] = guests;
    const flag = () => (host.client.lastView() as GuestView).guests.find((g) => g.id === bo.guest)!.disconnected;
    expect(flag()).toBe(false);
    bo.client.ws.close();
    await host.client.until(() => flag());
    const back = await Client.connect(code, bo.token);
    await host.client.until(() => !flag());
    back.ws.close();
  });

  it("refuses to end a game that has already ended", async () => {
    const { guests } = await endedGame();
    const [host] = guests;
    host.client.send({ type: "action", id: "end-again", action: { type: "endGame" } });
    await host.client.until(() => host.client.errors().includes("the game has ended"));
  });

  it("lets the Host end a live game early with no winner for guests and onlookers", async () => {
    const { code, guests } = await startedGame();
    const [host, bo] = guests;
    const cy = await watchGame(code, "Cy");
    await cy.client.until(() => cy.client.lastView()?.phase === "match");
    host.client.send({ type: "action", id: "end-live", action: { type: "endGame" } });
    await Promise.all([host.client, bo.client, cy.client].map((c) => c.until(() => c.lastView()?.phase === "ended")));
    for (const c of [host.client, bo.client, cy.client]) {
      expect(c.lastView()).toMatchObject({ phase: "ended", cancelled: false, match: null, series: { winner: null, forfeitedBy: null } });
    }
  });
});

describe("cancelling or leaving the Foyer over WebSockets", () => {
  it("broadcasts Foyer cancellation to the Host, guests, and onlookers, schedules deletion, and refuses late joiners", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    const cy = await watchGame(grant.code, "Cy");
    await cy.client.until(() => cy.client.lastView()?.phase === "foyer");

    bo.client.send({ type: "action", id: "c0", action: { type: "cancelGame" } });
    await bo.client.until(() => bo.client.errors().includes("only the Host can do that"));

    host.send({ type: "action", id: "c1", action: { type: "cancelGame" } });
    await Promise.all([host, bo.client, cy.client].map((c) => c.until(() => c.lastView()?.phase === "ended")));
    for (const c of [host, bo.client, cy.client]) {
      expect(c.lastView()).toMatchObject({ phase: "ended", cancelled: true, series: null, match: null, oneMore: null });
    }

    const stub = env.Game.get(env.Game.idFromName(grant.code));
    const alarm = await runInDurableObject(stub, async (_i, state) => state.storage.getAlarm());
    expect(alarm).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60_000);

    const late = await Client.connect(grant.code);
    late.send({ type: "join", name: "Di" });
    await late.until(() => late.errors().includes("the game has ended"));
    await late.until(() => late.closed !== null);
    expect(late.closed!.code).toBe(CLOSE_NO_SEAT);

    const lateWatch = await Client.connect(grant.code);
    lateWatch.send({ type: "join", name: "Eve", role: "watch" });
    await lateWatch.until(() => lateWatch.errors().includes("the game has ended"));
    await lateWatch.until(() => lateWatch.closed !== null);
    expect(lateWatch.closed!.code).toBe(CLOSE_NO_SEAT);
  });

  it("lets a non-Host guest leave the Foyer, closes their socket, invalidates their token, and frees the seat", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    const bo = await (await Client.connect(grant.code)).join(grant.code, "Bo");
    await host.until(() => host.lastView()?.guests.length === 2);

    host.send({ type: "action", id: "hl", action: { type: "leave" } });
    await host.until(() => host.errors().includes("the Host cancels the game in the Foyer"));

    bo.client.send({ type: "action", id: "bl", action: { type: "leave" } });
    await bo.client.until(() => bo.client.closed !== null);
    expect(bo.client.closed!.code).toBe(CLOSE_REMOVED);
    await host.until(() => host.lastView()?.guests.length === 1);

    const old = await Client.connect(grant.code, bo.token);
    await old.until(() => old.closed !== null);
    expect(old.closed!.code).toBe(CLOSE_NO_SEAT);

    const di = await (await Client.connect(grant.code)).join(grant.code, "Di");
    await host.until(() => host.lastView()?.guests.length === 2);
    expect(di.client.lastView()!.guests.map((g) => g.name)).toEqual(["Ana", "Di"]);
  });
});

describe("pausing and resuming over WebSockets", () => {
  afterEach(() => vi.useRealTimers());

  it("cancels the Durable Object alarm when the Host pauses, blocks play, and reschedules accurately on resume", async () => {
    const { code, guests } = await startedGame();
    const [host, bo] = guests;
    const cy = await watchGame(code, "Cy");
    await cy.client.until(() => cy.client.lastView()?.phase === "match");
    const stub = env.Game.get(env.Game.idFromName(code));
    const alarm = () => runInDurableObject(stub, async (_i, state) => state.storage.getAlarm());

    const beforeDeadline = (host.client.lastView() as Extract<GuestView, { phase: "match" }>).match.intro!.deadline;
    expect(await alarm()).toBe(beforeDeadline);

    // Non-Host cannot pause.
    bo.client.send({ type: "action", id: "p-no", action: { type: "pause" } });
    await bo.client.until(() => bo.client.errors().includes("only the Host can do that"));

    // Host pauses: everyone sees paused, and the alarm is deleted.
    vi.useFakeTimers({ toFake: ["Date"] });
    const pausedAt = Date.now() + 2_000;
    vi.setSystemTime(pausedAt);
    host.client.send({ type: "action", id: "p1", action: { type: "pause" } });
    await Promise.all([host.client, bo.client, cy.client].map((c) => c.until(() => c.lastView()?.paused !== null)));
    for (const c of [host.client, bo.client, cy.client]) {
      expect(c.lastView()!.paused).toEqual({ at: pausedAt });
    }
    expect(await alarm()).toBeNull();

    // Gameplay actions are rejected while paused.
    bo.client.send({ type: "action", id: "skip-paused", action: { type: "skipPrelude" } });
    await bo.client.until(() => bo.client.errors().includes("the game is paused"));

    // Host resumes 30 seconds later: alarm is rescheduled to now + remainingMs and advances on alarm.
    const remainingMs = beforeDeadline - pausedAt;
    const resumedAt = pausedAt + 30_000;
    vi.setSystemTime(resumedAt);
    host.client.send({ type: "action", id: "r1", action: { type: "resume" } });
    await Promise.all([host.client, bo.client, cy.client].map((c) => c.until(() => c.lastView()?.paused === null)));

    const resumedView = host.client.lastView() as Extract<GuestView, { phase: "match" }>;
    const expectedDeadline = resumedAt + remainingMs;
    expect(resumedView.match.intro!.deadline).toBe(expectedDeadline);
    expect(await alarm()).toBe(expectedDeadline);

    vi.setSystemTime(expectedDeadline);
    await runDurableObjectAlarm(stub);
    await host.client.until(() => (host.client.lastView() as Extract<GuestView, { phase: "match" }>).match.intro?.step === "think");
    expect((bo.client.lastView() as Extract<GuestView, { phase: "match" }>).match.intro?.step).toBe("think");
  });
});
