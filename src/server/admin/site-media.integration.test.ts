// Website media admin service (20261205000000_site_media): uploads, re-crop, reset and galleries as the runtime role (zeus_app)
// against real PostgreSQL. Own sibling database (<T007 name>_sitemediaadmin); nothing is dropped. Without T007_TEST_DATABASE_URL
// the tests skip.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createAndMigrate, provisionRuntimeRole, runtimeRoleUrl, siblingDatabaseUrl } from "../catalog-db.fixture";
import { jpeg, png, riff, vp8l } from "../deposit-image.fixture";
import { LOCATION, ascii, mp4 } from "../mp4.fixture";
import { MAX_VIDEO_BYTES, VIDEO_PART_BYTES } from "@/lib/site-media";
import type { AdminServiceError } from "./errors";
import type { StaffActor } from "./context";

const url = process.env.T007_TEST_DATABASE_URL;
const skip = !url;
const dbUrl = url ? siblingDatabaseUrl(url, "sitemediaadmin") : "postgresql://unused@localhost/zeus_t007_unused_sitemediaadmin";
const root = new PrismaClient({ datasources: { db: { url: url || "postgresql://unused@localhost/zeus_t007_unused" } } });
const db = new PrismaClient({ datasources: { db: { url: dbUrl } } }); // owner
let app: PrismaClient; // zeus_app
let s: typeof import("./index");
let read: typeof import("../site-media");
let ADMIN: StaffActor, STAFF: StaffActor;
const opts = () => ({ db: app });
const b64 = (b: Buffer) => b.toString("base64");
const webp = (w = 4, h = 3) => riff([vp8l(w, h)]);
const save = (input: Record<string, unknown>, actor = ADMIN) =>
  s.saveSiteImage(actor, { original: null, copyOriginalFrom: null, crop: null, alt: null, caption: null, ...input }, opts());
async function refused(p: Promise<unknown>, code: string, label: string, field?: string) {
  await assert.rejects(p, (e: unknown) => {
    const err = e as AdminServiceError;
    assert.equal(err.code, code, `${label}: ${String(err.message)}`);
    if (field) assert.ok(JSON.stringify(err.toEnvelope()).includes(`"${field}"`), `${label}: field ${field}`);
    return true;
  }, label);
}
const parts = async (id: string, variant: string) =>
  Buffer.concat((await db.siteMediaPart.findMany({ where: { mediaId: id, variant }, orderBy: { part: "asc" } })).map((p) => Buffer.from(p.data)));

before(async () => {
  if (skip) return;
  await createAndMigrate(root, dbUrl);
  provisionRuntimeRole(dbUrl);
  app = new PrismaClient({ datasources: { db: { url: runtimeRoleUrl(dbUrl) } } });
  const staff = async (role: "ADMIN" | "DETAILER") =>
    (await db.staff.create({ data: { name: `Site media ${role}`, phone: "", email: `sitemediaadmin-${randomUUID()}@example.test`, role } })).id;
  ADMIN = { staffId: await staff("ADMIN"), role: "ADMIN", sessionId: randomUUID() };
  STAFF = { staffId: await staff("DETAILER"), role: "STAFF", sessionId: randomUUID() };
  s = await import("./index");
  read = await import("../site-media");
});
after(async () => { if (app) await app.$disconnect(); await db.$disconnect(); await root.$disconnect(); });

test("A1 a logo must be PNG and a photo WebP", { skip }, async () => {
  await refused(save({ slot: "logo.dark", image: b64(webp()) }), "VALIDATION_ERROR", "webp logo", "image");
  await refused(save({ slot: "photo.basic-wash", image: b64(png(4, 3)) }), "VALIDATION_ERROR", "png photo", "image");
  await refused(save({ slot: "gallery.about", image: b64(jpeg(4, 3)) }), "VALIDATION_ERROR", "jpeg gallery", "image");
  await refused(save({ slot: "photo.basic-wash", image: b64(Buffer.from("<svg onload=alert(1)>")) }), "VALIDATION_ERROR", "not an image", "image");
  const { id } = await save({ slot: "logo.dark", image: b64(png(8, 3)) });
  assert.equal((await db.siteMedia.findUniqueOrThrow({ where: { id } })).contentType, "image/png");
});

