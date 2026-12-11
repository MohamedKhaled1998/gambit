import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { vigil, type VigilState } from "../../src/engine/vigil/vigil";
import type { GameState, VigilDef } from "../../src/shared/types";
import { startedGame } from "./helpers";

const DEF = {
  id: "test-vigil", name: "Test Vigil", type: "vigil", kind: "duel", guestCounts: [2], rulesSummary: "", rulesCard: { goal: "", play: [], win: [], limits: [] }, explainer: { video: "vigil", durationSeconds: 48, script: { en: "Vigil." }, captions: { en: [{ startSeconds: 0, endSeconds: 48, text: "Vigil." }] } },
  thinkSeconds: { first: 90, later: 30 }, candleSeconds: 180, lots: 9, countdownSeconds: 1, resolutionSeconds: 0.5, pauseSeconds: { min: 2, max: 3 }, resultSeconds: 3,
} as unknown as VigilDef;

describe("A guest who drops while holding", () => {
  it("lets go, and bids the time until the server saw the socket close", async () => {
    const { code, guests } = await startedGame();
    const [host, bo] = guests;
    const stub = env.Game.get(env.Game.idFromName(code));
    const now = Date.now();
    await runInDurableObject(stub, async (_i, ctx) => {
      const row = ctx.storage.sql.exec("SELECT state FROM game WHERE id = 1").one() as { state: string };
      const game = JSON.parse(row.state) as GameState;
      const { state } = vigil.start(DEF, game.guests.map((g) => g.id), 5, now);
      for (const g of game.guests) state.holding[g.id] = true;
      game.match = { def: DEF, state, intro: null };
      game.deadline = state.deadline;
      ctx.storage.sql.exec("UPDATE game SET state = ? WHERE id = 1", JSON.stringify(game));
    });
    await new Promise((r) => setTimeout(r, 1500));
    bo.client.ws.close();
    await new Promise((r) => setTimeout(r, 300));
    const seen = Date.now();
    const after = await runInDurableObject(stub, async (_i, ctx) => {
      const row = ctx.storage.sql.exec("SELECT state FROM game WHERE id = 1").one() as { state: string };
      return (JSON.parse(row.state) as GameState).match!.state as VigilState;
    });
    expect(after.entered[bo.guest]).toBe(false);
    expect(after.entered[host.guest]).toBe(true);
    const held = 180_000 - after.candle[bo.guest]!;
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThanOrEqual(seen - after.burnFrom);
    expect(after.bids[bo.guest]).toBe(Math.floor(held / 500) * 500);
  });
});
