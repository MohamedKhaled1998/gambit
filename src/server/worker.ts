import { routePartykitRequest } from "partyserver";
import { GAME_KINDS, LOCALES, type GameKind, type Locale } from "../shared/types";
import { createGame } from "./create";
import { isRangedPath, serveRanged } from "./media-ranges";

export { Game } from "./game-server";

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/games" && request.method === "POST") {
      const { name, kind, roomLanguage } = (await request.json().catch(() => ({}))) as { name?: string; kind?: string; roomLanguage?: string };
      if (kind !== undefined && !(GAME_KINDS as readonly string[]).includes(kind)) return Response.json({ error: "no such kind of game" }, { status: 400 });
      // The Host's device language becomes the room speaker language; absent or unknown means English.
      const language: Locale = (LOCALES as readonly string[]).includes(roomLanguage ?? "") ? (roomLanguage as Locale) : "en";
      const result = await createGame(env, String(name ?? ""), Math.random, (kind ?? "duel") as GameKind, language);
      return Response.json(result, { status: "error" in result ? 400 : 200 });
    }
    if (isRangedPath(url.pathname) && (request.method === "GET" || request.method === "HEAD")) return serveRanged(request, env.ASSETS);
    const routed = await routePartykitRequest(request, env);
    return routed ?? new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
