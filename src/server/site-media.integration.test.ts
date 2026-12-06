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
