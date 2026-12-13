// Service photos and long descriptions (20261130000000): the real functions as the runtime role (zeus_app) against real PostgreSQL with
// the real migrations and a published synthetic catalog. Own sibling database (<T007 name>_svcmedia); nothing is dropped.
// Without T007_TEST_DATABASE_URL the tests skip.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createAndMigrate, mapPublisher, provisionRuntimeRole, publish, runtimeRoleUrl, siblingDatabaseUrl } from "../catalog-db.fixture";
import { readManifest } from "../catalog.fixture";
import { jpeg, png } from "../deposit-image.fixture";
import type { AdminServiceError } from "./errors";
import type { StaffActor } from "./context";

const url = process.env.T007_TEST_DATABASE_URL;
const skip = !url;
const mediaUrl = url ? siblingDatabaseUrl(url, "svcmedia") : "postgresql://unused@localhost/zeus_t007_unused_svcmedia";
const root = new PrismaClient({ datasources: { db: { url: url || "postgresql://unused@localhost/zeus_t007_unused" } } });
const db = new PrismaClient({ datasources: { db: { url: mediaUrl } } }); // owner
let app: PrismaClient; // zeus_app
let s: typeof import("./index");
let catalog: typeof import("../catalog");
let photos: typeof import("../service-photos");
let ADMIN: StaffActor;
let WASH: string, OTHER: string;
const opts = () => ({ db: app });
const b64 = (b: Buffer) => b.toString("base64");
const upload = (serviceId: string, kind: "COVER" | "GALLERY", image: Buffer, caption: string | null = null) =>
  s.addServicePhoto(ADMIN, serviceId, { kind, caption, image: b64(image) }, opts());
const audits = (serviceId: string) => db.serviceMediaAuditEvent.findMany({ where: { serviceId }, orderBy: { createdAt: "asc" } });
const gallery = async (serviceId: string) => (await s.getServiceMedia(ADMIN, serviceId, opts())).gallery;
async function refused(p: Promise<unknown>, code: string, label: string) {
  await assert.rejects(p, (e: unknown) => { assert.equal((e as AdminServiceError).code, code, `${label}: ${String((e as Error).message)}`); return true; }, label);
}

before(async () => {
  if (skip) return;
  await createAndMigrate(root, mediaUrl);
  provisionRuntimeRole(mediaUrl);
  const tooling = await import(path.join(process.cwd(), "prisma/catalog/catalog.mjs"));
  ADMIN = { staffId: await mapPublisher(db, "svcmedia-admin@example.test"), role: "ADMIN", sessionId: randomUUID() };
  await publish(db, readManifest(), tooling.stableId);
  app = new PrismaClient({ datasources: { db: { url: runtimeRoleUrl(mediaUrl) } } });
  s = await import("./index");
  catalog = await import("../catalog");
  photos = await import("../service-photos");
  WASH = (await db.service.findUniqueOrThrow({ where: { slug: "basic-wash" } })).id;
  OTHER = (await db.service.findFirstOrThrow({ where: { slug: { not: "basic-wash" } }, orderBy: { slug: "asc" } })).id;
});
after(async () => { if (app) await app.$disconnect(); await db.$disconnect(); await root.$disconnect(); });

test("M1 a cover upload stores the sanitized copy, reaches the public catalog by URL and caption, and the public read serves exactly it", { skip }, async () => {
  const canary = Buffer.from("CANARY-trailing-bytes");
  const { id } = await upload(WASH, "COVER", png(4, 3, [], canary), "  Blue sedan, roof drying  ");
  const row = await db.servicePhoto.findUniqueOrThrow({ where: { id } });
  assert.deepEqual([row.kind, row.position, row.caption, row.contentType, row.width, row.height, row.createdByStaffId], ["COVER", 0, "Blue sedan, roof drying", "image/png", 4, 3, ADMIN.staffId]);
  assert.equal(Buffer.from(row.data).includes(canary), false, "bytes after the image end are dropped");
  const read = await catalog.getBookingCatalog(opts());
  assert.ok(read.ok);
  const svc = read.data.services.find((x) => x.id === WASH)!;
  assert.deepEqual(svc.coverPhoto, { src: `/api/services/photos/${id}`, caption: "Blue sedan, roof drying", width: 4, height: 3 });
  assert.equal(JSON.stringify(read.data).includes(row.contentHash), false);
  const served = await photos.readServicePhoto(id, opts());
  assert.ok(served);
  assert.deepEqual(Buffer.from(served.data), Buffer.from(row.data));
  const res = photos.servicePhotoResponse(served);
  assert.deepEqual([res.headers.get("content-type"), res.headers.get("x-content-type-options"), res.headers.get("content-security-policy"), res.headers.get("cache-control")],
    ["image/png", "nosniff", "default-src 'none'; sandbox", "public, max-age=86400"]);
  assert.equal(await photos.readServicePhoto(randomUUID(), opts()), null);
  assert.equal(await photos.readServicePhoto("not-a-uuid", opts()), null);
});