test("A2 both copies are stored without trailing bytes, and the spot is published and readable", { skip }, async () => {
  const canary = Buffer.from("CANARY-gps-11.24");
  const { id } = await save({ slot: "photo.full-detailing", image: b64(riff([vp8l(4, 3)], canary)), original: b64(jpeg(8, 6, [], canary)),
    crop: { x: 0, y: 0, w: 8, h: 6, zoom: 1 }, alt: "  A white pickup  " });
  const row = await db.siteMedia.findUniqueOrThrow({ where: { id } });
  assert.deepEqual([row.ready, row.width, row.height, row.alt, row.originalSize !== null], [true, 4, 3, "A white pickup", true]);
  for (const variant of ["MAIN", "ORIGINAL"]) assert.equal((await parts(id, variant)).includes(canary), false, variant);
  assert.equal((await read.readSpotMeta("photo.full-detailing", opts()))?.id, id, "the spot cache was dropped on save");
});

test("A3 a re-crop keeps the original bytes and replaces the main image", { skip }, async () => {
  const first = await save({ slot: "photo.signature-wash", image: b64(webp(4, 3)), original: b64(jpeg(8, 6)) });
  const original = await parts(first.id, "ORIGINAL");
  const second = await save({ slot: "photo.signature-wash", image: b64(webp(8, 6)), copyOriginalFrom: first.id, crop: { x: 1, y: 1, w: 6, h: 4.5, zoom: 1.3 } });
  assert.deepEqual(await parts(second.id, "ORIGINAL"), original);
  assert.equal(await db.siteMedia.count({ where: { id: first.id } }), 0, "the old upload is gone");
  await refused(save({ slot: "photo.signature-wash", image: b64(webp()), original: b64(jpeg()), copyOriginalFrom: second.id }), "VALIDATION_ERROR", "both original sources");
  await refused(save({ slot: "photo.basic-wash", image: b64(webp()), copyOriginalFrom: second.id }), "NOT_FOUND", "original from another spot");
  const got = await s.readSiteMediaOriginal(ADMIN, second.id, opts());
  assert.deepEqual([got.contentType, got.data], ["image/jpeg", original]);
});

test("A4 reset removes the upload and the overview shows the spot as default", { skip }, async () => {
  const { id } = await save({ slot: "photo.exterior-detailing", image: b64(webp()) });
  let overview = await s.getSiteMediaOverview(ADMIN, opts());
  const spot = () => overview.spots.find((x) => x.key === "photo.exterior-detailing")!;
  assert.equal(spot().current?.id, id);
  assert.match(spot().current!.src, /^\/api\/site-media\/spot\/photo\.exterior-detailing\?v=[a-f0-9]{12}$/);
  assert.ok(overview.storageBytes > 0);
  assert.equal(overview.spots.length > 20, true, "every registry spot is listed");
  await s.removeSiteMedia(ADMIN, id, opts());
  overview = await s.getSiteMediaOverview(ADMIN, opts());
  assert.equal(spot().current, null);
  assert.equal(await read.readSpotMeta("photo.exterior-detailing", opts()), null, "the spot cache was dropped on reset");
});

test("A5 gallery add, caption, order and remove round-trip", { skip }, async () => {
  const a = await save({ slot: "gallery.ourwork", image: b64(webp(5, 5)), caption: "Fortuner, ceramic" });
  const b = await save({ slot: "gallery.ourwork", image: b64(webp(6, 6)) });
  await s.setSiteMediaMeta(ADMIN, b.id, { alt: "Blue sedan after a wash", caption: null }, opts());
  await s.orderSiteGallery(ADMIN, "gallery.ourwork", { ids: [b.id, a.id] }, opts());
  let items = (await s.getSiteMediaOverview(ADMIN, opts())).galleries.find((g) => g.key === "gallery.ourwork")!.items;
  assert.deepEqual(items.map((i) => [i.id, i.alt, i.caption]), [[b.id, "Blue sedan after a wash", null], [a.id, null, "Fortuner, ceramic"]]);
  await s.removeSiteMedia(ADMIN, b.id, opts());
  items = (await s.getSiteMediaOverview(ADMIN, opts())).galleries.find((g) => g.key === "gallery.ourwork")!.items;
  assert.deepEqual(items.map((i) => i.id), [a.id]);
  await refused(s.orderSiteGallery(ADMIN, "photo.basic-wash", { ids: [a.id] }, opts()), "VALIDATION_ERROR", "order on a spot");
  await refused(s.removeSiteMedia(ADMIN, randomUUID(), opts()), "NOT_FOUND", "unknown id");
});

