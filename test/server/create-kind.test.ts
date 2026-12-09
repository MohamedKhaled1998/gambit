import { describe, expect, it } from "vitest";
import { Client, createGameOverHttp } from "./helpers";

describe("creating a game over HTTP", () => {
  it("makes a Duel by default and a Salon when the Host names one, and tells the Host which", async () => {
    for (const [kind, expected, seats] of [[undefined, "duel", 2], ["salon", "salon", 8]] as const) {
      const grant = await createGameOverHttp("Ana", kind);
      const host = await Client.connect(grant.code, grant.token);
      await host.until(() => host.views().length > 0);
      expect(host.lastView()).toMatchObject({ kind: expected, seats });
    }
  });
});
