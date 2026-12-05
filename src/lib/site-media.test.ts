import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { inspectDepositImage } from "@/server/deposit-image";
import { SITE_GALLERIES, SITE_SPOTS, itemSrc, siteGallery, siteSpot, spotSrc } from "./site-media";

test("every spot's fallback file exists and its crop shape matches the file", () => {
  for (const s of SITE_SPOTS) {
    const bytes = readFileSync(path.join("public", s.fallback));
    if (s.kind === "VIDEO") {
      assert.equal(s.format, "mp4", s.key);
      assert.equal(s.aspect, null, s.key);
      continue;
    }
    const img = inspectDepositImage(bytes);
    assert.ok(img.ok, s.key);
    if (s.aspect === null) continue;
    // A gallery's fixed photo is cropped to the gallery's cells (CEO 2026-12-06), whatever shape its shipped file has.
    const cell = SITE_GALLERIES.find((g) => g.fixed.includes(s.key))?.aspect;
    assert.ok(Math.abs(s.aspect - (cell ?? img.width / img.height)) < 0.01, `${s.key}: ${s.aspect} vs ${img.width}x${img.height}`);
  }
});

test("logos are PNG with a free crop; photos are WebP; videos are MP4", () => {
  for (const s of SITE_SPOTS) {
    if (s.key.startsWith("logo.")) assert.deepEqual([s.format, s.aspect], ["png", null], s.key);
    else if (s.kind === "IMAGE") assert.equal(s.format, "webp", s.key);
  }
});

test("keys are unique, well formed and at most 64 characters", () => {
  const keys = [...SITE_SPOTS.map((s) => s.key), ...SITE_GALLERIES.map((g) => g.key)];
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.match(k, /^[a-z0-9]+(\.[a-z0-9-]+)+$/, k);
  for (const k of keys) assert.ok(k.length <= 64, k);
  for (const g of SITE_GALLERIES) assert.ok(g.key.startsWith("gallery."), g.key);
  for (const s of SITE_SPOTS) assert.ok(!s.key.startsWith("gallery."), s.key);
});

test("each poster belongs to a video spot", () => {
  const posters = SITE_SPOTS.filter((s) => s.posterOf);
  assert.deepEqual(posters.map((s) => s.key).sort(), ["home.hero.poster", "home.hero.poster-phone", "landing.hero.poster", "landing.hero.poster-phone"]);
  for (const p of posters) assert.equal(siteSpot(p.posterOf!)?.kind, "VIDEO", p.key);
});

test("lookups ignore prototype keys", () => {
  for (const k of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
    assert.equal(siteSpot(k), undefined, k);
    assert.equal(siteGallery(k), undefined, k);
  }
  assert.equal(siteSpot("logo.dark")?.fallback, "/images/logo.png");
  assert.equal(siteGallery("gallery.partners")?.page, "Partners");
});

test("public URLs", () => {
  assert.equal(spotSrc("logo.dark"), "/api/site-media/spot/logo.dark");
  assert.equal(itemSrc("abc"), "/api/site-media/item/abc");
});

// Files under public/ that stay in code (CEO 2026-12-05): payment QR codes, the hand-cut footer wordmark, kiosk icons, and
// the /media/preview clips of landing-video-pass.ts, which no page uses.
const KEPT = [/\/images\/payment\//, /zeus-wordmark-mask\.png/, /\/kiosk\//, /\/media\/preview\//];
const SCANNED = ["src/components", "src/app", "src/server/notifications", "src/config"];
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

test("no component still hard-codes a public media path outside the registry", () => {
  const found: string[] = [];
  for (const file of SCANNED.flatMap(files)) {
    for (const m of readFileSync(file, "utf8").matchAll(/\/(?:media|images)\/[\w./${}-]*\.(?:png|jpe?g|webp|mp4|webm|gif|svg)/g)) {
      if (!KEPT.some((k) => k.test(m[0]))) found.push(`${file}: ${m[0]}`);
    }
  }
  assert.deepEqual(found, []);
});
