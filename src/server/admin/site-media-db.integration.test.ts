// Website media (20261205000000_site_media): the database writers as the runtime role (zeus_app) against real PostgreSQL with the
// real migrations. Own sibling database (<T007 name>_sitemedia); nothing is dropped. Without T007_TEST_DATABASE_URL the tests skip.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createAndMigrate, provisionRuntimeRole, runtimeRoleUrl, siblingDatabaseUrl } from "../catalog-db.fixture";

const url = process.env.T007_TEST_DATABASE_URL;
const skip = !url;
const dbUrl = url ? siblingDatabaseUrl(url, "sitemedia") : "postgresql://unused@localhost/zeus_t007_unused_sitemedia";
const root = new PrismaClient({ datasources: { db: { url: url || "postgresql://unused@localhost/zeus_t007_unused" } } });
const db = new PrismaClient({ datasources: { db: { url: dbUrl } } }); // owner
let app: PrismaClient; // zeus_app
let ADMIN: string, MANAGER: string, DETAILER: string;
const PART = 4 * 1024 * 1024;
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const bytes = (n: number, seed = 1) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 31 + seed) % 251));

async function begin(actor: string, slot: string, data: Buffer, o: { kind?: string; type?: string; original?: number | null; caption?: string | null } = {}) {
  const kind = o.kind ?? "IMAGE", type = o.type ?? "image/webp";
  const [w, h] = kind === "IMAGE" ? [4, 3] : [null, null];
  const rows = await app.$queryRaw<{ id: string }[]>`SELECT admin_site_media_begin(${actor}, ${slot}, ${kind}, ${type}, ${data.length}::integer,
    ${o.original ?? null}::integer, ${w}::integer, ${h}::integer, ${sha(data)}, ${null}::text, ${o.caption ?? null}::text, ${null}::jsonb) AS id`;
  return rows[0].id;
}
const put = (actor: string, id: string, variant: string, part: number, data: Buffer) =>
  app.$executeRaw`SELECT admin_site_media_put_part(${actor}, ${id}, ${variant}, ${part}::integer, ${data}::bytea)`;
async function putAll(actor: string, id: string, variant: string, data: Buffer) {
  for (let i = 0; i * PART < data.length; i++) await put(actor, id, variant, i, data.subarray(i * PART, (i + 1) * PART));
}
const publish = (actor: string, id: string) => app.$executeRaw`SELECT admin_site_media_publish(${actor}, ${id})`;
const remove = (actor: string, id: string) => app.$executeRaw`SELECT admin_site_media_remove(${actor}, ${id})`;
const order = (actor: string, slot: string, ids: string[]) => app.$executeRaw`SELECT admin_site_media_order(${actor}, ${slot}, ${ids}::text[])`;
async function upload(actor: string, slot: string, data: Buffer, o: Parameters<typeof begin>[3] = {}) {
  const id = await begin(actor, slot, data, o);
  await putAll(actor, id, "MAIN", data);
  await publish(actor, id);
  return id;
}
async function refused(p: Promise<unknown>, code: string, label: string) {
  await assert.rejects(p, (e: unknown) => { assert.match(String((e as Error).message), new RegExp(code), label); return true; }, label);
}
const staff = async (role: "ADMIN" | "MANAGER" | "DETAILER") =>
  (await db.staff.create({ data: { name: `Site media ${role}`, phone: "", email: `sitemedia-${role.toLowerCase()}-${randomUUID()}@example.test`, role } })).id;

before(async () => {
  if (skip) return;
  await createAndMigrate(root, dbUrl);
  provisionRuntimeRole(dbUrl);
  app = new PrismaClient({ datasources: { db: { url: runtimeRoleUrl(dbUrl) } } });
  [ADMIN, MANAGER, DETAILER] = [await staff("ADMIN"), await staff("MANAGER"), await staff("DETAILER")];
});
after(async () => { if (app) await app.$disconnect(); await db.$disconnect(); await root.$disconnect(); });

test("S1 begin, two parts, publish makes the spot ready and audits it", { skip }, async () => {
  const data = bytes(PART + 10);
  const id = await upload(ADMIN, "photo.basic-wash", data);
  const row = await db.siteMedia.findUniqueOrThrow({ where: { id } });
  assert.deepEqual([row.ready, row.position, row.byteSize, row.createdByStaffId], [true, null, data.length, ADMIN]);
  assert.ok(row.publishedAt);
  const parts = await db.siteMediaPart.findMany({ where: { mediaId: id }, orderBy: { part: "asc" } });
  assert.deepEqual(Buffer.concat(parts.map((p) => Buffer.from(p.data))), data);
  const audit = await db.siteMediaAuditEvent.findMany({ where: { mediaId: id } });
  assert.deepEqual(audit.map((a) => [a.action, a.slot, a.actorStaffId]), [["MEDIA_PUBLISHED", "photo.basic-wash", ADMIN]]);
});

