import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { BookingCatalog, ServicePackage } from "@/types/catalog-contracts";
// The page imports its stylesheet; Next bundles it, node:test only needs it to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { LandingPage } = require("./landing-page") as typeof import("./landing-page");

const offer = { vehicleCategoryId: "s", onlineBooking: "PRICED", state: "OFFERED", unitPriceCentavos: 50000, pickupPriceCentavos: undefined, duration: { kind: "TIMED", minutes: 45 } };
const service = (id: string, name: string, category: string) => ({ id, slug: id, name, category, type: "BASE", unit: "VEHICLE", description: null, inclusions: [], offers: [offer] }) as unknown as ServicePackage;
const catalog = { catalogReleaseId: "release", catalogVersion: 1, vehicleCategories: [{ id: "s", code: "S", name: "Small" }], services: [service("wash", "Basic Wash", "WASH"), service("gloss", "Graphene Coat", "GRAPHENE"), service("tint", "Window Tint", "TINT")], addOnCompatibility: [] } as unknown as BookingCatalog;
const page = (status: "OPEN" | "PAUSED" | "UNKNOWN") => renderToStaticMarkup(createElement(LandingPage, { catalog, status }));
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

test("LuxAuto page: one local service H1, genuine workshop photos and labelled proof slots", () => {
  const html = page("OPEN"), words = text(html);
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  // LE 2026-11-20: a premium hook leads, and the H1 still names the local service in visible text (no aria-label override).
  assert.match(html, /<h1 id="landing-hero-title">.*Beyond clean.*Premium car &amp; motorcycle detailing in Tacloban City.*<\/h1>/);
  assert.equal(html.match(/class="landing-hero-line(?: [^"]+)?"/g)?.length, 2);
  assert.doesNotMatch(html, /landing-hero-wordmark|landing-hero-beam|landing-letter-mask/);
  assert.match(html, /id="gallery"/);
  assert.match(words, /Gallery photos will appear here\./);
  assert.match(words, /Customer feedback will appear here\./);
  assert.doesNotMatch(html, /<blockquote|aggregateRating|reviewCount|design dependency/);
  assert.doesNotMatch(words, /[—–]|!/);
  assert.doesNotMatch(words, /coming soon/i);
  assert.doesNotMatch(html, /quoteToken|catalogReleaseId|"release"/);
});

test("gold budget: header CTA is neutral; gold only on hero, band and phone-bar pills", () => {
  const html = page("OPEN");
  assert.match(html, /class="landing-pill landing-outline landing-header-cta" href="\/book">Book now</);
  assert.equal(html.match(/landing-pill landing-gold/g)?.length, 3);
});

test("closing section offers Book now, Manage booking and a call link in every booking state", () => {
  for (const status of ["OPEN", "PAUSED", "UNKNOWN"] as const) {
    const html = page(status);
    const band = html.match(/<section id="book-your-visit"[\s\S]*?<\/section>/)?.[0];
    assert.ok(band);
    assert.match(band, /id="landing-band-title" aria-label="Ready for a detail\?"/);
    // The label sits inside the rolling-label spans (landing-k-label).
    assert.match(band, /href="\/book">(?:<span[^>]*>)*Book now/);
    assert.match(band, /href="\/book\/manage">Manage booking/);
    assert.match(band, /href="tel:\+639300162234">Call 0930 016 2234/);
    assert.doesNotMatch(band, /Online booking is paused|We could not check online booking/);
  }
});

test("booking states reach every pill and card arrow; PAUSED arrows call the shop", () => {
  assert.match(page("OPEN"), /class="landing-arrow" href="\/book\?service=wash" aria-label="Book Basic Wash"/);
  const paused = page("PAUSED");
  assert.match(paused, /class="landing-arrow" href="tel:\+639300162234" aria-label="Call to book Basic Wash"/);
  assert.match(paused, /Online booking is paused\. Call or message us to book\./);
  assert.doesNotMatch(paused, /Book online, or call/);
  const unknown = page("UNKNOWN");
  assert.match(unknown, /We could not check online booking just now\./);
  assert.match(unknown, /aria-label="Book Basic Wash"/);
});

