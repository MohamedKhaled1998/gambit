/**
 * Byte ranges for the explainer's video and voiceover. Workers static assets answer a `Range` request with `200` and the whole
 * file, so a browser can't seek it: the synced explainer then snaps back to the start on every correction, and Safari may not
 * play the video at all. These paths run through the Worker, which slices the asset into a `206 Partial Content`.
 */

/** The paths served here rather than straight from static assets. */
export const RANGED_PATHS = ["/video/", "/narration/"] as const;

export const isRangedPath = (pathname: string): boolean => RANGED_PATHS.some((p) => pathname.startsWith(p));

/** `bytes=a-b`, `bytes=a-` or `bytes=-n` against a file of `size` bytes: the inclusive span, "unsatisfiable", or null to serve it whole. */
function parseRange(header: string, size: number): { start: number; end: number } | "unsatisfiable" | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  if (m[1] === "") {
    const suffix = Number(m[2]);
    if (suffix === 0) return "unsatisfiable";
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start >= size) return "unsatisfiable";
  if (end < start) return null;
  return { start, end };
}

/** Fetches the asset and answers the request's byte range, or the whole file saying it takes ranges. */
export async function serveRanged(request: Request, assets: Fetcher): Promise<Response> {
  const headers = new Headers(request.headers);
  const range = headers.get("Range");
  headers.delete("Range");
  const res = await assets.fetch(new Request(request.url, { method: request.method, headers }));
  if (res.status !== 200 || !res.body) return res;
  const out = new Headers(res.headers);
  out.set("Accept-Ranges", "bytes");
  if (!range) return new Response(res.body, { status: 200, headers: out });
  const bytes = new Uint8Array(await res.arrayBuffer());
  const span = parseRange(range, bytes.byteLength);
  if (span === null) {
    out.set("Content-Length", String(bytes.byteLength));
    return new Response(request.method === "HEAD" ? null : bytes, { status: 200, headers: out });
  }
  if (span === "unsatisfiable") {
    out.delete("Content-Length");
    out.set("Content-Range", `bytes */${bytes.byteLength}`);
    return new Response(null, { status: 416, headers: out });
  }
  const part = bytes.subarray(span.start, span.end + 1);
  out.set("Content-Range", `bytes ${span.start}-${span.end}/${bytes.byteLength}`);
  out.set("Content-Length", String(part.byteLength));
  return new Response(request.method === "HEAD" ? null : part, { status: 206, headers: out });
}
