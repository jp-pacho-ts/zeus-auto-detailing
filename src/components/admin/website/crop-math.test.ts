import assert from "node:assert/strict";
import { test } from "node:test";
import { siteSpot } from "@/lib/site-media";
import { cropOutputType, cropSource, outputSize, phoneGuide } from "./crop-math";

test("C1 zoom 1 with a 4:3 frame on a 3:2 photo crops the sides equally", () => {
  const r = cropSource({ w: 3000, h: 2000 }, 4 / 3, { zoom: 1, cx: 1500, cy: 1000 });
  assert.deepEqual([r.sy, r.sw, r.sh], [0, 2666.67, 2000]);
  assert.ok(Math.abs(r.sx - 166.67) <= 0.01 && Math.abs(r.sx - (3000 - r.sx - r.sw)) <= 0.011, `equal sides: ${r.sx}`);
});

test("C2 the frame never leaves the image at any zoom or centre", () => {
  const img = { w: 1200, h: 1600 };
  for (const aspect of [16 / 9, 1, 1067 / 1600]) {
    for (const zoom of [1, 1.5, 3, 8]) {
      for (const [cx, cy] of [[-500, -500], [0, 0], [600, 800], [1200, 1600], [99999, 5]]) {
        const r = cropSource(img, aspect, { zoom, cx, cy });
        assert.ok(r.sx >= 0 && r.sy >= 0 && r.sx + r.sw <= img.w + 0.01 && r.sy + r.sh <= img.h + 0.01, `${aspect} ${zoom} ${cx},${cy}: ${JSON.stringify(r)}`);
        assert.ok(Math.abs(r.sw / r.sh - aspect) < 0.01, "keeps the shape");
      }
    }
  }
  const z = cropSource(img, 1, { zoom: 0.2, cx: 600, cy: 800 });
  assert.equal(z.sw, 1200, "zoom below 1 is 1");
});

test("C3 null aspect keeps the whole image", () => {
  assert.deepEqual(cropSource({ w: 800, h: 300 }, null, { zoom: 1, cx: 0, cy: 0 }), { sx: 0, sy: 0, sw: 800, sh: 300 });
  const zoomed = cropSource({ w: 800, h: 300 }, null, { zoom: 2, cx: 400, cy: 150 });
  assert.deepEqual(zoomed, { sx: 200, sy: 75, sw: 400, sh: 150 });
});

test("C4 outputSize caps webp at 2560 and png at 1600 and never upscales", () => {
  assert.deepEqual(outputSize(4000, 3000, "webp"), { w: 2560, h: 1920 });
  assert.deepEqual(outputSize(3000, 4000, "png"), { w: 1200, h: 1600 });
  assert.deepEqual(outputSize(640, 480, "webp"), { w: 640, h: 480 });
  assert.deepEqual(outputSize(0.4, 0.4, "png"), { w: 1, h: 1 });
});

test("crop output keeps alpha for PNG spots", () => {
  assert.equal(cropOutputType(siteSpot("logo.dark")!.format), "image/png");
  assert.equal(cropOutputType(siteSpot("logo.light")!.format), "image/png");
  assert.equal(cropOutputType(siteSpot("photo.basic-wash")!.format), "image/webp");
});

// CEO 2026-12-06: the crop is the picture's desktop shape; the guide marks what a phone shows of it (object-fit: cover at the
// picture's object-position).
test("C5 the phone guide is the phone box's shape, inside the crop, placed by the picture's focal point", () => {
  assert.deepEqual(phoneGuide({ w: 800, h: 450 }, 0.5), { x: 287.5, y: 0, w: 225, h: 450 });
  assert.deepEqual(phoneGuide({ w: 800, h: 450 }, 0.5, "0% 50%"), { x: 0, y: 0, w: 225, h: 450 });
  assert.deepEqual(phoneGuide({ w: 800, h: 450 }, 0.5, "40% 40%"), { x: 230, y: 0, w: 225, h: 450 });
  // A phone box wider than the desktop one: a band across the crop.
  assert.deepEqual(phoneGuide({ w: 400, h: 500 }, 4 / 3, "50% 35%"), { x: 0, y: 70, w: 400, h: 300 });
  // The same shape: the whole crop.
  assert.deepEqual(phoneGuide({ w: 400, h: 300 }, 4 / 3), { x: 0, y: 0, w: 400, h: 300 });
});
