import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { handleItemRequest, handleSpotRequest, type SiteMediaDeps } from "./site-media-routes";
import type { SpotMeta } from "./site-media";

const calls: string[] = [];
const VIDEO = Buffer.from(Array.from({ length: 100 }, (_, i) => i));
const videoMeta: SpotMeta = { id: "11111111-1111-4111-8111-111111111111", contentType: "video/mp4", byteSize: 100, contentHash: "c".repeat(64), width: null, height: null };
const deps = (published: Record<string, SpotMeta> = {}): SiteMediaDeps => ({
  limit: () => {},
  readSpotMeta: async (key) => { calls.push(`spot:${key}`); return published[key] ?? null; },
  readItemMeta: async (id) => { calls.push(`item:${id}`); return null; },
  readMediaBytes: async (id, _variant, range) => { calls.push(`bytes:${id}`); return range ? VIDEO.subarray(range.start, range.end + 1) : VIDEO; },
});
const get = (headers: Record<string, string> = {}) => new Request("http://local.test/x", { headers });

test("R1 an unknown spot is 404", async () => {
  assert.equal((await handleSpotRequest(get(), "photo.not-a-spot", deps())).status, 404);
});

test("R2 unknown or hostile keys are 404 before any database read", async () => {
  calls.length = 0;
  for (const key of ["__proto__", "constructor", "..%2F..%2Fpackage.json", "../../package.json", "a".repeat(65), "gallery.ourwork", ""]) {
    assert.equal((await handleSpotRequest(get(), key, deps())).status, 404, key);
  }
  assert.deepEqual(calls, []);
});

test("R3 with no upload the spot serves today's file with an ETag, and a matching If-None-Match gives 304", async () => {
  const file = readFileSync("public/media/landing/full-detailing.webp");
  const res = await handleSpotRequest(get(), "photo.full-detailing", deps());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "image/webp");
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), file);
  const etag = `"${createHash("sha256").update(file).digest("hex")}"`;
  assert.equal(res.headers.get("ETag"), etag);
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=60, stale-while-revalidate=600");
  const again = await handleSpotRequest(get({ "If-None-Match": etag }), "photo.full-detailing", deps());
  assert.equal(again.status, 304);
  assert.equal(again.headers.get("ETag"), etag);
  const logo = await handleSpotRequest(get(), "logo.light", deps());
  assert.equal(logo.headers.get("Content-Type"), "image/png");
  const poster = await handleSpotRequest(get(), "home.hero.poster", deps());
  assert.equal(poster.headers.get("Content-Type"), "image/jpeg");
});

test("R4 an unpublished video spot redirects to its file; a published one serves ranges", async () => {
  const res = await handleSpotRequest(get(), "landing.hero.video", deps());
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("Location"), "/media/landing-hero/zeus-cut-1080.mp4");
  const published = deps({ "landing.hero.video": videoMeta });
  const part = await handleSpotRequest(get({ Range: "bytes=0-1" }), "landing.hero.video", published);
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("Content-Range"), "bytes 0-1/100");
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), Buffer.from([0, 1]));
  const past = await handleSpotRequest(get({ Range: "bytes=100-" }), "landing.hero.video", published);
  assert.equal(past.status, 416);
  assert.equal(past.headers.get("Content-Range"), "bytes */100");
  const same = await handleSpotRequest(get({ "If-None-Match": `"${"c".repeat(64)}"` }), "landing.hero.video", published);
  assert.equal(same.status, 304);
});

test("R5 a malformed or unknown item id is 404; read failures are 503 and rate limits 429", async () => {
  assert.equal((await handleItemRequest(get(), "not-a-uuid", deps())).status, 404);
  assert.equal((await handleItemRequest(get(), videoMeta.id, deps())).status, 404);
  const failing: SiteMediaDeps = { ...deps({ "photo.full-detailing": videoMeta }), readMediaBytes: async () => { throw new Error("db down"); } };
  const down = await handleSpotRequest(get(), "photo.full-detailing", failing);
  assert.equal(down.status, 503);
  assert.equal(down.headers.get("Retry-After"), "10");
  const limited: SiteMediaDeps = { ...deps(), limit: () => { throw Object.assign(new Error("slow down"), { code: "RATE_LIMITED" }); } };
  assert.equal((await handleSpotRequest(get(), "photo.full-detailing", limited)).status, 429);
});

// A 50 MB hero video must never be read whole for one request: Chrome's first request is "bytes=0-".
const PART = 4 * 1024 * 1024;
const BIG = Buffer.alloc(PART * 2 + 10, 7);
const bigMeta: SpotMeta = { ...videoMeta, byteSize: BIG.length };
const ranges: string[] = [];
const bigDeps = (): SiteMediaDeps => ({
  ...deps({ "landing.hero.video": bigMeta }),
  readMediaBytes: async (_id, _variant, range) => {
    ranges.push(range ? `${range.start}-${range.end}` : "all");
    return range ? BIG.subarray(range.start, range.end + 1) : BIG;
  },
});

test("R6 an open or large range gets at most one 4 MiB part", async () => {
  ranges.length = 0;
  const res = await handleSpotRequest(get({ Range: "bytes=0-" }), "landing.hero.video", bigDeps());
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("Content-Range"), `bytes 0-${PART - 1}/${BIG.length}`);
  assert.equal((await res.arrayBuffer()).byteLength, PART);
  const tail = await handleSpotRequest(get({ Range: `bytes=${PART * 2}-` }), "landing.hero.video", bigDeps());
  assert.equal(tail.headers.get("Content-Range"), `bytes ${PART * 2}-${BIG.length - 1}/${BIG.length}`);
  assert.deepEqual(ranges, [`0-${PART - 1}`, `${PART * 2}-${BIG.length - 1}`], "never the whole file");
});

test("R7 a request with no range streams the file part by part", async () => {
  ranges.length = 0;
  const res = await handleSpotRequest(get(), "landing.hero.video", bigDeps());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Length"), String(BIG.length));
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), BIG);
  assert.deepEqual(ranges, [`0-${PART - 1}`, `${PART}-${PART * 2 - 1}`, `${PART * 2}-${BIG.length - 1}`]);
});

test("an optional About row serves only a published image", async () => {
  const slot = "about.service-tint";
  assert.equal((await handleSpotRequest(get(), slot, deps())).status, 404);
  const meta = { ...videoMeta, contentType: "image/webp" };
  const response = await handleSpotRequest(get(), slot, deps({ [slot]: meta }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "image/webp");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), VIDEO);
});
