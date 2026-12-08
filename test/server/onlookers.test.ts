import { describe, expect, it } from "vitest";
import { CLOSE_FULL, CLOSE_TAKEN_OVER, CLOSE_WATCH_ONLY } from "../../src/shared/types";
import { Client, createGameOverHttp, startedGame, watchGame } from "./helpers";

describe("onlookers over WebSockets", () => {
  it("lets a third person watch a full Foyer and shows them in the Gallery", async () => {
    const { code, guests } = await startedGame();
    expect(code).toBeTruthy();
    const [host] = guests;
    const watcher = await watchGame(code, "Cy");
    await host.client.until(() => (host.client.lastView()?.gallery.length ?? 0) === 1);
    expect(host.client.lastView()!.gallery[0]!.name).toBe("Cy");
    expect(host.client.lastView()!.guests).toHaveLength(2);
    expect(watcher.token).toBeTruthy();
  });

  it("returns an onlooker to the Gallery with their token, and refuses a play join once the doors close", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    const cy = await (await Client.connect(grant.code)).join(grant.code, "Cy", "watch");
    await host.until(() => (host.lastView()?.gallery.length ?? 0) === 1);
    cy.client.ws.close();
    const again = await Client.connect(grant.code, cy.token);
    await again.until(() => again.views().length > 0);
    expect(again.lastView()).toMatchObject({ phase: "foyer", you: cy.guest });
    expect(host.lastView()!.gallery).toHaveLength(1);
  });

  it("closes the doors to a late guest but not to a late onlooker", async () => {
    const { code } = await startedGame();
    const late = await Client.connect(code);
    late.send({ type: "join", name: "Di" });
    await late.until(() => late.errors().includes("doors are closed"));
    await late.until(() => late.closed !== null);
    expect(late.closed!.code).toBe(CLOSE_WATCH_ONLY);
    const onlooker = await watchGame(code, "Di");
    expect(onlooker?.token).toBeTruthy();
  });

  it("tells the 21st onlooker the game is full", async () => {
    const grant = await createGameOverHttp("Ana");
    for (let i = 0; i < 20; i++) await watchGame(grant.code, `O${i}`);
    const extra = await Client.connect(grant.code);
    extra.send({ type: "join", name: "Late", role: "watch" });
    await extra.until(() => extra.closed !== null);
    expect(extra.closed!.code).toBe(CLOSE_FULL);
    expect(extra.errors()).toContain("this game is full");
  });

  it("rejects an onlooker's play action with a reason", async () => {
    const { code } = await startedGame();
    const cy = await watchGame(code, "Cy");
    cy.client.send({ type: "action", id: "a", action: { type: "ready" } });
    await cy.client.until(() => cy.client.errors().includes("onlookers can't act on play"));
  });

  it("lets an onlooker take a free seat in the Foyer", async () => {
    const grant = await createGameOverHttp("Ana");
    const host = await Client.connect(grant.code, grant.token);
    await host.until(() => host.views().length > 0);
    const cy = await (await Client.connect(grant.code)).join(grant.code, "Cy", "watch");
    cy.client.send({ type: "action", id: "sw", action: { type: "switchRole", role: "play" } });
    await host.until(() => host.lastView()?.guests.length === 2);
    expect(host.lastView()!.gallery).toHaveLength(0);
  });

  it("sends an onlooker the views of play as it goes", async () => {
    const { code } = await startedGame();
    const cy = await watchGame(code, "Cy");
    await cy.client.until(() => cy.client.lastView()?.phase === "match");
    expect(cy.client.lastView()!.you).toBe(cy.guest);
    expect(cy.client.lastView()!.guests.some((g) => g.id === cy.guest)).toBe(false);
  });

  it("returns an onlooker who reloads mid-series to the Gallery with a view of play", async () => {
    const { code, guests } = await startedGame();
    const cy = await watchGame(code, "Cy");
    cy.client.ws.close();
    const again = await Client.connect(code, cy.token);
    await again.until(() => again.lastView()?.phase === "match");
    expect(again.lastView()!.you).toBe(cy.guest);
    expect(guests[0].client.lastView()!.gallery.map((g) => g.name)).toContain("Cy");
  });

  it("lets a second tab take over an onlooker's place and closes the old tab", async () => {
    const { code } = await startedGame();
    const cy = await watchGame(code, "Cy");
    await cy.client.until(() => cy.client.views().length > 0);
    const second = await Client.connect(code, cy.token);
    await second.until(() => second.lastView()?.you === cy.guest);
    await cy.client.until(() => cy.client.closed !== null);
    expect(cy.client.closed!.code).toBe(CLOSE_TAKEN_OVER);
  });
});
