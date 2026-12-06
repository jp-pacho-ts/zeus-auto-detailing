import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRange, siteMediaResponse, type SpotMeta } from "./site-media";

test("parseRange reads one byte range and refuses what it cannot serve", () => {
  const size = 1000;
  assert.deepEqual(parseRange("bytes=0-1", size), { start: 0, end: 1 });
  assert.deepEqual(parseRange("bytes=100-", size), { start: 100, end: 999 });
  assert.deepEqual(parseRange("bytes=-500", size), { start: 500, end: 999 });
  assert.deepEqual(parseRange("bytes=-5000", size), { start: 0, end: 999 });
  assert.deepEqual(parseRange("bytes=990-5000", size), { start: 990, end: 999 }, "end past the file is clipped");
  assert.equal(parseRange("bytes=1000-", size), "UNSATISFIABLE");
  assert.equal(parseRange("bytes=5-4", size), "UNSATISFIABLE");
  assert.equal(parseRange("bytes=-0", size), "UNSATISFIABLE");
  assert.equal(parseRange(null, size), null);
  assert.equal(parseRange("bytes=0-1,4-5", size), null, "several ranges: send the whole file");
  for (const junk of ["items=0-1", "bytes=a-b", "bytes=-", "bytes= 0-1", "bytes=0x10-20", "bytes=1e3-"]) assert.equal(parseRange(junk, size), null, junk);
});

const meta: SpotMeta = { id: "m1", contentType: "video/mp4", byteSize: 1000, contentHash: "a".repeat(64), width: null, height: null };

test("siteMediaResponse sends a part with its Content-Range, or the whole file", async () => {
  const part = siteMediaResponse({ meta, body: Buffer.from([1, 2]), range: { start: 0, end: 1 }, cache: "SPOT" });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("Content-Range"), "bytes 0-1/1000");
  assert.equal(part.headers.get("Content-Length"), "2");
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), Buffer.from([1, 2]));
  const whole = siteMediaResponse({ meta: { ...meta, contentType: "image/webp", byteSize: 3 }, body: Buffer.from([1, 2, 3]), range: null, cache: "ITEM" });
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get("Content-Range"), null);
  assert.equal(whole.headers.get("Content-Type"), "image/webp");
  assert.equal(whole.headers.get("Cache-Control"), "public, max-age=31536000, immutable");
  assert.equal(part.headers.get("Cache-Control"), "public, max-age=60, stale-while-revalidate=600");
  for (const r of [part, whole]) {
    assert.equal(r.headers.get("ETag"), `"${"a".repeat(64)}"`);
    assert.equal(r.headers.get("Accept-Ranges"), "bytes");
    assert.equal(r.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(r.headers.get("Content-Security-Policy"), "default-src 'none'; sandbox");
    assert.equal(r.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
  }
});

test("siteMediaResponse refuses a content type outside the list", () => {
  assert.throws(() => siteMediaResponse({ meta: { ...meta, contentType: "text/html" }, body: Buffer.alloc(1), range: null, cache: "SPOT" }));
});
