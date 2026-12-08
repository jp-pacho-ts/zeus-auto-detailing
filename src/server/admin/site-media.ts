import "server-only";
import { z } from "zod";
import { MAX_WEBSITE_TEXT, websiteCopyField } from "@/lib/website-copy";
import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { withStaffDb, type StaffTx } from "@/server/auth/db-admission";
import { assertStaff, getStaffSessionFromRequest } from "@/server/auth/guards";
import { ADMIN_RESPONSE_HEADERS, checkSameOrigin } from "@/server/auth/http";
import { asStaffAuthError } from "@/server/auth/errors";
import { createSemaphore } from "@/server/auth/semaphore";
import { inspectDepositImage, MAX_PROOF_BYTES } from "@/server/deposit-image";
import { inspectMp4 } from "@/server/mp4-inspect";
import { invalidateSiteMedia } from "@/server/site-media";
import { AdminIdSchema, SiteGalleryOrderSchema, SiteImageUploadSchema, SiteMediaMetaSchema, SiteReviewSchema, SiteVideoStartSchema } from "@/lib/admin-validation";
import { itemSrc, MAX_GALLERY_ITEMS, MAX_VIDEO_BYTES, SITE_GALLERIES, SITE_SPOTS, siteGallery, siteSpot, spotSrc, VIDEO_PART_BYTES } from "@/lib/site-media";
import type { SiteReview } from "@/lib/site-reviews";
import type { AdminError, AdminSiteMedia, AdminSiteMediaCrop } from "@/types/admin-contracts";
import { authorize, parse, type AdminOptions, type StaffActor } from "./context";
import { proofImageResponse } from "./deposit";
import { AdminServiceError, fieldError } from "./errors";
import { StaffAuthError } from "@/server/auth/errors";

// Website media CMS (20261205000000_site_media): the photos of the public pages' spots and galleries. ADMIN only here
// (SETTINGS_*); every write is an admin_site_media_* database function, which repeats the check. Both copies of an upload, the
// cropped image and the uncropped original, pass the deposit-proof inspection: the type comes from the bytes and the stored copy
// is rebuilt without camera metadata. The browser shrinks and crops; the server only checks.
const MAX_IMAGE_BASE64 = Math.ceil(MAX_PROOF_BYTES / 3) * 4;
// The JSON body of an image upload: the cropped image and the original, both base64, plus the spot, crop and text.
export const MAX_SITE_IMAGE_BODY_BYTES = 2 * MAX_IMAGE_BASE64 + 4096;
const TOO_BIG = "Use a photo of 5 MB or less after resizing.";

function mapSiteMediaDbError(error: unknown): never {
  const text = error instanceof Error ? error.message : "";
  if (text.includes("ZT001")) throw new AdminServiceError("NOT_FOUND", "That upload no longer exists. Reload and try again.");
  if (text.includes("ZT003")) throw new AdminServiceError("NOT_ALLOWED", `A gallery can have at most ${MAX_GALLERY_ITEMS} photos. Remove one first.`);
  if (text.includes("ZT004")) throw new AdminServiceError("FORBIDDEN");
  if (text.includes("ZT006")) throw new AdminServiceError("VALIDATION_ERROR");
  throw error;
}

function siteMediaWrite<T>(options: AdminOptions, work: (tx: StaffTx) => Promise<T>): Promise<T> {
  return withStaffDb("STAFF_MUTATION", async (tx) => { try { return await work(tx); } catch (error) { mapSiteMediaDbError(error); } }, { access: "write", db: options.db, signal: options.signal });
}

// Writes one variant's bytes in the fixed 4 MiB parts the database checks.
async function putParts(tx: StaffTx, actor: StaffActor, id: string, variant: "MAIN" | "ORIGINAL", data: Uint8Array): Promise<void> {
  for (let part = 0; part * VIDEO_PART_BYTES < data.length; part++) {
    const piece = data.subarray(part * VIDEO_PART_BYTES, (part + 1) * VIDEO_PART_BYTES);
    await tx.$executeRaw`SELECT admin_site_media_put_part(${actor.staffId}, ${id}, ${variant}, ${part}::integer, ${Buffer.from(piece)}::bytea)`;
  }
}

