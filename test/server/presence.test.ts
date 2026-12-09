import { describe, expect, it } from "vitest";
import { Client, startedGame } from "./helpers";

type MatchView = { phase: "match"; guests: { id: string; disconnected: boolean }[]; match: { intro: { step: string; ready: number; of: number } | null } };
const view = (c: Client) => c.lastView() as unknown as MatchView;

describe("a guest whose socket closes mid-think-time", () => {
  it("drops out of the ready counter, shows as disconnected, and returns to their seat", async () => {
    const { code, guests } = await startedGame();
    const [host, bo] = guests;
    for (const g of guests) g.client.send({ type: "action", id: "skip", action: { type: "skipPrelude" } });
    await host.client.until(() => view(host.client).match.intro?.step === "think");
    expect(view(host.client).match.intro).toMatchObject({ ready: 0, of: 2 });

    bo.client.ws.close();
    await host.client.until(() => view(host.client).match.intro?.of === 1);
    expect(view(host.client).guests.find((g) => g.id === bo.guest)!.disconnected).toBe(true);

    const back = await Client.connect(code, bo.token);
    await back.until(() => back.lastView() !== undefined && view(back).match.intro?.of === 2);
    expect(view(back).guests.find((g) => g.id === bo.guest)!.disconnected).toBe(false);
    await host.client.until(() => view(host.client).match.intro?.of === 2);
  });

  it("ends think time once the guest who is here has acted", async () => {
    const { guests } = await startedGame();
    const [host, bo] = guests;
    for (const g of guests) g.client.send({ type: "action", id: "skip", action: { type: "skipPrelude" } });
    await host.client.until(() => view(host.client).match.intro?.step === "think");
    bo.client.ws.close();
    await host.client.until(() => view(host.client).match.intro?.of === 1);
    host.client.send({ type: "action", id: "ready", action: { type: "ready" } });
    await host.client.until(() => view(host.client).match.intro === null);
  });
});