test("S2 publishing a second upload to the same spot removes the first, parts and all", { skip }, async () => {
  const first = await upload(ADMIN, "photo.signature-wash", bytes(100, 1));
  const second = await upload(ADMIN, "photo.signature-wash", bytes(120, 2));
  assert.equal(await db.siteMedia.count({ where: { id: first } }), 0);
  assert.equal(await db.siteMediaPart.count({ where: { mediaId: first } }), 0);
  const ready = await db.siteMedia.findMany({ where: { slot: "photo.signature-wash", ready: true } });
  assert.deepEqual(ready.map((r) => r.id), [second]);
});

test("S3 publish refuses missing, short or wrong parts and leaves the row not ready", { skip }, async () => {
  const data = bytes(PART + 50);
  const missing = await begin(ADMIN, "photo.full-detailing", data);
  await put(ADMIN, missing, "MAIN", 0, data.subarray(0, PART));
  await refused(publish(ADMIN, missing), "ZT006", "last part missing");
  const short = await begin(ADMIN, "photo.full-detailing", data);
  await put(ADMIN, short, "MAIN", 0, data.subarray(0, PART - 1));
  await put(ADMIN, short, "MAIN", 1, data.subarray(PART));
  await refused(publish(ADMIN, short), "ZT006", "first part short");
  const tampered = await begin(ADMIN, "photo.full-detailing", data);
  await put(ADMIN, tampered, "MAIN", 0, data.subarray(0, PART));
  await put(ADMIN, tampered, "MAIN", 1, Buffer.alloc(50));
  await refused(publish(ADMIN, tampered), "ZT006", "hash differs");
  const original = await begin(ADMIN, "photo.full-detailing", bytes(10), { original: 20 });
  await putAll(ADMIN, original, "MAIN", bytes(10));
  await refused(publish(ADMIN, original), "ZT006", "declared original missing");
  await refused(put(ADMIN, missing, "MAIN", 2, bytes(1)), "ZT006", "part past the end");
  assert.equal(await db.siteMedia.count({ where: { slot: "photo.full-detailing", ready: true } }), 0);
});

test("S4 gallery: publish appends, the 25th is refused, remove closes the gap, order lists exactly the ready rows", { skip }, async () => {
  const ids: string[] = [];
  for (let i = 0; i < 24; i++) ids.push(await upload(ADMIN, "gallery.ourwork", bytes(20, i), { caption: `Photo ${i}` }));
  const extra = await begin(ADMIN, "gallery.ourwork", bytes(20, 99));
  await putAll(ADMIN, extra, "MAIN", bytes(20, 99));
  await refused(publish(ADMIN, extra), "ZT003", "25th photo");
  await remove(ADMIN, ids[3]);
  const rows = await db.siteMedia.findMany({ where: { slot: "gallery.ourwork", ready: true }, orderBy: { position: "asc" } });
  assert.deepEqual(rows.map((r) => r.position), Array.from({ length: 23 }, (_, i) => i + 1));
  const left = rows.map((r) => r.id);
  await refused(order(ADMIN, "gallery.ourwork", left.slice(1)), "ZT006", "one missing");
  await refused(order(ADMIN, "gallery.ourwork", [...left, extra]), "ZT006", "a pending id");
  await order(ADMIN, "gallery.ourwork", [...left].reverse());
  const after = await db.siteMedia.findMany({ where: { slot: "gallery.ourwork", ready: true }, orderBy: { position: "asc" } });
  assert.deepEqual(after.map((r) => r.id), [...left].reverse());
  await app.$executeRaw`SELECT admin_site_media_meta(${ADMIN}, ${left[0]}, ${"A white pickup"}, ${null}::text)`;
  assert.deepEqual(await db.siteMedia.findUniqueOrThrow({ where: { id: left[0] }, select: { alt: true, caption: true } }), { alt: "A white pickup", caption: null });
  const actions = (await db.siteMediaAuditEvent.findMany({ where: { slot: "gallery.ourwork" } })).map((a) => a.action);
  for (const a of ["MEDIA_PUBLISHED", "MEDIA_REMOVED", "GALLERY_ORDERED", "META_SET"]) assert.ok(actions.includes(a), a);
});