type Row = { id: string; slot: string; position: number | null; alt: string | null; caption: string | null; width: number | null; height: number | null; contentHash: string; originalSize: number | null; crop: AdminSiteMediaCrop | null };

export async function getSiteMediaOverview(actor: StaffActor, options: AdminOptions = {}): Promise<AdminSiteMedia> {
  authorize(actor, "SETTINGS_READ");
  const { rows, total, reviews, copy } = await withStaffDb("STAFF_READ", async (tx) => ({
    rows: await tx.$queryRaw<Row[]>`
      SELECT id, slot, position, alt, caption, width, height, "contentHash", "originalSize", crop FROM site_media WHERE ready ORDER BY slot, position`,
    copy: await tx.$queryRaw<{ key: string; value: string }[]>`SELECT key, value FROM website_copy`,
    reviews: await tx.$queryRaw<SiteReview[]>`SELECT id::text, slot, reviewer, service, quote FROM site_reviews ORDER BY created_at, slot, id`,
    total: (await tx.$queryRaw<{ n: bigint | null }[]>`SELECT sum("byteSize" + COALESCE("originalSize", 0)) AS n FROM site_media`)[0]?.n ?? null,
  }), { access: "read", db: options.db, signal: options.signal });
  const bySlot = new Map<string, Row[]>();
  for (const r of rows) bySlot.set(r.slot, [...(bySlot.get(r.slot) ?? []), r]);
  return {
    copy: Object.fromEntries(copy.map(({ key, value }) => [key, value])),
    reviews,
    storageBytes: Number(total ?? 0),
    spots: SITE_SPOTS.map((spot) => {
      const r = bySlot.get(spot.key)?.[0];
      // The spot URL plus the upload's hash: a new upload is a new URL, so no cache shows the old one.
      return { key: spot.key, current: r ? { id: r.id, src: spotSrc(spot.key, { [spot.key]: r.contentHash.slice(0, 12) }), width: r.width, height: r.height, alt: r.alt, hasOriginal: r.originalSize !== null, crop: r.crop } : null };
    }),
    galleries: SITE_GALLERIES.map((g) => ({
      key: g.key,
      items: (bySlot.get(g.key) ?? []).map((r) => ({ id: r.id, src: itemSrc(r.id), alt: r.alt, caption: r.caption, width: r.width ?? 0, height: r.height ?? 0, hasOriginal: r.originalSize !== null, crop: r.crop })),
    })),
  };
}

export async function setSiteReview(actor: StaffActor, body: unknown, options: AdminOptions = {}) {
  authorize(actor, "SETTINGS_WRITE");
  const change = parse(SiteReviewSchema, body);
  const copy = change.action === "delete" ? null : change;
  const [{ id }] = await siteMediaWrite(options, (tx) => tx.$queryRaw<{ id: string }[]>`
    SELECT admin_change_site_review(${actor.staffId}, ${change.action}, ${"id" in change ? change.id : null}::uuid,
      ${copy?.reviewer ?? null}, ${copy?.service ?? null}, ${copy?.quote ?? null})::text AS id`);
  return { id };
}

const copyChanges = z.record(
  z.string().refine((key) => websiteCopyField(key) !== undefined, "Choose a website text field."),
  z.string().trim().min(1, "Enter the text or restore the original.").max(MAX_WEBSITE_TEXT)
    .refine((value) => !/[\u0000-\u001f\u007f-\u009f]/u.test(value), "Use plain text."),
).refine((values) => Object.keys(values).length > 0 && Object.keys(values).length <= 64, "Save up to 64 fields at once.");

export async function setWebsiteCopy(actor: StaffActor, body: unknown, options: AdminOptions = {}) {
  authorize(actor, "SETTINGS_WRITE");
  const values = parse(copyChanges, body);
  const changes = Object.fromEntries(Object.entries(values).map(([key, value]) => [
    key, value === websiteCopyField(key)?.[3] ? null : value,
  ]));
  await siteMediaWrite(options, (tx) => tx.$executeRaw`SELECT admin_set_website_copy(${actor.staffId}, ${JSON.stringify(changes)}::jsonb)`);
  return { saved: Object.keys(values).length };
}