test("A6 a staff (detailer) account is refused by the app", { skip }, async () => {
  await refused(save({ slot: "photo.basic-wash", image: b64(webp()) }, STAFF), "FORBIDDEN", "save");
  await refused(s.getSiteMediaOverview(STAFF, opts()), "FORBIDDEN", "overview");
});

test("A7 an unknown slot or a video spot is a validation error", { skip }, async () => {
  for (const slot of ["photo.nope", "home.hero.video", "__proto__", "gallery.nope"]) {
    await refused(save({ slot, image: b64(webp()) }), "VALIDATION_ERROR", slot, "slot");
  }
  await refused(save({ slot: "photo.basic-wash", image: "not base64!" }), "VALIDATION_ERROR", "bad base64", "image");
});

// Videos: started with their size and hash, sent in 4 MiB parts, checked and cleaned on finish.
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
async function upload(slot: string, file: Buffer, hash = sha(file)) {
  const { id, partBytes } = await s.startSiteVideo(ADMIN, { slot, byteSize: file.length, contentHash: hash }, opts());
  assert.equal(partBytes, VIDEO_PART_BYTES);
  for (let n = 0; n * partBytes < file.length; n++) await s.putSiteVideoPart(ADMIN, id, n, file.subarray(n * partBytes, (n + 1) * partBytes), opts());
  return id;
}

test("V1 three parts and finish publish a playable spot whose location box is zeroed", { skip }, async () => {
  const file = mp4({ withLocation: true, mdat: Buffer.alloc(9 * 1024 * 1024, 7) });
  const started = await upload("home.hero.video", file);
  const { id } = await s.finishSiteVideo(ADMIN, started, opts());
  const stored = await parts(id, "MAIN");
  assert.equal(stored.length, file.length, "cleaning keeps every offset");
  assert.equal(stored.includes(ascii(LOCATION)), false, "the coordinates are gone");
  assert.equal((await read.readSpotMeta("home.hero.video", opts()))?.id, id, "published and the spot cache dropped");
  assert.equal(await db.siteMedia.count({ where: { slot: "home.hero.video", ready: false } }), 0, "no pending upload is left behind");
});

test("V2 a retried part replaces itself", { skip }, async () => {
  const file = mp4({ codec: "avc3" });
  const started = await upload("landing.hero.video", file);
  await s.putSiteVideoPart(ADMIN, started, 0, Buffer.alloc(file.length, 1), opts());
  await s.putSiteVideoPart(ADMIN, started, 0, file, opts());
  const { id } = await s.finishSiteVideo(ADMIN, started, opts());
  assert.deepEqual(await parts(id, "MAIN"), file);
});

test("V3 a wrong hash or an HEVC file fails finish and stays unpublished", { skip }, async () => {
  const bad = await upload("home.hero.video-phone", mp4(), sha(Buffer.from("something else")));
  await refused(s.finishSiteVideo(ADMIN, bad, opts()), "VALIDATION_ERROR", "wrong hash", "video");
  const hevc = await upload("home.hero.video-phone", mp4({ codec: "hvc1" }));
  await refused(s.finishSiteVideo(ADMIN, hevc, opts()), "VALIDATION_ERROR", "hevc", "video");
  assert.equal(await db.siteMedia.count({ where: { slot: "home.hero.video-phone", ready: true } }), 0);
  await refused(s.finishSiteVideo(STAFF, hevc, opts()), "FORBIDDEN", "staff finish");
});

test("V4 a part over 4 MB or a start over 50 MB is refused", { skip }, async () => {
  await refused(s.startSiteVideo(ADMIN, { slot: "home.hero.video", byteSize: MAX_VIDEO_BYTES + 1, contentHash: sha(Buffer.from("x")) }, opts()), "VALIDATION_ERROR", "over 50 MB", "byteSize");
  await refused(s.startSiteVideo(ADMIN, { slot: "photo.basic-wash", byteSize: 10, contentHash: sha(Buffer.from("x")) }, opts()), "VALIDATION_ERROR", "image spot", "slot");
  const { id } = await s.startSiteVideo(ADMIN, { slot: "home.hero.video", byteSize: VIDEO_PART_BYTES + 10, contentHash: sha(Buffer.from("x")) }, opts());
  await refused(s.putSiteVideoPart(ADMIN, id, 0, Buffer.alloc(VIDEO_PART_BYTES + 1), opts()), "VALIDATION_ERROR", "part over 4 MB");
  await refused(s.putSiteVideoPart(ADMIN, id, 13, Buffer.alloc(1), opts()), "VALIDATION_ERROR", "part number");
});
