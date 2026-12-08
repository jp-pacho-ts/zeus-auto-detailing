// Website media public reads (20261205000000_site_media) as the runtime role against real PostgreSQL. Own sibling database
// (<T007 name>_sitemediaread); nothing is dropped. Without T007_TEST_DATABASE_URL the tests skip.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createAndMigrate, provisionRuntimeRole, runtimeRoleUrl, siblingDatabaseUrl } from "./catalog-db.fixture";

const url = process.env.T007_TEST_DATABASE_URL;
const skip = !url;
const dbUrl = url ? siblingDatabaseUrl(url, "sitemediaread") : "postgresql://unused@localhost/zeus_t007_unused_sitemediaread";
const root = new PrismaClient({ datasources: { db: { url: url || "postgresql://unused@localhost/zeus_t007_unused" } } });
const db = new PrismaClient({ datasources: { db: { url: dbUrl } } }); // owner: writes through the same functions the admin uses
let app: PrismaClient; // zeus_app: every read
let read: typeof import("./site-media");
let ADMIN: string;
const PART = 4 * 1024 * 1024;
const opts = () => ({ db: app });
const bytes = (n: number, seed = 1) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 31 + seed) % 251));

async function begin(slot: string, data: Buffer, kind = "IMAGE") {
  const [type, w, h] = kind === "IMAGE" ? ["image/webp", 4, 3] : ["video/mp4", null, null];
  const hash = createHash("sha256").update(data).digest("hex");
  const rows = await db.$queryRaw<{ id: string }[]>`SELECT admin_site_media_begin(${ADMIN}, ${slot}, ${kind}, ${type}, ${data.length}::integer,
    ${null}::integer, ${w}::integer, ${h}::integer, ${hash}, ${null}::text, ${"A caption"}, ${null}::jsonb) AS id`;
  const id = rows[0].id;
  for (let i = 0; i * PART < data.length; i++) {
    await db.$executeRaw`SELECT admin_site_media_put_part(${ADMIN}, ${id}, ${"MAIN"}, ${i}::integer, ${data.subarray(i * PART, (i + 1) * PART)}::bytea)`;
  }
  return id;
}
async function upload(slot: string, data: Buffer, kind = "IMAGE") {
  const id = await begin(slot, data, kind);
  await db.$executeRaw`SELECT admin_site_media_publish(${ADMIN}, ${id})`;
  return id;
}

before(async () => {
  if (skip) return;
  await createAndMigrate(root, dbUrl);
  provisionRuntimeRole(dbUrl);
  app = new PrismaClient({ datasources: { db: { url: runtimeRoleUrl(dbUrl) } } });
  ADMIN = (await db.staff.create({ data: { name: "Site media reader", phone: "", email: `sitemediaread-${randomUUID()}@example.test`, role: "ADMIN" } })).id;
  read = await import("./site-media");
});
after(async () => { if (app) await app.$disconnect(); await db.$disconnect(); await root.$disconnect(); });

test("P1 a range read across a part boundary returns exactly those bytes", { skip }, async () => {
  const data = bytes(PART + 1000, 3);
  const id = await upload("home.hero.video", data, "VIDEO");
  const meta = await read.readSpotMeta("home.hero.video", opts());
  assert.deepEqual(meta, { id, contentType: "video/mp4", byteSize: data.length, contentHash: createHash("sha256").update(data).digest("hex"), width: null, height: null });
  assert.deepEqual(await read.readMediaBytes(id, "MAIN", { start: PART - 10, end: PART + 9 }, opts()), data.subarray(PART - 10, PART + 10));
  assert.deepEqual(await read.readMediaBytes(id, "MAIN", { start: 0, end: 1 }, opts()), data.subarray(0, 2));
  assert.deepEqual(await read.readMediaBytes(id, "MAIN", null, opts()), data);
});

