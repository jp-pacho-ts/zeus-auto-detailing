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
const photoSpots = (page: SitePage) => SITE_SPOTS.filter((s) => s.page === page && s.kind === "IMAGE" && !s.posterOf && !!s.fallback);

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
  // Launch: only Services is in the menu until About, Our work and Partnership are promoted.
  for (const [page, html] of pages) assert.ok(shows(html, "menu.services"), `${page} menu shows menu.services`);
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

// CEO 2026-12-06 "when cropping its not effective changing in the pages": every picture URL names the upload the page was
// rendered with (set per request, after these modules loaded), so a new crop is a new URL that no cache has seen.
test("P6 every picture on a page carries the version current when the page renders", async () => {
  const { setSpotVersions } = await import("@/lib/site-media");
  const { brandConfig } = await import("@/config/brand");
  const { HERO_POSTER_FILES, HERO_VIDEO_FILES } = await import("@/components/home/hero-video");
  const { landingPhoto, pagePhoto } = await import("./landing-photos");
  const versions = Object.fromEntries(SITE_SPOTS.map((s, i) => [s.key, `v${i}x`]));
  setSpotVersions(versions);
  try {
    const v = (key: string) => `/api/site-media/spot/${key}?v=${versions[key]}`;
    assert.equal(pagePhoto("about.hero").src, v("about.hero"));
    assert.equal(landingPhoto("basic-wash")?.src, v("photo.basic-wash"));
    assert.equal(brandConfig.logoUrl, v("logo.dark"));
    assert.equal(brandConfig.logoLightUrl, v("logo.light"));
    assert.equal(HERO_POSTER_FILES.desktop, v("home.hero.poster"));
    assert.equal(HERO_VIDEO_FILES.phone, v("home.hero.video-phone"));
    const html = renderToStaticMarkup(createElement(LandingPage, { catalog, status: "OPEN" })) + renderToStaticMarkup(createElement(AboutPage));
    for (const key of ["landing.about", "landing.band", "landing.hero.poster", "landing.hero.poster-phone", "menu.services", "logo.dark", "about.hero"]) {
      assert.ok(shows(html, key), `${key} is shown at ${spotSrc(key)}`);
    }
    assert.doesNotMatch(html, /site-media(%2F|\/)spot(%2F|\/)[a-z0-9.-]+("|&)/, "no picture keeps the plain URL");
  } finally {
    setSpotVersions({});
  }
});

test("the Our Services section uses the Landing tab's current photo versions", () => {
  const versions = { "landing.care-wash": "111111111111", "landing.care-detailing": "222222222222", "landing.care-graphene": "333333333333" };
  const html = renderToStaticMarkup(createElement(LandingPage, { catalog, status: "OPEN", versions }));
  for (const [key, version] of Object.entries(versions)) {
    assert.ok(html.includes(`url=${encodeURIComponent(`/api/site-media/spot/${key}?v=${version}`)}&`), key);
    assert.match(siteSpot(key)!.label, /^Our services:/);
  }
});
