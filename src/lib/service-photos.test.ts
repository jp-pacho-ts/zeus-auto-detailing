// Service photos and long descriptions (20261130000000): the admin schemas match the database text rule (service_media_text_ok).
import assert from "node:assert/strict";
import { test } from "node:test";
import { ServiceGalleryOrderSchema, ServicePhotoCaptionSchema, ServicePhotoUploadSchema, ServiceUpdateSchema } from "./admin-validation";

const update = { name: "Basic Wash", category: "WASH", offers: [] };
const long = (v: unknown) => ServiceUpdateSchema.safeParse({ ...update, longDescription: v });

test("the long description is optional, keeps paragraphs, trims, normalizes line ends and treats blank as none", () => {
  const omitted = ServiceUpdateSchema.parse(update);
  assert.equal("longDescription" in omitted && omitted.longDescription !== undefined, false, "left out means: do not change it");
  assert.equal(long("  One.\r\n\r\nTwo.\tTabbed.  ").data?.longDescription, "One.\n\nTwo.\tTabbed.");
  assert.equal(long("   \n ").data?.longDescription, null);
  assert.equal(long(null).data?.longDescription, null);
  assert.equal(long("x".repeat(4000)).success, true);
  for (const bad of ["x".repeat(4001), "bell\u0007", "nul\u0000", "c1\u0085", 5]) assert.equal(long(bad).success, false, JSON.stringify(bad));
});

test("the time line is optional, one trimmed line of at most 40 characters; blank is none", () => {
  const time = (v: unknown) => ServiceUpdateSchema.safeParse({ ...update, durationLabel: v });
  assert.equal(ServiceUpdateSchema.parse(update).durationLabel, undefined, "left out means: do not change it");
  assert.equal(time("  1–2 days ").data?.durationLabel, "1–2 days");
  assert.equal(time("  ").data?.durationLabel, null);
  assert.equal(time(null).data?.durationLabel, null);
  assert.equal(time("x".repeat(40)).success, true);
  for (const bad of ["x".repeat(41), "two\nlines", "tab\there", 45]) assert.equal(time(bad).success, false, JSON.stringify(bad));
});

test("captions are one trimmed line of at most 120 characters; blank is none", () => {
  const cap = (v: unknown) => ServicePhotoCaptionSchema.safeParse({ caption: v });
  assert.equal(cap("  Toyota Fortuner, 35% shade ").data?.caption, "Toyota Fortuner, 35% shade");
  assert.equal(cap("  ").data?.caption, null);
  assert.equal(cap("x".repeat(120)).success, true);
  for (const bad of ["x".repeat(121), "two\nlines", "tab\there", undefined]) assert.equal(cap(bad).success, false, JSON.stringify(bad));
});

test("an upload names its kind and carries base64 only; the order is a list of at most six ids", () => {
  assert.equal(ServicePhotoUploadSchema.parse({ kind: "GALLERY", image: "iVBORw0KGgo=" }).caption, null);
  for (const bad of [{ kind: "BANNER", image: "AAAA" }, { kind: "COVER", image: "" }, { kind: "COVER", image: "data:image/png;base64,AAAA" }, { kind: "COVER", image: "AAAA", name: "x.png" }])
    assert.equal(ServicePhotoUploadSchema.safeParse(bad).success, false, JSON.stringify(bad));
  const id = "0b8b3b3e-2b1a-4e5c-9f00-000000000001";
  assert.equal(ServiceGalleryOrderSchema.safeParse({ photoIds: Array(6).fill(id) }).success, true);
  assert.equal(ServiceGalleryOrderSchema.safeParse({ photoIds: Array(7).fill(id) }).success, false);
  assert.equal(ServiceGalleryOrderSchema.safeParse({ photoIds: ["nope"] }).success, false);
});
