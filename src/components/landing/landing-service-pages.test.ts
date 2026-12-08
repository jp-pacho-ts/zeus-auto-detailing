import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { BookingCatalog, ServicePackage } from "@/types/catalog-contracts";
// The pages import their stylesheets; Next bundles them, node:test only needs them to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ServicesListPage, ServiceDetailPage, durationRange, paragraphs, serviceHref } = require("./landing-service-pages") as typeof import("./landing-service-pages");

const offer = (size: string, minutes: number, price = 50000) => ({ vehicleCategoryId: size, onlineBooking: "PRICED", state: "OFFERED", unitPriceCentavos: price, pickupPriceCentavos: undefined, duration: { kind: "TIMED", minutes } });
const photo = (id: string, caption: string | null) => ({ src: `/api/services/photos/${id}`, caption, width: 1600, height: 1200 });
const service = (id: string, name: string, category: string, extra: Partial<ServicePackage> = {}) => ({
  id, slug: id, name, category, type: "BASE", unit: "VEHICLE", description: `${name} line`, inclusions: [], offers: [offer("s", 45), offer("m", 60, 70000)],
  longDescription: null, coverPhoto: null, gallery: [], ...extra,
}) as unknown as ServicePackage;
const wash = service("basic-wash", "Basic Wash", "WASH", {
  coverPhoto: photo("c0", "Blue sedan, roof drying"), gallery: [photo("g1", "Hand drying"), photo("g2", null)],
  longDescription: "Our signature hand wash.\r\n\r\nWe rinse, foam\nand dry.", inclusions: ["Foam wash", "Tire black"],
});
const wax = service("wax", "Spray Wax", "WASH", { type: "ADD_ON" });
const coat = service("arcane", "Arcane Graphene", "GRAPHENE");
const catalog = {
  catalogReleaseId: "r", catalogVersion: "1",
  vehicleCategories: [{ id: "s", code: "S", name: "Small", description: "Sedans" }, { id: "m", code: "M", name: "Medium", description: null }],
  services: [wash, wax, coat], addOnCompatibility: [{ baseServiceId: "basic-wash", addOnServiceId: "wax" }],
} as unknown as BookingCatalog;

test("durationRange and paragraphs", () => {
  assert.equal(durationRange(wash), "About 45–60 min");
  assert.equal(durationRange(service("x", "X", "WASH", { offers: [offer("s", 30)] } as Partial<ServicePackage>)), "About 30 min");
  assert.equal(durationRange(service("x", "X", "WASH", { offers: [{ ...offer("s", 1), duration: { kind: "MULTI_DAY", elapsedDays: 2 } }] } as unknown as Partial<ServicePackage>)), "Multi-day");
  assert.equal(durationRange({ ...wash, durationLabel: "1–2 days" }), "1–2 days", "the admin's time line wins");
  assert.deepEqual(paragraphs("A\r\n\r\nB\nC\n\n\n"), ["A", "B\nC"]);
  assert.deepEqual(paragraphs(null), []);
  assert.equal(serviceHref("a b/c"), "/preview/services/a%20b%2Fc");
});

test("the list groups services by category and links each to its page", () => {
  const html = renderToStaticMarkup(createElement(ServicesListPage, { catalog, status: "OPEN" }));
  assert.match(html, /<h1 id="lsp-title"><span class="landing-hero-line"><span><span class="lsp-word">Our <\/span><span class="lsp-word">services<span class="landing-gold-dot">\.<\/span><\/span><\/span><\/span> <span class="landing-hero-line landing-hero-sub"><span>Car &amp; motorcycle care in Tacloban City/, "the landing hero title (a span per word) and its tracked line");
  assert.ok(html.indexOf('id="category-wash"') < html.indexOf('id="category-graphene"'), "categories in order");
  assert.doesNotMatch(html, /category-tint/, "empty categories are left out");
  for (const s of [wash, wax, coat]) assert.match(html, new RegExp(`href="/preview/services/${s.slug}"`));
  assert.match(html, /url=%2Fapi%2Fservices%2Fphotos%2Fc0/, "the uploaded cover is the card photo");
  assert.match(html, /href="\/preview\/landing#services"/, "footer links go to the landing");
});

