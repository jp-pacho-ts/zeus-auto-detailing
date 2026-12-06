import type { SiteSpot } from "@/lib/site-media";

// The crop frame of the Website CMS crop dialog, in the source image's pixels. At zoom 1 the frame is the largest rectangle of the
// spot's shape that fits the image (centred on cx, cy); zoom z makes it z times smaller. The frame never leaves the image.
// aspect null (logos): the frame has the image's own shape, so zoom 1 is the whole image.
const round = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

export function cropSource(img: { w: number; h: number }, aspect: number | null, view: { zoom: number; cx: number; cy: number }) {
  const a = aspect ?? img.w / img.h, zoom = Math.max(1, view.zoom);
  const [bw, bh] = img.w / img.h > a ? [img.h * a, img.h] : [img.w, img.w / a];
  const sw = round(bw / zoom), sh = round(bh / zoom);
  // Rounded after the clamp, the start may not pass the last whole hundredth that still fits.
  const start = (c: number, size: number, edge: number) => Math.min(round(clamp(c - size / 2, 0, edge - size)), Math.floor((edge - size) * 100) / 100);
  return { sx: start(view.cx, sw, img.w), sy: start(view.cy, sh, img.h), sw, sh };
}

// The saved image's size: longest edge at most 2560 px for photos and 1600 px for logos; never larger than the crop.
export function outputSize(sw: number, sh: number, format: "webp" | "png") {
  const scale = Math.min(1, (format === "png" ? 1600 : 2560) / Math.max(sw, sh));
  return { w: Math.max(1, Math.round(sw * scale)), h: Math.max(1, Math.round(sh * scale)) };
}

// Logos are saved as PNG so their transparent corners stay transparent; every other photo as WebP.
export const cropOutputType = (format: SiteSpot["format"]) => (format === "png" ? "image/png" : "image/webp");

// The part of a desktop-shaped crop a phone shows: the phone box's shape, as large as fits, placed like CSS object-fit: cover
// with the picture's object-position ("55% 35%"; centred when unset). In the crop's own pixels (box).
export function phoneGuide(box: { w: number; h: number }, phoneAspect: number, position?: string) {
  const [px, py] = (position ?? "50% 50%").split(" ").map((p) => Number.parseFloat(p) / 100);
  if (box.w / box.h > phoneAspect) {
    const w = box.h * phoneAspect;
    return { x: (box.w - w) * px, y: 0, w, h: box.h };
  }
  const h = box.w / phoneAspect;
  return { x: 0, y: (box.h - h) * py, w: box.w, h };
}