test("no JS: toggles remain disabled until hydration and the closing workshop image is visible without doors", () => {
  const html = page("OPEN");
  assert.match(html, /<button type="button" class="landing-toggle" aria-pressed="false" disabled="">/);
  assert.match(html, /class="landing-band-media"><img src="\/api\/site-media\/spot\/landing\.band"/);
  assert.match(html, /alt="Detailer machine-polishing the hood of a white pickup"/);
  assert.doesNotMatch(html, /class="landing-door/);
});

test("photos (17.13): a photo only on its own service, lazy next/image with size and alt; other services use compact price rows", () => {
  const services = [service("s1", "Basic Wash", "WASH"), service("s2", "Premium Wash", "WASH"), service("s3", "Kenzo", "GRAPHENE"), service("s4", "Regular Tint", "TINT")];
  ["basic-wash", "premium-wash", "kenzo-graphene", "regular-tint"].forEach((slug, i) => { services[i].slug = slug; });
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog: { ...catalog, services } as unknown as BookingCatalog, status: "OPEN" }));
  // Editorial process/coating images are separate from slug-bound catalog cards (P1-89 D4).
  const servicesHtml = html.slice(html.indexOf('id="services"'), html.indexOf('id="coatings"'));
  const imgs = servicesHtml.match(/<img [^>]*url=%2Fapi%2Fsite-media%2Fspot%2Fphoto\.[^>]+>/g) ?? [];
  assert.deepEqual(imgs.map((img) => img.match(/url=%2Fapi%2Fsite-media%2Fspot%2Fphoto\.([a-z-]+)/)?.[1]).sort(), ["basic-wash", "kenzo-graphene"]);
  for (const img of imgs) {
    assert.match(img, /loading="lazy"/);
    assert.doesNotMatch(img, /fetchPriority|fetchpriority/);
    assert.match(img, /width="1600" height="1200"/);
    assert.match(img, /sizes="\(max-width: 767px\) 100vw, \(max-width: 1264px\) 50vw, 600px"/);
  }
  assert.match(html, /alt="Kenzo coating kit: base and top bottles, Strip panel-prep spray, applicator and card"/);
  assert.equal(servicesHtml.match(/landing-service-card--compact/g)?.length, 2);
});

test("photo files (17.13): one 4:3 WebP per mapped service, under 250 KB, with no EXIF, XMP or ICC chunk", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync, readdirSync } = require("node:fs") as typeof import("node:fs");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { LANDING_PHOTOS } = require("./landing-photos") as typeof import("./landing-photos");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { siteSpot } = require("@/lib/site-media") as typeof import("@/lib/site-media");
  // Each photo is a website CMS spot; its shipped file is the spot's fallback.
  const sources = Object.values(LANDING_PHOTOS).map((p) => siteSpot(p.src.replace("/api/site-media/spot/", ""))!.fallback);
  assert.equal(new Set(sources).size, sources.length, "no photo on two different services");
  // public/ is served as-is: the folder holds only the mapped photos, never notes or originals (N10).
  assert.deepEqual(readdirSync("public/media/landing").sort(), sources.map((src) => src.replace("/media/landing/", "")).sort());
  for (const src of sources) {
    const file = readFileSync(`public${src}`);
    assert.equal(file.toString("latin1", 0, 4) + file.toString("latin1", 8, 12), "RIFFWEBP", src);
    assert.ok(file.length < 250 * 1024, `${src} is ${file.length} bytes`);
    const chunks: string[] = [];
    for (let at = 12; at + 8 <= file.length; at += 8 + file.readUInt32LE(at + 4) + (file.readUInt32LE(at + 4) & 1)) chunks.push(file.toString("latin1", at, at + 4));
    assert.deepEqual(chunks, ["VP8 "], src);
    // Simple-format VP8 frame header: 14-bit width and height at bytes 26 and 28.
    assert.deepEqual([file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff], [1600, 1200], src);
  }
});

test("photos: a slug that names an Object prototype key renders a compact price row", () => {
  const services = [service("p1", "Odd Wash", "WASH"), service("p2", "Odd Coat", "GRAPHENE")];
  services[0].slug = "constructor"; services[1].slug = "__proto__";
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog: { ...catalog, services } as unknown as BookingCatalog, status: "OPEN" }));
  const servicesHtml = html.slice(html.indexOf('id="services"'), html.indexOf('id="coatings"'));
  assert.doesNotMatch(servicesHtml, /url=%2Fapi%2Fsite-media%2Fspot%2Fphoto\./);
  assert.equal(servicesHtml.match(/landing-service-card--compact/g)?.length, 2);
});