test("S5 pending rows are not ready and expire after 24 hours", { skip }, async () => {
  const pending = await begin(MANAGER, "photo.kenzo-graphene", bytes(30));
  assert.equal(await db.siteMedia.count({ where: { slot: "photo.kenzo-graphene", ready: true } }), 0);
  await db.$executeRaw`UPDATE site_media SET "createdAt" = now() - interval '25 hours' WHERE id = ${pending}`;
  const fresh = await begin(ADMIN, "photo.kenzo-graphene", bytes(30));
  assert.equal(await db.siteMedia.count({ where: { id: pending } }), 1, "another actor's begin leaves it");
  await begin(MANAGER, "photo.arcane-graphene", bytes(30));
  assert.equal(await db.siteMedia.count({ where: { id: pending } }), 0, "the same actor's next begin removes it");
  assert.equal(await db.siteMedia.count({ where: { id: fresh } }), 1);
});

test("S6 zeus_app cannot write any site media table directly or read the audit", { skip }, async () => {
  const id = await upload(ADMIN, "photo.eclipse-graphene", bytes(40));
  for (const [label, sql] of [
    ["insert media", app.$executeRawUnsafe(`INSERT INTO site_media (slot, kind, "contentType", "byteSize", "contentHash", "createdByStaffId") VALUES ('photo.x', 'IMAGE', 'image/webp', 1, repeat('a', 64), '${ADMIN}')`)],
    ["update media", app.$executeRawUnsafe(`UPDATE site_media SET alt = 'x' WHERE id = '${id}'`)],
    ["delete media", app.$executeRawUnsafe(`DELETE FROM site_media WHERE id = '${id}'`)],
    ["insert part", app.$executeRawUnsafe(`INSERT INTO site_media_parts ("mediaId", variant, part, data) VALUES ('${id}', 'MAIN', 5, '\\x00')`)],
    ["read audit", app.$queryRawUnsafe(`SELECT * FROM site_media_audit_events`)],
  ] as const) await refused(sql, "permission denied", label);
  assert.equal((await app.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM site_media WHERE id = ${id}`)[0].n, BigInt(1), "zeus_app can read");
});

test("S7 a ready row's image cannot change and its parts cannot be written", { skip }, async () => {
  const id = await upload(ADMIN, "photo.arcane-graphene", bytes(50));
  await assert.rejects(db.$executeRaw`UPDATE site_media SET "contentHash" = repeat('b', 64) WHERE id = ${id}`, /immutable/);
  await assert.rejects(db.$executeRaw`UPDATE site_media_parts SET data = decode('00', 'hex') WHERE "mediaId" = ${id}`, /published/);
  await refused(put(ADMIN, id, "MAIN", 0, bytes(50)), "ZT006", "put on a ready row");
  await db.$executeRaw`UPDATE site_media SET alt = 'Still editable' WHERE id = ${id}`;
});

test("S8 a MANAGER passes the database rule, a DETAILER is refused, and only the uploader writes a pending row", { skip }, async () => {
  await upload(MANAGER, "photo.exterior-detailing", bytes(60));
  await refused(begin(DETAILER, "photo.exterior-detailing", bytes(60)), "ZT004", "detailer");
  const id = await begin(ADMIN, "photo.exterior-detailing", bytes(60));
  await refused(put(MANAGER, id, "MAIN", 0, bytes(60)), "ZT001", "someone else's upload");
  await refused(begin(ADMIN, "Not A Slot", bytes(60)), "ZT006", "bad slot");
  await refused(begin(ADMIN, "gallery.ourwork", bytes(60), { kind: "VIDEO", type: "video/mp4" }), "ZT006", "video in a gallery");
});

test("S9 a re-crop copies the original from the published row of the same spot", { skip }, async () => {
  const original = bytes(PART + 5, 7);
  const first = await begin(ADMIN, "logo.dark", bytes(30), { type: "image/png", original: original.length });
  await putAll(ADMIN, first, "MAIN", bytes(30));
  await putAll(ADMIN, first, "ORIGINAL", original);
  await publish(ADMIN, first);
  const recrop = await begin(ADMIN, "logo.dark", bytes(31), { type: "image/png" });
  await putAll(ADMIN, recrop, "MAIN", bytes(31));
  await refused(app.$executeRaw`SELECT admin_site_media_copy_original(${ADMIN}, ${recrop}, ${randomUUID()})`, "ZT001", "unknown source");
  await app.$executeRaw`SELECT admin_site_media_copy_original(${ADMIN}, ${recrop}, ${first})`;
  await publish(ADMIN, recrop);
  const parts = await db.siteMediaPart.findMany({ where: { mediaId: recrop, variant: "ORIGINAL" }, orderBy: { part: "asc" } });
  assert.deepEqual(Buffer.concat(parts.map((p) => Buffer.from(p.data))), original);
  assert.equal((await db.siteMedia.findUniqueOrThrow({ where: { id: recrop } })).originalSize, original.length);
});