test("M2 a new cover replaces the old one in one transaction: new id, old row gone, removed and added audit rows", { skip }, async () => {
  const first = await upload(WASH, "COVER", jpeg(2, 2));
  const second = await upload(WASH, "COVER", jpeg(3, 3), "After");
  assert.notEqual(first.id, second.id);
  const covers = await db.servicePhoto.findMany({ where: { serviceId: WASH, kind: "COVER" } });
  assert.deepEqual(covers.map((c) => c.id), [second.id]);
  const last = (await audits(WASH)).slice(-2);
  assert.deepEqual(last.map((a) => [a.action, a.photoId]), [["PHOTO_REMOVED", first.id], ["PHOTO_ADDED", second.id]]);
  assert.equal(last[0].txId, last[1].txId);
});

test("M3 the gallery holds six, keeps positions 1..n through removal, takes a full reorder and refuses a partial one", { skip }, async () => {
  const ids: string[] = [];
  for (let i = 0; i < 6; i++) ids.push((await upload(OTHER, "GALLERY", png(2 + i, 2), `Shot ${i + 1}`)).id);
  await refused(upload(OTHER, "GALLERY", png(9, 9)), "NOT_ALLOWED", "seventh");
  assert.deepEqual((await gallery(OTHER)).map((g) => [g.id, g.position]), ids.map((id, i) => [id, i + 1]));
  await s.removeServicePhoto(ADMIN, OTHER, ids[1], opts());
  const left = [ids[0], ...ids.slice(2)];
  assert.deepEqual((await gallery(OTHER)).map((g) => [g.id, g.position]), left.map((id, i) => [id, i + 1]));
  const reversed = [...left].reverse();
  await s.orderServiceGallery(ADMIN, OTHER, { photoIds: reversed }, opts());
  assert.deepEqual((await gallery(OTHER)).map((g) => g.id), reversed);
  const read = await catalog.getBookingCatalog(opts());
  assert.ok(read.ok);
  assert.deepEqual(read.data.services.find((x) => x.id === OTHER)!.gallery.map((g) => g.src), reversed.map((id) => `/api/services/photos/${id}`));
  for (const [label, photoIds] of [["missing one", reversed.slice(1)], ["twice", [...reversed.slice(1), reversed[1]]], ["foreign", [...reversed.slice(1), randomUUID()]]] as const) {
    await refused(s.orderServiceGallery(ADMIN, OTHER, { photoIds: [...photoIds] }, opts()), "VALIDATION_ERROR", label);
  }
  assert.deepEqual((await gallery(OTHER)).map((g) => g.id), reversed, "a refused order changes nothing");
  await upload(OTHER, "GALLERY", png(7, 7));
  assert.equal((await gallery(OTHER)).length, 6, "the freed slot is usable again");
});

