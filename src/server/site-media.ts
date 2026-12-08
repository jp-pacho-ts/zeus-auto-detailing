import "server-only";
import type { WebsiteCopy } from "@/lib/website-copy";
import type { SiteReview } from "@/lib/site-reviews";
import type { PrismaClient } from "@prisma/client";
import { AdminIdSchema } from "@/lib/admin-validation";
import { itemSrc, setSpotVersions, siteSpot, type SiteGalleryItem } from "@/lib/site-media";
import { createSemaphore } from "./auth/semaphore";
import { prisma } from "./db";

// Public reads of the website's uploaded images and videos (20261205000000_site_media). No session: the pages are public. Only
// published (ready) rows are ever read. Reads are read-only, time-boxed and on their own small permit, as for service photos, so a
// page of images cannot starve booking reads. Spot metadata is kept in this process for 30 s (and dropped at once when an admin
// changes the spot here), so the stable spot URL can answer "still the same?" without touching the database.
export const SITE_MEDIA_READ_POLICY = { statementTimeoutMs: 2000, permit: { maxActive: 2, maxQueued: 40, maxWaitMs: 3000 }, metaTtlMs: 30_000 } as const;
const PART_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(["image/webp", "image/png", "image/jpeg", "video/mp4"]);
const permit = createSemaphore(SITE_MEDIA_READ_POLICY.permit);

export type SpotMeta = { id: string; contentType: string; byteSize: number; contentHash: string; width: number | null; height: number | null };
export type GalleryItem = SiteGalleryItem;
export type Range = { start: number; end: number };
type ReadOptions = { db?: PrismaClient; signal?: AbortSignal };
type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