test("P2 pending rows are invisible to every read", { skip }, async () => {
  const pending = await begin("photo.basic-wash", bytes(50));
  read.invalidateSiteMedia();
  assert.equal(await read.readSpotMeta("photo.basic-wash", opts()), null);
  assert.equal(await read.readMediaBytes(pending, "MAIN", null, opts()), null);
  const shown = await upload("gallery.about", bytes(40, 1));
  const hidden = await begin("gallery.about", bytes(40, 2));
  const items = await read.listGallery("gallery.about", opts());
  assert.deepEqual(items.map((i) => i.id), [shown]);
  assert.deepEqual(items[0], { id: shown, src: `/api/site-media/item/${shown}`, alt: null, caption: "A caption", width: 4, height: 3 });
  assert.equal(await read.readItemMeta(hidden, opts()), null);
  assert.equal((await read.readItemMeta(shown, opts()))?.id, shown);
  assert.ok((await read.readStorageUsed(opts())) >= 50 + 40 + 40, "storage counts pending uploads too");
});

test("P3 the spot cache keeps a value until it is dropped", { skip }, async () => {
  const first = await upload("photo.full-detailing", bytes(10, 1));
  read.invalidateSiteMedia("photo.full-detailing");
  assert.equal((await read.readSpotMeta("photo.full-detailing", opts()))?.id, first);
  const second = await upload("photo.full-detailing", bytes(10, 2));
  assert.equal((await read.readSpotMeta("photo.full-detailing", opts()))?.id, first, "cached");
  read.invalidateSiteMedia("photo.full-detailing");
  assert.equal((await read.readSpotMeta("photo.full-detailing", opts()))?.id, second);
  assert.equal(await read.readSpotMeta("not.a-spot", opts()), null);
  assert.equal(await read.readItemMeta("not-a-uuid", opts()), null);
  assert.equal(await read.readItemMeta(second, opts()), null, "a spot upload is not a gallery item");
});

// CEO 2026-12-06 "when cropping its not effective changing in the pages": the pages' picture URLs carry each published spot
// upload's version; a new upload is seen once this process drops its cache, which an admin change does at once.
test("P5 spot versions name each published spot upload, and follow a new one once the cache is dropped", { skip }, async () => {
  const data = bytes(30, 7);
  await upload("about.band", data);
  await begin("about.hero", bytes(30, 8)); // pending: not a version
  read.invalidateSiteMedia("about.band");
  const first = await read.readSpotVersions(opts());
  assert.equal(first["about.band"], createHash("sha256").update(data).digest("hex").slice(0, 12));
  assert.equal(first["about.hero"], undefined);
  assert.ok(!Object.keys(first).some((k) => k.startsWith("gallery.")), "gallery photos have their own URLs");
  const next = bytes(30, 9);
  await upload("about.band", next);
  assert.equal((await read.readSpotVersions(opts()))["about.band"], first["about.band"], "cached");
  read.invalidateSiteMedia("about.band");
  assert.equal((await read.readSpotVersions(opts()))["about.band"], createHash("sha256").update(next).digest("hex").slice(0, 12));
});

// Found in the browser check: Next can load this module twice (a page and the admin route each with its own copy), and the
// admin's save must still drop the copy the pages read, or a new crop waits out the 30 s cache.
test("P6 an admin change drops the spot versions and metadata every copy of this module reads", { skip }, async () => {
  const file = require.resolve("./site-media");
  const kept = require.cache[file];
  delete require.cache[file];
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh copy needs the require cache
  const page = require("./site-media") as typeof import("./site-media"); // a second copy, as a page's
  require.cache[file] = kept;
  assert.notEqual(page, read, "two copies");
  await upload("ourwork.band", bytes(20, 1));
  read.invalidateSiteMedia("ourwork.band");
  const first = (await page.readSpotVersions(opts()))["ourwork.band"];
  const firstMeta = await page.readSpotMeta("ourwork.band", opts()); // the picture route's copy
  const next = bytes(20, 2);
  const nextId = await upload("ourwork.band", next);
  read.invalidateSiteMedia("ourwork.band"); // the admin route's copy
  assert.notEqual(first, undefined);
  assert.notEqual(firstMeta?.id, nextId);
  assert.equal((await page.readSpotVersions(opts()))["ourwork.band"], createHash("sha256").update(next).digest("hex").slice(0, 12));
  assert.equal((await page.readSpotMeta("ourwork.band", opts()))?.id, nextId, "the new URL is never answered with the old picture");
});

