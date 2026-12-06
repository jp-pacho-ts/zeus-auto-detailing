import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { BookingCatalog } from "@/types/catalog-contracts";
import { SITE_SPOTS, siteSpot, spotSrc, type SitePage } from "@/lib/site-media";
// The pages import their stylesheets; Next bundles them, node:test only needs them to load.
require.extensions[".css"] = () => {};
/* eslint-disable @typescript-eslint/no-require-imports */
const { AboutPage } = require("./about-page") as typeof import("./about-page");
const { OurWorkPage } = require("./our-work-page") as typeof import("./our-work-page");
const { LandingPage } = require("./landing-page") as typeof import("./landing-page");
const { ServicesListPage } = require("./landing-service-pages") as typeof import("./landing-service-pages");
/* eslint-enable @typescript-eslint/no-require-imports */

// CEO 2026-12-06: every picture on a page is its own CMS spot, listed under that page (the hero banner, each section photo),
// so changing the About hero does not change the Landing page.
const catalog = { catalogReleaseId: "release", catalogVersion: 1, vehicleCategories: [], services: [] } as unknown as BookingCatalog;
const pages: [SitePage, string][] = [
  ["About", renderToStaticMarkup(createElement(AboutPage))],
  ["Our work", renderToStaticMarkup(createElement(OurWorkPage))],
  // With prices, and without (the prices section then shows a photo instead).
  ["Landing", renderToStaticMarkup(createElement(LandingPage, { catalog, status: "OPEN" })) + renderToStaticMarkup(createElement(LandingPage, { catalog: null, status: "UNKNOWN" }))],
];
const shows = (html: string, key: string) => html.includes(`"${spotSrc(key)}"`) || html.includes(`url=${encodeURIComponent(spotSrc(key))}&`);
const photoSpots = (page: SitePage) => SITE_SPOTS.filter((s) => s.page === page && s.kind === "IMAGE" && !s.posterOf);

test("P1 each page lists its own photos, and each listed photo is on that page", () => {
  for (const [page, html] of pages) {
    const spots = photoSpots(page);
    assert.ok(spots.length >= 6, `${page} has ${spots.length} photo spots`);
    for (const spot of spots) assert.ok(shows(html, spot.key), `${page} shows ${spot.key}`);
  }
  assert.ok(photoSpots("About").some((s) => s.key === "about.hero" && s.label === "Hero banner"));
  assert.ok(photoSpots("Our work").some((s) => s.key === "ourwork.hero" && s.label === "Hero banner"));
});

test("P2 About and Our work use only their own spots, not the shared service-card photos", () => {
  for (const [page, html] of pages.slice(0, 2)) assert.doesNotMatch(html, /site-media(%2F|\/)spot(%2F|\/)photo\./, page);
});

test("P3 the menu photos are their own spots on every page", () => {
  const menu = SITE_SPOTS.filter((s) => s.key.startsWith("menu."));
  assert.equal(menu.length, 4);
  for (const [page, html] of pages) for (const spot of menu) assert.ok(shows(html, spot.key), `${page} menu shows ${spot.key}`);
});

test("P4 a page photo starts as the shop photo it replaces: same file, alt text and focal point", () => {
  const placed = SITE_SPOTS.filter((s) => s.photo);
  assert.ok(placed.length >= 30, `${placed.length} placed photos`);
  for (const spot of placed) {
    const shop = siteSpot(`photo.${spot.photo}`);
    assert.ok(shop, `${spot.key} starts from photo.${spot.photo}`);
    assert.equal(spot.fallback, shop.fallback, spot.key);
    assert.equal(spot.alt, shop.alt, spot.key);
    assert.equal(spot.position, shop.position, spot.key);
  }
});

// CEO 2026-12-06: every hero banner on the pages the menu opens crops to the banner's own shape, the Services page's too.
test("P5 the Services page hero banner is its own spot with the hero's shape", () => {
  const html = renderToStaticMarkup(createElement(ServicesListPage, { catalog: null, status: "OPEN" }));
  const hero = html.slice(html.indexOf('id="top"'), html.indexOf("</section>", html.indexOf('id="top"')));
  assert.ok(shows(hero, "services.hero"), "the hero shows services.hero");
  const spot = siteSpot("services.hero")!;
  assert.deepEqual([spot.page, spot.label, spot.aspect, spot.phoneAspect], ["Services", "Hero banner", 1.76, 0.48]);
  for (const key of ["about.hero", "ourwork.hero", "partners.hero-kit", "landing.hero.poster"]) assert.deepEqual([siteSpot(key)?.aspect, siteSpot(key)?.phoneAspect], [1.76, 0.48], key);
});