async function readOnly<T>(options: ReadOptions, work: (tx: Tx) => Promise<T>): Promise<T> {
  const release = await permit.acquire(options.signal);
  try {
    return await (options.db ?? prisma).$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('statement_timeout', ${String(SITE_MEDIA_READ_POLICY.statementTimeoutMs)}, true), set_config('transaction_read_only', 'on', true)`;
      return work(tx);
    });
  } finally {
    release();
  }
}

// One "bytes=a-b", "bytes=a-" or "bytes=-n". null: no usable range (send the whole file); several ranges are not served as parts.
export function parseRange(header: string | null, size: number): Range | null | "UNSATISFIABLE" {
  const m = header ? /^bytes=(\d*)-(\d*)$/.exec(header) : null;
  if (!m || (m[1] === "" && m[2] === "")) return null;
  if (m[1] === "") {
    const n = Number(m[2]);
    return n === 0 || size === 0 ? "UNSATISFIABLE" : { start: Math.max(0, size - n), end: size - 1 };
  }
  const start = Number(m[1]), end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  return start >= size || end < start ? "UNSATISFIABLE" : { start, end };
}

// One per process (globalThis): Next can load this module more than once (a page, the picture route and the admin route each
// with a copy), and an admin change must drop what all of them read.
const shared = globalThis as unknown as {
  zeusSpotMeta?: Map<string, { meta: SpotMeta | null; at: number }>;
  zeusSpotVersions?: { versions: Record<string, string>; at: number } | null;
};
const metaCache = (shared.zeusSpotMeta ??= new Map());
// Drops one spot's cached metadata, or all of it, and the cached spot versions.
export function invalidateSiteMedia(slot?: string): void {
  if (slot === undefined) metaCache.clear();
  else metaCache.delete(slot);
  shared.zeusSpotVersions = null;
}

// CEO 2026-12-06: each published spot upload's version (the first 12 hex of its content hash) for the pages' picture URLs
// (spotSrc's ?v=), so a new photo or crop is a new URL that no cache has kept. Same 30 s cache as the metadata.
export async function readSpotVersions(options: ReadOptions = {}): Promise<Record<string, string>> {
  const cached = shared.zeusSpotVersions;
  if (cached && Date.now() - cached.at < SITE_MEDIA_READ_POLICY.metaTtlMs) return cached.versions;
  const rows = await readOnly(options, (tx) => tx.$queryRawUnsafe<{ slot: string; version: string }[]>(
    `SELECT slot, left("contentHash", 12) AS version FROM site_media WHERE ready AND position IS NULL`));
  const versions = Object.fromEntries(rows.filter((r) => siteSpot(r.slot)).map((r) => [r.slot, r.version]));
  shared.zeusSpotVersions = { versions, at: Date.now() };
  return versions;
}

// A public page calls this before it renders, then renders <SpotVersions versions={...} /> first: its server components and its
// client components then build the same picture URLs. A failed read keeps the plain URLs (the pictures still show).
export async function loadSpotVersions(): Promise<Record<string, string>> {
  const versions = await readSpotVersions().catch(() => ({}));
  setSpotVersions(versions);
  return versions;
}

export function readSiteReviews(options: ReadOptions = {}): Promise<SiteReview[]> {
  return readOnly(options, (tx) => tx.$queryRaw<SiteReview[]>`SELECT id::text, slot, reviewer, service, quote FROM site_reviews ORDER BY created_at, slot, id`);
}

export async function loadWebsiteCopy(): Promise<WebsiteCopy> {
  try {
    const rows = await readOnly({}, (tx) => tx.$queryRaw<{ key: string; value: string }[]>`SELECT key, value FROM website_copy`);
    return Object.fromEntries(rows.map(({ key, value }) => [key, value]));
  } catch {
    return {};
  }
}

const META_COLUMNS = `id, "contentType", "byteSize", "contentHash", width, height`;

export async function readSpotMeta(key: string, options: ReadOptions = {}): Promise<SpotMeta | null> {
  if (!siteSpot(key)) return null;
  const cached = metaCache.get(key);
  if (cached && Date.now() - cached.at < SITE_MEDIA_READ_POLICY.metaTtlMs) return cached.meta;
  const rows = await readOnly(options, (tx) => tx.$queryRawUnsafe<SpotMeta[]>(
    `SELECT ${META_COLUMNS} FROM site_media WHERE slot = $1 AND ready AND position IS NULL`, key));
  const meta = rows[0] ?? null;
  metaCache.set(key, { meta, at: Date.now() });
  return meta;
}

// A published gallery photo by id; anything else (a spot upload, a pending row, a malformed id) is null.
export async function readItemMeta(rawId: string, options: ReadOptions = {}): Promise<SpotMeta | null> {
  const id = AdminIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const rows = await readOnly(options, (tx) => tx.$queryRawUnsafe<SpotMeta[]>(
    `SELECT ${META_COLUMNS} FROM site_media WHERE id = $1 AND ready AND slot LIKE 'gallery.%'`, id.data));
  return rows[0] ?? null;
}

// The bytes of a published upload, or just the parts that hold `range`. null when there is no such published upload.
export async function readMediaBytes(rawId: string, variant: "MAIN" | "ORIGINAL", range: Range | null, options: ReadOptions = {}): Promise<Buffer | null> {
  const id = AdminIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const first = range ? Math.floor(range.start / PART_BYTES) : 0, last = range ? Math.floor(range.end / PART_BYTES) : 12;
  const rows = await readOnly(options, (tx) => tx.$queryRaw<{ data: Uint8Array }[]>`
    SELECT p.data FROM site_media_parts p JOIN site_media m ON m.id = p."mediaId"
     WHERE p."mediaId" = ${id.data} AND p.variant = ${variant} AND m.ready AND p.part BETWEEN ${first}::integer AND ${last}::integer
     ORDER BY p.part`);
  if (rows.length === 0) return null;
  const all = Buffer.concat(rows.map((r) => Buffer.from(r.data)));
  return range ? all.subarray(range.start - first * PART_BYTES, range.end - first * PART_BYTES + 1) : all;
}

export async function listGallery(key: string, options: ReadOptions = {}): Promise<GalleryItem[]> {
  const rows = await readOnly(options, (tx) => tx.$queryRaw<Omit<GalleryItem, "src">[]>`
    SELECT id, alt, caption, width, height FROM site_media WHERE slot = ${key} AND ready ORDER BY position`);
  return rows.map((r) => ({ id: r.id, src: itemSrc(r.id), alt: r.alt, caption: r.caption, width: r.width, height: r.height }));
}

// Bytes held by every upload, published or pending, originals included: what the admin page shows as storage used.
export async function readStorageUsed(options: ReadOptions = {}): Promise<number> {
  const rows = await readOnly(options, (tx) => tx.$queryRaw<{ n: bigint | null }[]>`
    SELECT sum("byteSize" + COALESCE("originalSize", 0)) AS n FROM site_media`);
  return Number(rows[0]?.n ?? 0);
}

// A fixed, server-derived type; inline; never sniffed, framed into another origin or allowed to run anything.
export function siteMediaResponse({ meta, body, range, cache }: { meta: SpotMeta; body: Buffer | ReadableStream<Uint8Array>; range: Range | null; cache: "SPOT" | "ITEM" }): Response {
  if (!TYPES.has(meta.contentType)) throw new Error("Unexpected site media content type");
  return new Response(body instanceof ReadableStream ? body : new Uint8Array(body), {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": meta.contentType,
      "Content-Length": String(body instanceof ReadableStream ? meta.byteSize : body.byteLength),
      ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${meta.byteSize}` } : {}),
      "Accept-Ranges": "bytes",
      ETag: `"${meta.contentHash}"`,
      "Content-Disposition": "inline",
      "Cache-Control": cache === "ITEM" ? "public, max-age=31536000, immutable" : "public, max-age=60, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
    },
  });
}