test("M4 captions set and clear; a photo id under another service is a plain 404", { skip }, async () => {
  const [g] = await gallery(OTHER);
  await s.setServicePhotoCaption(ADMIN, OTHER, g.id, { caption: "Toyota Fortuner, 35% shade" }, opts());
  assert.equal((await gallery(OTHER))[0].caption, "Toyota Fortuner, 35% shade");
  const before = (await audits(OTHER)).length;
  await s.setServicePhotoCaption(ADMIN, OTHER, g.id, { caption: "Toyota Fortuner, 35% shade" }, opts());
  assert.equal((await audits(OTHER)).length, before, "the same caption again writes no audit row");
  await s.setServicePhotoCaption(ADMIN, OTHER, g.id, { caption: "   " }, opts());
  assert.equal((await gallery(OTHER))[0].caption, null);
  await refused(s.setServicePhotoCaption(ADMIN, WASH, g.id, { caption: "x" }, opts()), "NOT_FOUND", "caption across services");
  await refused(s.removeServicePhoto(ADMIN, WASH, g.id, opts()), "NOT_FOUND", "remove across services");
  await refused(s.removeServicePhoto(ADMIN, OTHER, randomUUID(), opts()), "NOT_FOUND", "unknown photo");
  await refused(s.addServicePhoto(ADMIN, randomUUID(), { kind: "COVER", image: b64(png()) }, opts()), "NOT_FOUND", "unknown service");
});

test("M5 the long description keeps paragraphs, clears to none, reaches the public catalog and is audited only on change", { skip }, async () => {
  const set = (text: string | null) => app.$executeRaw`SELECT admin_service_set_long_description(${ADMIN.staffId}, ${WASH}, ${text})`;
  await set("First paragraph.\n\nSecond paragraph.");
  const read = await catalog.getBookingCatalog(opts());
  assert.ok(read.ok);
  assert.equal(read.data.services.find((x) => x.id === WASH)!.longDescription, "First paragraph.\n\nSecond paragraph.");
  assert.equal((await s.getServiceMedia(ADMIN, WASH, opts())).longDescription, "First paragraph.\n\nSecond paragraph.");
  const n = (await audits(WASH)).length;
  await set("First paragraph.\n\nSecond paragraph.");
  assert.equal((await audits(WASH)).length, n);
  await set(null);
  assert.equal((await s.getServiceMedia(ADMIN, WASH, opts())).longDescription, null);
  assert.equal((await audits(WASH)).at(-1)!.action, "LONG_DESCRIPTION_SET");
  for (const bad of ["x".repeat(4001), " padded ", "", "bell\u0007"]) await assert.rejects(set(bad), /ZT006|invalid input/, JSON.stringify(bad.slice(0, 10)));
});

test("M5b the time line sets, clears to none, reaches the public catalog and is audited only on change", { skip }, async () => {
  const set = (text: string | null) => app.$executeRaw`SELECT admin_service_set_duration_label(${ADMIN.staffId}, ${WASH}, ${text})`;
  await set("About 45 min");
  const read = await catalog.getBookingCatalog(opts());
  assert.ok(read.ok);
  assert.equal(read.data.services.find((x) => x.id === WASH)!.durationLabel, "About 45 min");
  assert.equal((await s.getServiceMedia(ADMIN, WASH, opts())).durationLabel, "About 45 min");
  const n = (await audits(WASH)).length;
  await set("About 45 min");
  assert.equal((await audits(WASH)).length, n);
  await set(null);
  assert.equal((await s.getServiceMedia(ADMIN, WASH, opts())).durationLabel, null);
  assert.equal((await audits(WASH)).at(-1)!.action, "DURATION_LABEL_SET");
  for (const bad of ["x".repeat(41), " padded ", "", "two\nlines"]) await assert.rejects(set(bad), /ZT006|invalid input/, JSON.stringify(bad.slice(0, 10)));
});

