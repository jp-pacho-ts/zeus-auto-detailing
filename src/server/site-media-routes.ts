import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { siteSpot, VIDEO_PART_BYTES as PART, type SiteSpot } from "@/lib/site-media";
import { rateLimit } from "./http";
import * as reads from "./site-media";
import type { SpotMeta } from "./site-media";

// The two public media routes (src/app/api/site-media). A spot URL is stable: it serves the published upload, or the file the
// site ships with when there is none, so a page never shows an empty box. Cached for a minute with an ETag; a revalidation is
// answered from the in-memory metadata. A gallery photo has its own id and is cached for a year.
export type SiteMediaDeps = {
  limit: (headers: Headers) => void;
  readSpotMeta: typeof reads.readSpotMeta;
  readItemMeta: typeof reads.readItemMeta;
  readMediaBytes: typeof reads.readMediaBytes;
};
const live: SiteMediaDeps = {
  limit: (headers) => rateLimit(headers, "site-media", 600),
  readSpotMeta: reads.readSpotMeta,
  readItemMeta: reads.readItemMeta,
  readMediaBytes: reads.readMediaBytes,
};

const SPOT_CACHE = "public, max-age=60, stale-while-revalidate=600";
const FILE_TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const plain = (status: number, extra: Record<string, string> = {}) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra } });

// The shipped fallback images, read once per process. Only registry paths are ever read.
const files = new Map<string, Promise<{ meta: SpotMeta; body: Buffer }>>();
function fallbackFile(spot: SiteSpot) {
  let file = files.get(spot.key);
  if (!file) {
    file = readFile(path.join(process.cwd(), "public", spot.fallback)).then((body) => ({
      body,
      meta: { id: "fallback", contentType: FILE_TYPES[path.extname(spot.fallback)], byteSize: body.length, contentHash: createHash("sha256").update(body).digest("hex"), width: null, height: null },
    }));
    file.catch(() => files.delete(spot.key));
    files.set(spot.key, file);
  }
  return file;
}

const notModified = (request: Request, meta: SpotMeta, cache: string) =>
  request.headers.get("If-None-Match") === `"${meta.contentHash}"`
    ? new Response(null, { status: 304, headers: { ETag: `"${meta.contentHash}"`, "Cache-Control": cache } })
    : null;

async function serve(request: Request, meta: SpotMeta, cache: "SPOT" | "ITEM", deps: SiteMediaDeps): Promise<Response> {
  const same = notModified(request, meta, cache === "SPOT" ? SPOT_CACHE : "public, max-age=31536000, immutable");
  if (same) return same;
  const asked = reads.parseRange(request.headers.get("Range"), meta.byteSize);
  if (asked === "UNSATISFIABLE") return plain(416, { "Content-Range": `bytes */${meta.byteSize}` });
  const options = { signal: request.signal };
  if (!asked && meta.byteSize > PART) return streamed(meta, cache, deps, options);
  // At most the one stored part the range starts in, so a 50 MB video is never held in memory for one request ("bytes=0-" is
  // how a browser opens a video). A shorter 206 is valid: the player asks for the next range.
  const range = asked && { start: asked.start, end: Math.min(asked.end, (Math.floor(asked.start / PART) + 1) * PART - 1) };
  const body = await deps.readMediaBytes(meta.id, "MAIN", range, options);
  return body ? reads.siteMediaResponse({ meta, body, range, cache }) : plain(404);
}

// A whole large upload without a Range header (a download, not a player): sent one stored part at a time.
async function streamed(meta: SpotMeta, cache: "SPOT" | "ITEM", deps: SiteMediaDeps, options: { signal: AbortSignal }): Promise<Response> {
  const first = await deps.readMediaBytes(meta.id, "MAIN", { start: 0, end: PART - 1 }, options);
  if (!first) return plain(404);
  let next = PART;
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => controller.enqueue(new Uint8Array(first)),
    async pull(controller) {
      if (next >= meta.byteSize) return controller.close();
      const part = await deps.readMediaBytes(meta.id, "MAIN", { start: next, end: Math.min(next + PART, meta.byteSize) - 1 }, options);
      if (!part) return controller.error(new Error("Site media part missing"));
      next += PART;
      controller.enqueue(new Uint8Array(part));
    },
  });
  return reads.siteMediaResponse({ meta, body, range: null, cache });
}

async function guarded(request: Request, deps: SiteMediaDeps, work: () => Promise<Response>): Promise<Response> {
  try {
    deps.limit(request.headers);
  } catch (error) {
    return (error as { code?: string }).code === "RATE_LIMITED" ? plain(429, { "Retry-After": "60" }) : plain(503, { "Retry-After": "10" });
  }
  try {
    return await work();
  } catch {
    return plain(503, { "Retry-After": "10" });
  }
}

export function handleSpotRequest(request: Request, key: string, deps: SiteMediaDeps = live): Promise<Response> {
  const spot = siteSpot(key);
  if (!spot) return Promise.resolve(plain(404));
  return guarded(request, deps, async () => {
    const meta = await deps.readSpotMeta(spot.key, { signal: request.signal });
    if (meta) return serve(request, meta, "SPOT", deps);
    if (!spot.fallback) return plain(404);
    if (spot.kind === "VIDEO") return new Response(null, { status: 307, headers: { Location: spot.fallback, "Cache-Control": "public, max-age=60" } });
    const file = await fallbackFile(spot);
    return notModified(request, file.meta, SPOT_CACHE) ?? reads.siteMediaResponse({ meta: file.meta, body: file.body, range: null, cache: "SPOT" });
  });
}

export function handleItemRequest(request: Request, id: string, deps: SiteMediaDeps = live): Promise<Response> {
  return guarded(request, deps, async () => {
    const meta = await deps.readItemMeta(id, { signal: request.signal });
    return meta ? serve(request, meta, "ITEM", deps) : plain(404);
  });
}