function inspect(base64: string, field: string) {
  const inspected = inspectDepositImage(Buffer.from(base64, "base64"));
  if (!inspected.ok) throw fieldError(field, inspected.reason === "SIZE" ? TOO_BIG : "Choose a JPEG, PNG or WebP photo.");
  return inspected;
}

// One photo for a spot (replacing its upload) or a new gallery photo. A new crop of the current photo sends only the cropped image
// and names the upload whose original it keeps (copyOriginalFrom).
export async function saveSiteImage(actor: StaffActor, rawInput: unknown, options: AdminOptions = {}): Promise<{ id: string }> {
  authorize(actor, "SETTINGS_WRITE");
  for (const field of ["image", "original"]) {
    const value = rawInput && typeof rawInput === "object" ? (rawInput as Record<string, unknown>)[field] : undefined;
    if (typeof value === "string" && value.length > MAX_IMAGE_BASE64) throw fieldError(field, TOO_BIG);
  }
  const input = parse(SiteImageUploadSchema, rawInput);
  const main = inspect(input.image, "image");
  const want = siteSpot(input.slot)?.format === "png" ? "image/png" : "image/webp";
  if (main.contentType !== want) throw fieldError("image", want === "image/png" ? "Save the logo as a PNG." : "Save the photo as a WebP.");
  const original = input.original ? inspect(input.original, "original") : null;
  const contentHash = createHash("sha256").update(main.data).digest("hex");
  const crop = input.crop ? JSON.stringify(input.crop) : null;
  const result = await siteMediaWrite(options, async (tx) => {
    const [{ id }] = await tx.$queryRaw<{ id: string }[]>`
      SELECT admin_site_media_begin(${actor.staffId}, ${input.slot}, 'IMAGE', ${main.contentType}, ${main.data.length}::integer,
        ${original ? original.data.length : null}::integer, ${main.width}::integer, ${main.height}::integer, ${contentHash},
        ${input.alt}, ${input.caption}, ${crop}::jsonb) AS id`;
    await putParts(tx, actor, id, "MAIN", main.data);
    if (original) await putParts(tx, actor, id, "ORIGINAL", original.data);
    else if (input.copyOriginalFrom) await tx.$executeRaw`SELECT admin_site_media_copy_original(${actor.staffId}, ${id}, ${input.copyOriginalFrom})`;
    await tx.$executeRaw`SELECT admin_site_media_publish(${actor.staffId}, ${id})`;
    return { id };
  });
  invalidateSiteMedia(input.slot);
  return result;
}

export async function setSiteMediaMeta(actor: StaffActor, rawId: unknown, rawInput: unknown, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const id = parse(AdminIdSchema, rawId);
  const input = parse(SiteMediaMetaSchema, rawInput);
  await siteMediaWrite(options, (tx) => tx.$executeRaw`SELECT admin_site_media_meta(${actor.staffId}, ${id}, ${input.alt}, ${input.caption})`);
  return { ok: true };
}

// Removes a gallery photo, or resets a spot to the file the site ships with.
export async function removeSiteMedia(actor: StaffActor, rawId: unknown, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const id = parse(AdminIdSchema, rawId);
  await siteMediaWrite(options, (tx) => tx.$executeRaw`SELECT admin_site_media_remove(${actor.staffId}, ${id})`);
  invalidateSiteMedia(); // the slot is not known here; the whole cache is a few dozen entries
  return { ok: true };
}

export async function orderSiteGallery(actor: StaffActor, rawKey: unknown, rawInput: unknown, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const key = typeof rawKey === "string" ? siteGallery(rawKey)?.key : undefined;
  if (!key) throw fieldError("key", "Choose a gallery.");
  const input = parse(SiteGalleryOrderSchema, rawInput);
  await siteMediaWrite(options, (tx) => tx.$executeRaw`SELECT admin_site_media_order(${actor.staffId}, ${key}, ${input.ids}::text[])`);
  return { ok: true };
}

