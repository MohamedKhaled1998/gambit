import { describe, expect, it } from "vitest";
import type { GuestView, ServerMessage } from "../../src/shared/types";
import { Client, startedGame } from "./helpers";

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

  it("has nothing for the Host to end early until a series runs: the Foyer and the end screen both refuse", async () => {
    const { guests } = await startedGame();
    const [host] = guests;
    host.client.send({ type: "action", id: "end", action: { type: "endGame" } });
    await host.client.until(() => host.client.errors().includes("the game has ended"));
  });
});