test("the list says when the catalog is unavailable", () => {
  const html = renderToStaticMarkup(createElement(ServicesListPage, { catalog: null, status: "OPEN" }));
  assert.match(html, /role="status"[^>]*>.*Service details are unavailable right now/);
});

test("a service page shows its cover, long description, gallery, prices per size, inclusions and add-ons", () => {
  const html = renderToStaticMarkup(createElement(ServiceDetailPage, { catalog, service: wash, status: "OPEN" }));
  assert.match(html, /<h1 id="lsp-title"><span class="landing-hero-line"><span><span class="lsp-word">Basic <\/span><span class="lsp-word">Wash<span class="landing-gold-dot">.*?landing-hero-sub"><span>Basic Wash line</, "title, then the description as the tracked line");
  assert.match(html, /class="lsp-hero-facts"><p class="landing-price"[^>]*>Price depends on size<\/p><p class="lsp-hero-time">About 45–60 min<\/p>/, "price and time in the hero bar");
  assert.match(html, /aria-current="page">Basic Wash/);
  assert.match(html, /url=%2Fapi%2Fservices%2Fphotos%2Fc0/, "cover hero");
  assert.match(html, /<p class="landing-about-lead">Our signature hand wash.<\/p><p>We rinse, foam\nand dry.<\/p>/, "the first paragraph is the display lead, the rest the story; a single line break stays");
  assert.match(html, /<dt>Time<\/dt><dd>About 45–60 min<\/dd>/);
  assert.match(html, /alt="Hand drying"/);
  assert.match(html, /<figcaption>Hand drying<\/figcaption>/);
  assert.match(html, /alt="Basic Wash"/, "an uncaptioned photo is described by the service name");
  assert.equal((html.match(/<figcaption>/g) ?? []).length, 1);
  assert.match(html, /Small<\/p><p class="lsp-size-note">Sedans/);
  assert.match(html, /₱700/, "the Medium price");
  // Two or more inclusions: the workshop stage, one numbered step each, instead of the spec list.
  assert.doesNotMatch(html, /class="lsp-included"/);
  assert.match(html, /id="process" class="landing-section landing-wrap landing-stage lsp-steps" style="--steps:2"/);
  assert.match(html, /<h3 class="landing-step-name"><span class="lsp-step-index" aria-hidden="true">01<\/span>Foam wash<\/h3>/);
  assert.match(html, /<h3 class="landing-step-name"><span class="lsp-step-index" aria-hidden="true">02<\/span>Tire black<\/h3>/);
  assert.match(html, /<b data-workshop-shot="true">01<\/b><span>\/<\/span>02/, "the stage counter");
  assert.match(html, /class="lsp-slide-counter" aria-hidden="true"><b data-slide="true">01<\/b><span>\/<\/span>02/, "the gallery counter");
  assert.match(html, /Pair it with/);
  assert.match(html, /href="\/preview\/services\/wax"/);
  assert.match(html, /<a href="\/preview\/services">Services<\/a>/, "breadcrumb back to the list");
  assert.match(html, /href="\/book\?service=basic-wash|href="\/book"/);
});

test("a service with no media still renders, and a paused shop books by phone", () => {
  const html = renderToStaticMarkup(createElement(ServiceDetailPage, { catalog, service: coat, status: "PAUSED" }));
  assert.doesNotMatch(html, /lsp-gallery/);
  assert.match(html, /<p class="landing-about-lead">Arcane Graphene line<\/p>/, "no long description: the short one is the lead");
  assert.match(html, /href="tel:/);
  assert.match(html, /Call to book/);
});

test("the Wash card and detail hero show the current Website upload over a catalog cover", () => {
  const versions = { "photo.basic-wash": "abc123def456" };
  const list = renderToStaticMarkup(createElement(ServicesListPage, { catalog, status: "OPEN", versions }));
  const detail = renderToStaticMarkup(createElement(ServiceDetailPage, { catalog, service: wash, status: "OPEN", versions }));
  for (const html of [list, detail]) {
    assert.match(html, /url=%2Fapi%2Fsite-media%2Fspot%2Fphoto\.basic-wash%3Fv%3Dabc123def456/);
    assert.doesNotMatch(html, /url=%2Fapi%2Fservices%2Fphotos%2Fc0/);
  }
});