// The uncropped original of a published photo, for editing its crop. Admin only; never cached.
export async function readSiteMediaOriginal(actor: StaffActor, rawId: unknown, options: AdminOptions = {}): Promise<{ contentType: string; data: Buffer }> {
  authorize(actor, "SETTINGS_READ");
  const id = parse(AdminIdSchema, rawId);
  const rows = await withStaffDb("STAFF_READ", (tx) => tx.$queryRaw<{ data: Uint8Array }[]>`
    SELECT p.data FROM site_media_parts p JOIN site_media m ON m.id = p."mediaId"
     WHERE p."mediaId" = ${id} AND p.variant = 'ORIGINAL' AND m.ready ORDER BY p.part`, { access: "read", db: options.db, signal: options.signal });
  const data = Buffer.concat(rows.map((r) => Buffer.from(r.data)));
  const inspected = rows.length ? inspectDepositImage(data) : null;
  if (!inspected?.ok) throw new AdminServiceError("NOT_FOUND");
  return { contentType: inspected.contentType, data };
}

function errorResponse(error: unknown): Response {
  const e = error instanceof AdminServiceError ? error : asStaffAuthError(error);
  const envelope: AdminError = error instanceof AdminServiceError ? error.toEnvelope() : { ...e.toAdminError(), currentBooking: null };
  return NextResponse.json({ ok: false, error: envelope }, {
    status: e.status,
    headers: { ...ADMIN_RESPONSE_HEADERS, "X-Content-Type-Options": "nosniff", ...(e.retryAfterSeconds !== null ? { "Retry-After": String(e.retryAfterSeconds) } : {}) },
  });
}
const sessionActor = async (request: NextRequest): Promise<StaffActor> => {
  const session = assertStaff(await getStaffSessionFromRequest(request));
  return { staffId: session.subject, role: session.role, sessionId: session.sessionId };
};

// GET /api/admin/site-media/[id]/original: a staff session, then the service. Errors use the usual admin JSON envelope.
export async function siteMediaOriginalRoute(request: NextRequest, id: string): Promise<Response> {
  try {
    return proofImageResponse(await readSiteMediaOriginal(await sessionActor(request), id, { signal: request.signal }));
  } catch (error) {
    return errorResponse(error);
  }
}

// Videos (up to 50 MB) are sent in 4 MiB parts, each its own request, so no request body is large: start declares the size and
// the sha256 of the file, each part is a raw PUT, and finish checks the whole file, cleans it and publishes it.
const VIDEO_FIELD = "video";
const finishing = createSemaphore({ maxActive: 1, maxQueued: 2, maxWaitMs: 5000 }); // one ≤ 50 MB file in memory at a time

export async function startSiteVideo(actor: StaffActor, rawInput: unknown, options: AdminOptions = {}): Promise<{ id: string; partBytes: number }> {
  authorize(actor, "SETTINGS_WRITE");
  const input = parse(SiteVideoStartSchema, rawInput);
  return siteMediaWrite(options, async (tx) => {
    const [{ id }] = await tx.$queryRaw<{ id: string }[]>`
      SELECT admin_site_media_begin(${actor.staffId}, ${input.slot}, 'VIDEO', 'video/mp4', ${input.byteSize}::integer, NULL::integer,
        NULL::integer, NULL::integer, ${input.contentHash}, NULL, NULL, NULL::jsonb) AS id`;
    return { id, partBytes: VIDEO_PART_BYTES };
  });
}

// Part n of a started video; a retry replaces it. Every part but the last must be exactly VIDEO_PART_BYTES (finish checks).
export async function putSiteVideoPart(actor: StaffActor, rawId: unknown, rawPart: unknown, body: Uint8Array, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const id = parse(AdminIdSchema, rawId);
  const part = Number(rawPart);
  if (!Number.isInteger(part) || part < 0 || part * VIDEO_PART_BYTES >= MAX_VIDEO_BYTES) throw fieldError("part", "That part of the video is out of range.");
  if (body.length < 1 || body.length > VIDEO_PART_BYTES) throw fieldError("part", "Send the video in parts of 4 MB.");
  await siteMediaWrite(options, (tx) => tx.$executeRaw`SELECT admin_site_media_put_part(${actor.staffId}, ${id}, 'MAIN', ${part}::integer, ${Buffer.from(body)}::bytea)`);
  return { ok: true };
}