test("M6 only an admin: the service refuses staff, and every function refuses a non-admin actor when called directly", { skip }, async () => {
  const staff: StaffActor = { ...ADMIN, role: "STAFF" };
  await refused(s.getServiceMedia(staff, WASH, opts()), "FORBIDDEN", "read");
  await refused(s.addServicePhoto(staff, WASH, { kind: "COVER", image: b64(png()) }, opts()), "FORBIDDEN", "upload");
  const [g] = await gallery(OTHER);
  await refused(s.removeServicePhoto(staff, OTHER, g.id, opts()), "FORBIDDEN", "remove");
  await refused(s.setServicePhotoCaption(staff, OTHER, g.id, { caption: "x" }, opts()), "FORBIDDEN", "caption");
  await refused(s.orderServiceGallery(staff, OTHER, { photoIds: [g.id] }, opts()), "FORBIDDEN", "order");
  const detailer = await db.staff.create({ data: { name: "Media Detailer", phone: "", email: "svcmedia-detailer@example.test", role: "DETAILER" } });
  for (const actor of [detailer.id, randomUUID()]) {
    const data = png();
    for (const [label, call] of [
      ["add", app.$queryRaw`SELECT admin_service_photo_add(${actor}, ${WASH}, 'COVER', NULL, 'image/png', 2, 2, ${"a".repeat(64)}, ${data}::bytea)`],
      ["remove", app.$queryRaw`SELECT admin_service_photo_remove(${actor}, ${g.id})`],
      ["caption", app.$queryRaw`SELECT admin_service_photo_caption(${actor}, ${g.id}, 'x')`],
      ["order", app.$queryRaw`SELECT admin_service_gallery_order(${actor}, ${OTHER}, ARRAY[${g.id}]::text[])`],
      ["long", app.$queryRaw`SELECT admin_service_set_long_description(${actor}, ${WASH}, 'x')`],
      ["time", app.$queryRaw`SELECT admin_service_set_duration_label(${actor}, ${WASH}, 'x')`],
    ] as const) await assert.rejects(call, /ZT004|Only an admin/, label);
  }
});

test("M7 bad uploads are refused before the database: a disguised type, an oversize image, bad base64 and bad captions", { skip }, async () => {
  const n = await db.servicePhoto.count();
  await refused(upload(WASH, "COVER", Buffer.from("<svg onload=alert(1)>")), "VALIDATION_ERROR", "svg as text");
  await refused(upload(WASH, "COVER", Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(40)])), "VALIDATION_ERROR", "gif");
  await refused(s.addServicePhoto(ADMIN, WASH, { kind: "COVER", image: "A".repeat(7_000_000) }, opts()), "VALIDATION_ERROR", "oversize");
  await refused(s.addServicePhoto(ADMIN, WASH, { kind: "COVER", image: "not base64!" }, opts()), "VALIDATION_ERROR", "base64");
  await refused(s.addServicePhoto(ADMIN, WASH, { kind: "BANNER", image: b64(png()) }, opts()), "VALIDATION_ERROR", "kind");
  await refused(s.addServicePhoto(ADMIN, WASH, { kind: "COVER", image: b64(png()), extra: 1 }, opts()), "VALIDATION_ERROR", "extra key");
  await refused(upload(WASH, "COVER", png(), "x".repeat(121)), "VALIDATION_ERROR", "long caption");
  await refused(upload(WASH, "COVER", png(), "two\nlines"), "VALIDATION_ERROR", "two-line caption");
  assert.equal(await db.servicePhoto.count(), n);
  // The function repeats the rules when called directly.
  const data = png();
  for (const [label, call] of [
    ["kind", app.$queryRaw`SELECT admin_service_photo_add(${ADMIN.staffId}, ${WASH}, 'BANNER', NULL, 'image/png', 2, 2, ${"a".repeat(64)}, ${data}::bytea)`],
    ["type", app.$queryRaw`SELECT admin_service_photo_add(${ADMIN.staffId}, ${WASH}, 'COVER', NULL, 'image/svg+xml', 2, 2, ${"a".repeat(64)}, ${data}::bytea)`],
    ["caption", app.$queryRaw`SELECT admin_service_photo_add(${ADMIN.staffId}, ${WASH}, 'COVER', ${"a\tb"}, 'image/png', 2, 2, ${"a".repeat(64)}, ${data}::bytea)`],
    ["hash", app.$queryRaw`SELECT admin_service_photo_add(${ADMIN.staffId}, ${WASH}, 'COVER', NULL, 'image/png', 2, 2, 'nothex', ${data}::bytea)`],
    ["size", app.$queryRaw`SELECT admin_service_photo_add(${ADMIN.staffId}, ${WASH}, 'COVER', NULL, 'image/png', 0, 2, ${"a".repeat(64)}, ${data}::bytea)`],
  ] as const) await assert.rejects(call, /ZT006|invalid input/, label);
});

