import { describe, expect, it } from "vitest";
import { Client, createGameOverHttp, startedGame } from "./helpers";

describe("creating a game over HTTP", () => {
  it("makes a Duel by default and a Salon when the Host names one, and tells the Host which", async () => {
    for (const [kind, expected, seats] of [[undefined, "duel", 2], ["salon", "salon", 8]] as const) {
      const grant = await createGameOverHttp("Ana", kind);
      const host = await Client.connect(grant.code, grant.token);
      await host.until(() => host.views().length > 0);
      expect(host.lastView()).toMatchObject({ kind: expected, seats });
    }
  });

  it("sets the room speaker language from the Host's device language, English when absent or unknown", async () => {
    for (const [sent, expected] of [["ar", "ar"], [undefined, "en"], ["fr", "en"]] as const) {
      const grant = await createGameOverHttp("Ana", undefined, sent);
      const host = await Client.connect(grant.code, grant.token);
      await host.until(() => host.views().length > 0);
      expect(host.lastView()).toMatchObject({ roomLanguage: expected });
    }
  });

  it("carries the Host's room language change to every guest's view over the socket, and rejects a guest's", async () => {
    const { guests } = await startedGame();
    const [host, bo] = guests;
    bo.client.send({ type: "action", id: "rl0", action: { type: "setRoomLanguage", language: "ar" } });
    await bo.client.until(() => bo.client.errors().includes("only the Host can do that"));
    host.client.send({ type: "action", id: "rl1", action: { type: "setRoomLanguage", language: "ar" } });
    await bo.client.until(() => bo.client.lastView()?.roomLanguage === "ar");
  });
});