test("coatings summaries use the same arrow icon as the cards, never a text glyph (UI/UX P1-89 copy note)", () => {
  // P1-90 F1: the comparison lists packages with catalog inclusions, so the fixture gives two packages inclusions.
  const withInclusions = (id: string, name: string) => ({ ...service(id, name, "GRAPHENE"), inclusions: ["Decon wash"] }) as unknown as ServicePackage;
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog: { ...catalog, services: [withInclusions("gloss", "Graphene Coat"), withInclusions("gloss2", "Graphene Top")] } as unknown as BookingCatalog, status: "OPEN" }));
  assert.doesNotMatch(text(html), /↗/);
  const coatings = html.slice(html.indexOf('id="coatings"'), html.indexOf('id="gallery"'));
  assert.match(coatings, /class="landing-text-link" href="[^"]+">Book Graphene Coat<svg[^>]*aria-hidden="true"/);
});

test("CEO rule A on the page: services cards and coatings summaries say 'Price depends on size' before a size is chosen", () => {
  const sized = { ...service("eclipse", "Eclipse", "GRAPHENE"), inclusions: ["Decon wash"], offers: [{ ...offer, vehicleCategoryId: "s", unitPriceCentavos: 1170000 }, { ...offer, vehicleCategoryId: "m", unitPriceCentavos: 1215000 }] } as unknown as ServicePackage;
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog: { ...catalog, vehicleCategories: [{ id: "s", code: "S", name: "Small" }, { id: "m", code: "M", name: "Medium" }], services: [sized, { ...service("kenzo", "Kenzo", "GRAPHENE"), inclusions: ["Decon wash"] }] } as unknown as BookingCatalog, status: "OPEN" }));
  // The Graphene tab card and the responsive Coatings package panel both show the same price state.
  assert.equal(html.match(/<p class="landing-price"[^>]*>Price depends on size<\/p>/g)?.length, 2);
  assert.doesNotMatch(text(html), /from ₱11,700/);
});

test("admin media on the cards: an uploaded cover replaces the frame, and View details opens the gallery and long description", () => {
  const photo = (id: string, caption: string | null) => ({ src: `/api/services/photos/${id}`, caption, width: 1600, height: 1200 });
  const withMedia = { ...service("wash", "Basic Wash", "WASH"), coverPhoto: photo("c0", "Blue sedan, roof drying"), gallery: [photo("g1", "Toyota Fortuner, 35% shade")],
    longDescription: "First paragraph.\n\nSecond paragraph." } as unknown as ServicePackage;
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog: { ...catalog, services: [withMedia, service("plain", "Plain Wash", "WASH")] } as unknown as BookingCatalog, status: "OPEN" }));
  const services = html.slice(html.indexOf('id="services"'), html.indexOf('id="coatings"'));
  assert.match(services, /alt="Blue sedan, roof drying"[^>]*src="\/_next\/image\?url=%2Fapi%2Fservices%2Fphotos%2Fc0/);
  assert.equal(services.match(/aria-haspopup="dialog"[^>]*>View details · 1 photo</g)?.length, 1, "only the service with media has the button");
  assert.match(services, /<dialog class="landing-details" aria-labelledby="landing-details-wash">/);
  assert.match(services, /<figcaption>Toyota Fortuner, 35% shade<\/figcaption>/);
  assert.match(services, /<p>First paragraph\.<\/p><p>Second paragraph\.<\/p>/);
  assert.equal(services.match(/landing-service-card--compact/g)?.length, 1, "the service without a cover stays a compact price row");
});

test("the admin's time line shows on the card and in View details, and alone still opens the dialog", () => {
  const timed = { ...service("full", "Full Detailing", "WASH"), durationLabel: "1–2 days" } as unknown as ServicePackage;
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog: { ...catalog, services: [timed] } as unknown as BookingCatalog, status: "OPEN" }));
  const services = html.slice(html.indexOf('id="services"'), html.indexOf('id="coatings"'));
  assert.match(services, /aria-haspopup="dialog"[^>]*>View details</);
  assert.match(services, /<p class="landing-details-time"><span>Time<\/span> 1–2 days<\/p>/);
  assert.doesNotMatch(services, /About \d+ min/, "the label replaces the booking minutes");
});
