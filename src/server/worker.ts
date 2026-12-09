import { routePartykitRequest } from "partyserver";
import { GAME_KINDS, type GameKind } from "../shared/types";
import { createGame } from "./create";

export { Game } from "./game-server";

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/games" && request.method === "POST") {
      const { name, kind } = (await request.json().catch(() => ({}))) as { name?: string; kind?: string };
      if (kind !== undefined && !(GAME_KINDS as readonly string[]).includes(kind)) return Response.json({ error: "no such kind of game" }, { status: 400 });
      const result = await createGame(env, String(name ?? ""), Math.random, (kind ?? "duel") as GameKind);
      return Response.json(result, { status: "error" in result ? 400 : 200 });
    }
    const routed = await routePartykitRequest(request, env);
    return routed ?? new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