test("Customer Experiences text has its own admin-only write and survives photo removal", { skip }, async () => {
  const slot = "landing.review-1";
  const service = "Interior wash";
  const quote = "The carpets look great.";
  await assert.rejects(app.$executeRaw`INSERT INTO site_reviews (slot, service, quote) VALUES (${slot}, ${service}, ${quote})`);
  await assert.rejects(app.$executeRaw`SELECT admin_set_site_review(${"unknown-staff"}, ${slot}, ${service}, ${quote})`);
  await app.$executeRaw`SELECT admin_set_site_review(${ADMIN}, ${slot}, ${service}, ${quote})`;
  const id = await upload(slot, bytes(16));
  await app.$executeRaw`SELECT admin_site_media_remove(${ADMIN}, ${id})`;
  const [saved] = await read.readSiteReviews(opts());
  assert.deepEqual(saved, { id: saved.id, slot, reviewer: null, service, quote });
  await assert.rejects(app.$executeRaw`SELECT admin_set_site_review(${ADMIN}, ${slot}, ${service}, ${"x".repeat(221)})`);
});

test("admins can add, edit and delete independent reviews", { skip }, async () => {
  const change = (actor: string, action: string, id: string | null, name: string | null, quote: string | null) =>
    app.$queryRaw<{ id: string }[]>`SELECT admin_change_site_review(${actor}, ${action}, ${id}::uuid, ${name}, NULL, ${quote})::text AS id`;
  await assert.rejects(change("unknown-staff", "add", null, "Jamie", "Clean carpets."));
  await assert.rejects(change(ADMIN, "add", null, null, "Clean carpets."));
  const [{ id }] = await change(ADMIN, "add", null, "Jamie", "Clean carpets.");
  assert.deepEqual((await read.readSiteReviews(opts())).find((row) => row.id === id),
    { id, slot: null, reviewer: "Jamie", service: null, quote: "Clean carpets." });
  await change(ADMIN, "edit", id, "Jamie R.", "Excellent wash.");
  assert.deepEqual((await read.readSiteReviews(opts())).find((row) => row.id === id),
    { id, slot: null, reviewer: "Jamie R.", service: null, quote: "Excellent wash." });
  await change(ADMIN, "delete", id, null, null);
  assert.ok(!(await read.readSiteReviews(opts())).some((row) => row.id === id));
  await assert.rejects(change(ADMIN, "edit", id, "Jamie R.", "Excellent wash."));
});

test("website copy saves overrides and restores defaults with runtime-role permissions", { skip }, async () => {
  const key = "shared.hamburger-menu.about";
  const set = (actor: string, value: string | null) => app.$executeRaw`
    SELECT admin_set_website_copy(${actor}, ${JSON.stringify({ [key]: value })}::jsonb)`;
  await assert.rejects(set("unknown-staff", "Meet us"));
  await assert.rejects(app.$executeRaw`INSERT INTO website_copy (key, value) VALUES (${key}, ${"Meet us"})`);
  await set(ADMIN, "Meet us");
  const rows = () => app.$queryRaw<{ value: string }[]>`SELECT value FROM website_copy WHERE key = ${key}`;
  assert.deepEqual(await rows(), [{ value: "Meet us" }]);
  await set(ADMIN, null);
  assert.deepEqual(await rows(), []);
});
