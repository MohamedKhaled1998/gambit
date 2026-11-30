import { describe, expect, it } from "vitest";
import type { GuestView } from "../../src/shared/types";
import { startedGame } from "./helpers";

describe("leaving over the socket", () => {
  it("forfeits the series to the opponent at once, and both guests see the end screen", async () => {
    const { guests } = await startedGame();
    const [host, bo] = guests;
    bo.client.send({ type: "action", id: "leave", action: { type: "leave" } });
    await Promise.all([host.client, bo.client].map((c) => c.until(() => c.lastView()?.phase === "ended")));
    const view = host.client.lastView() as Extract<GuestView, { phase: "ended" }>;
    expect(view.series).toMatchObject({ winner: host.guest, forfeitedBy: bo.guest });
  });

  it("applies a repeated action id once", async () => {
    const { guests } = await startedGame();
    const [host, bo] = guests;
    host.client.send({ type: "action", id: "rm", action: { type: "rematch" } });
    await host.client.until(() => host.client.errors().includes("the game hasn't ended"));
    bo.client.send({ type: "action", id: "leave", action: { type: "leave" } });
    bo.client.send({ type: "action", id: "leave", action: { type: "leave" } });
    await host.client.until(() => host.client.lastView()?.phase === "ended");
    expect(bo.client.errors()).not.toContain("the game has ended");
  });
});
