import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

/** A stand-in for the static assets: every file is the bytes 0, 1, 2 … 99. */
const FILE = Uint8Array.from({ length: 100 }, (_, i) => i);
const assets = {
  fetch: async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.pathname.includes("nope")) return new Response("not found", { status: 404 });
    return new Response(FILE, { headers: { "Content-Type": "video/mp4", ETag: '"v1"' } });
  },
};

async function get(path: string, headers: Record<string, string> = {}, method = "GET"): Promise<Response> {
  const { default: worker } = await import("../../src/server/worker");
  return worker.fetch(new Request(`https://example.com${path}`, { method, headers }), { ...env, ASSETS: assets } as unknown as Cloudflare.Env);
}

describe("serving explainer media", () => {
  it("answers a byte range with 206 and just those bytes, so a phone can seek the explainer video", async () => {
    const res = await get("/video/cipher.mp4", { Range: "bytes=10-19" });
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe("bytes 10-19/100");
    expect(res.headers.get("Content-Length")).toBe("10");
    expect(res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(res.headers.get("Content-Type")).toBe("video/mp4");
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it("serves an open-ended range to the end of the file, and a suffix range from its end", async () => {
    const open = await get("/narration/en/cipher.m4a", { Range: "bytes=95-" });
    expect(open.status).toBe(206);
    expect(open.headers.get("Content-Range")).toBe("bytes 95-99/100");
    expect([...new Uint8Array(await open.arrayBuffer())]).toEqual([95, 96, 97, 98, 99]);
    const suffix = await get("/video/cipher.mp4", { Range: "bytes=-3" });
    expect(suffix.headers.get("Content-Range")).toBe("bytes 97-99/100");
  });

  it("clamps a range that runs past the end of the file", async () => {
    const res = await get("/video/cipher.mp4", { Range: "bytes=90-1000" });
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe("bytes 90-99/100");
  });

  it("refuses a range that starts past the end with 416", async () => {
    const res = await get("/video/cipher.mp4", { Range: "bytes=100-" });
    expect(res.status).toBe(416);
    expect(res.headers.get("Content-Range")).toBe("bytes */100");
  });

  it("serves the whole file, saying it takes ranges, when none is asked for", async () => {
    const res = await get("/video/cipher.mp4");
    expect(res.status).toBe(200);
    expect(res.headers.get("Accept-Ranges")).toBe("bytes");
    expect((await res.arrayBuffer()).byteLength).toBe(100);
  });

  it("serves the whole file for a range it can't read, such as several ranges at once", async () => {
    const res = await get("/video/cipher.mp4", { Range: "bytes=0-1,5-6" });
    expect(res.status).toBe(200);
    expect((await res.arrayBuffer()).byteLength).toBe(100);
  });

  it("passes a missing file through untouched", async () => {
    const res = await get("/video/nope.mp4", { Range: "bytes=0-1" });
    expect(res.status).toBe(404);
  });
});