export async function finishSiteVideo(actor: StaffActor, rawId: unknown, options: AdminOptions = {}): Promise<{ id: string }> {
  authorize(actor, "SETTINGS_WRITE");
  const id = parse(AdminIdSchema, rawId);
  const release = await finishing.acquire(options.signal).catch(() => { throw new AdminServiceError("RETRYABLE_ERROR"); });
  try {
    const { row, file } = await withStaffDb("STAFF_READ", async (tx) => {
      const [row] = await tx.$queryRaw<{ slot: string; byteSize: number; contentHash: string }[]>`
        SELECT slot, "byteSize", "contentHash" FROM site_media WHERE id = ${id} AND NOT ready AND kind = 'VIDEO' AND "createdByStaffId" = ${actor.staffId}`;
      const parts = row ? await tx.$queryRaw<{ data: Uint8Array }[]>`SELECT data FROM site_media_parts WHERE "mediaId" = ${id} AND variant = 'MAIN' ORDER BY part` : [];
      return { row, file: Buffer.concat(parts.map((p) => Buffer.from(p.data))) };
    }, { access: "read", db: options.db, signal: options.signal });
    if (!row) throw new AdminServiceError("NOT_FOUND", "That upload no longer exists. Start again.");
    if (file.length !== row.byteSize || createHash("sha256").update(file).digest("hex") !== row.contentHash) {
      throw fieldError(VIDEO_FIELD, "Part of the video did not arrive. Upload it again.");
    }
    const checked = inspectMp4(file);
    if (!checked.ok) {
      throw fieldError(VIDEO_FIELD, checked.reason === "CODEC" ? "Use an MP4 video in H.264. iPhone videos: set Camera > Formats to Most Compatible, or export as H.264."
        : checked.reason === "SIZE" ? "Use a video of 50 MB or less." : "Choose an MP4 video.");
    }
    const published = await siteMediaWrite(options, async (tx) => {
      if (checked.data.equals(file)) {
        await tx.$executeRaw`SELECT admin_site_media_publish(${actor.staffId}, ${id})`;
        return id;
      }
      // Cleaning changed the bytes (same size, new hash), and a pending row's hash cannot change: publish a fresh row with the cleaned
      // file and drop the uploaded one. shortcut: rewrites every part; a pending-hash setter in the database would rewrite only the changed ones.
      const [{ id: clean }] = await tx.$queryRaw<{ id: string }[]>`
        SELECT admin_site_media_begin(${actor.staffId}, ${row.slot}, 'VIDEO', 'video/mp4', ${checked.data.length}::integer, NULL::integer,
          NULL::integer, NULL::integer, ${createHash("sha256").update(checked.data).digest("hex")}, NULL, NULL, NULL::jsonb) AS id`;
      await putParts(tx, actor, clean, "MAIN", checked.data);
      await tx.$executeRaw`SELECT admin_site_media_remove(${actor.staffId}, ${id})`;
      await tx.$executeRaw`SELECT admin_site_media_publish(${actor.staffId}, ${clean})`;
      return clean;
    });
    invalidateSiteMedia(row.slot);
    return { id: published };
  } finally {
    release();
  }
}

// PUT /api/admin/site-media/videos/[id]/parts/[n]: same origin, a staff session, then at most one part of raw bytes.
export async function siteVideoPartRoute(request: NextRequest, id: string, part: string): Promise<Response> {
  try {
    checkSameOrigin(request);
    const actor = await sessionActor(request);
    if (request.headers.get("content-type") !== "application/octet-stream") throw new StaffAuthError("FORBIDDEN");
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > VIDEO_PART_BYTES) { await reader.cancel(); throw fieldError("part", "Send the video in parts of 4 MB."); }
      chunks.push(value);
    }
    const data = await putSiteVideoPart(actor, id, part, Buffer.concat(chunks), { signal: request.signal });
    return NextResponse.json({ ok: true, data }, { headers: ADMIN_RESPONSE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
