import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { inspectDepositImage } from "@/server/deposit-image";
import { PAGE_SHAPES, SITE_GALLERIES, SITE_SPOTS, itemSrc, setSpotVersions, siteGallery, siteSpot, spotSrc } from "./site-media";

test("shipped fallback files exist and match their crop shapes", () => {
  for (const s of SITE_SPOTS) {
    if (!s.fallback) {
      assert.deepEqual([s.page, s.kind, s.aspect], ["About", "IMAGE", 8], s.key);
      continue;
    }
    const bytes = readFileSync(path.join("public", s.fallback));
    if (s.kind === "VIDEO") {
      assert.equal(s.format, "mp4", s.key);
      assert.equal(s.aspect, null, s.key);
      continue;
    }
    const img = inspectDepositImage(bytes);
    assert.ok(img.ok, s.key);
    if (s.aspect === null) continue;
    // A photo with a measured page box crops to that box (tested below); the others to their file's shape.
    if (PAGE_SHAPES[s.key]) continue;
    assert.ok(Math.abs(s.aspect - img.width / img.height) < 0.01, `${s.key}: ${s.aspect} vs ${img.width}x${img.height}`);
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

// CEO 2026-12-06 "when cropping its not effective changing in the pages": the spot URL never changed, so the browser and Next's
// image optimizer kept the old picture for minutes. The URL now names the published upload, so a new crop is a new URL.
test("a spot URL carries its upload's version; a shipped file keeps the plain URL", () => {
  setSpotVersions({ "about.hero": "abc123def456" });
  try {
    assert.equal(spotSrc("about.hero"), "/api/site-media/spot/about.hero?v=abc123def456");
    assert.equal(spotSrc("landing.about"), "/api/site-media/spot/landing.about");
  } finally {
    setSpotVersions({});
  }
  assert.equal(spotSrc("about.hero"), "/api/site-media/spot/about.hero");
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

// CEO 2026-12-06: a photo is cropped to the shape it has on the website, not to its file's shape. Shapes measured in the
// browser (desktop 1920x1080, phone 390x844); a phone shape only where it differs.
test("every page photo crops to its measured page box, with a phone shape where phones differ", () => {
  for (const s of SITE_SPOTS) {
    if (s.kind !== "IMAGE" || s.aspect === null || s.key.startsWith("photo.")) continue;
    const shape = PAGE_SHAPES[s.key];
    assert.ok(shape, `${s.key} has a measured page shape`);
    assert.equal(s.aspect, shape[0], s.key);
    assert.equal(s.phoneAspect, shape[1], s.key);
  }
  assert.deepEqual([siteSpot("about.hero")?.aspect, siteSpot("about.hero")?.phoneAspect], [1.76, 0.48]);
  assert.deepEqual([siteSpot("partners.arcane")?.aspect, siteSpot("partners.arcane")?.phoneAspect], [0.8, 4 / 3]);
  assert.deepEqual([siteSpot("landing.review-1")?.aspect, siteSpot("landing.review-1")?.phoneAspect], [4 / 3, undefined]);
  assert.deepEqual([siteSpot("partners.gallery-1")?.aspect, siteSpot("partners.gallery-1")?.phoneAspect], [1, undefined]);
  assert.equal(siteSpot("landing.hero.poster-phone")?.aspect, 0.48);
  // Shared service-card photos keep their file's 4:3: they fill boxes of several shapes.
  assert.equal(siteSpot("photo.basic-wash")?.aspect, 4 / 3);
  assert.equal(siteSpot("about.hero")?.position, undefined);
  assert.equal(siteSpot("landing.review-1")?.position, "55% 35%");
});