test("M8 zeus_app reads photos but writes nothing directly and never sees the audit; the image is immutable and the audit append-only for the owner", { skip }, async () => {
  const [g] = await gallery(OTHER);
  for (const sql of [`UPDATE service_photos SET caption = 'x'`, `DELETE FROM service_photos`, `INSERT INTO service_photos ("serviceId", kind, position, "contentType", "byteSize", width, height, "contentHash", data, "createdByStaffId") VALUES ('${OTHER}', 'GALLERY', 1, 'image/png', 1, 1, 1, '${"a".repeat(64)}', '\\x00', '${ADMIN.staffId}')`,
    `SELECT * FROM service_media_audit_events`, `UPDATE services SET "longDescription" = 'x'`]) {
    await assert.rejects(app.$executeRawUnsafe(sql), /permission denied/, sql);
  }
  await assert.rejects(db.$executeRawUnsafe(`UPDATE service_photos SET data = '\\x00', "byteSize" = 1 WHERE id = '${g.id}'`), /immutable/);
  await assert.rejects(db.$executeRawUnsafe(`UPDATE service_photos SET kind = 'COVER', position = 0 WHERE id = '${g.id}'`), /immutable/);
  for (const sql of [`UPDATE service_media_audit_events SET "newValue" = 'x'`, `DELETE FROM service_media_audit_events`, `TRUNCATE service_media_audit_events`]) {
    await assert.rejects(db.$executeRawUnsafe(sql), /append-only/, sql);
  }
});

test("M9 every writer is a pinned definer with pg_temp last, and nothing is executable by PUBLIC", { skip }, async () => {
  const fns = await db.$queryRawUnsafe<{ fn: string; definer: boolean; config: string[]; open: boolean }[]>(
    `SELECT p.oid::regprocedure::text AS fn, prosecdef AS definer, proconfig AS config, has_function_privilege('public', p.oid, 'EXECUTE') AS open
     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND (p.proname LIKE 'admin_service_photo%' OR p.proname IN ('admin_service_gallery_order', 'admin_service_set_long_description', 'service_media_text_ok',
       'guard_service_photo_update', 'guard_service_media_audit_insert', 'reject_service_media_audit_change')) ORDER BY 1`);
  assert.equal(fns.length, 9, fns.map((f) => f.fn).join(", "));
  assert.deepEqual(fns.filter((f) => f.open).map((f) => f.fn), [], "executable by PUBLIC");
  for (const f of fns.filter((x) => x.fn.startsWith("admin_"))) {
    assert.equal(f.definer, true, f.fn);
    assert.deepEqual(f.config.map((c) => c.replace(/\s/g, "")), ["search_path=pg_catalog,public,pg_temp"], f.fn);
  }
  const [r] = await db.$queryRawUnsafe<{ read: boolean; audit: boolean; internal: boolean }[]>(
    `SELECT has_table_privilege('zeus_app', 'public.service_photos', 'SELECT') AS read,
            has_any_column_privilege('zeus_app', 'public.service_media_audit_events', 'SELECT, INSERT, UPDATE') AS audit,
            has_function_privilege('zeus_app', 'public.guard_service_photo_update()', 'EXECUTE') OR has_function_privilege('zeus_app', 'public.service_media_text_ok(text, integer, boolean)', 'EXECUTE') AS internal`);
  assert.deepEqual(r, { read: true, audit: false, internal: false });
  // The column checks spell the text rule out: writing a row never needs EXECUTE on a function closed to PUBLIC.
  const checks = await db.$queryRawUnsafe<{ name: string; def: string }[]>(
    `SELECT conname AS name, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname IN ('services_long_description', 'service_photos_shape') ORDER BY 1`);
  assert.deepEqual(checks.map((c) => c.name), ["service_photos_shape", "services_long_description"]);
  for (const c of checks) assert.doesNotMatch(c.def, /service_media_text_ok/, c.name);
  await assert.rejects(db.$executeRawUnsafe(`UPDATE services SET "longDescription" = ' padded ' WHERE id = '${WASH}'`), /services_long_description/);
});
