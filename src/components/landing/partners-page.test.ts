import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { siteGallery, siteSpot, SITE_SPOTS } from "@/lib/site-media";
// The page imports its stylesheet; Next bundles it, node:test only needs it to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PartnersPage, PARTNER_COATINGS } = require("./partners-page") as typeof import("./partners-page");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { LandingPage } = require("./landing-page") as typeof import("./landing-page");

const page = () => renderToStaticMarkup(createElement(PartnersPage));

test("partners: one H1, a section per coating with its brief's specs and awards", () => {
  const html = page();
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.match(html, /<h1 id="landing-hero-title">.*Our partners/);
  for (const c of PARTNER_COATINGS) assert.match(html, new RegExp(`<section id="${c.slug}"`));
  assert.match(html, /<dt>Hardness<\/dt><dd>10H pencil<\/dd>/);
  assert.match(html, /ITEX 2023/);
  assert.match(html, /NanoVerify Malaysia/);
  assert.match(html, /SEMA Show 2024/);
  assert.match(html, /Automechanika Dubai Awards 2025/);
  // Eclipse has no brief: no awards list in its section, only label facts.
  const eclipse = html.slice(html.indexOf('<section id="eclipse"'), html.indexOf('id="gallery"'));
  assert.doesNotMatch(eclipse, /partners-awards/);
  assert.match(eclipse, /as printed on the label/);
});

test("partners: products used in Zeus services, not for sale", () => {
  const html = page();
  assert.match(html, /We do not sell the products\./);
  for (const c of PARTNER_COATINGS) {
    const section = html.slice(html.indexOf(`<section id="${c.slug}"`));
    assert.match(section.slice(0, section.indexOf("</section>")), /href="\/preview\/services#category-graphene">Applied in our graphene coating service/, c.slug);
  }
  assert.doesNotMatch(html, /50 ml bottle|kit holds|certified installer/i);
});

test("partners: brand intros, coating background and the application steps from the owner-approved research", () => {
  const html = page();
  const brands = html.slice(html.indexOf('<section id="brands"'), html.indexOf('<section id="coatings"'));
  assert.match(brands, /<span>Malaysia<\/span>IGL Coatings<\/h3><p>A Malaysian maker of low-VOC ceramic coatings, used in more than 50 countries\./);
  assert.match(brands, /<span>Philippines<\/span>Intergalactic Chemicals<\/h3>/);
  const section = (slug: string) => { const from = html.slice(html.indexOf(`<section id="${slug}"`)); return from.slice(0, from.indexOf("</section>")); };
  assert.match(section("kenzo"), /SEMA Show in Las Vegas in 2015.*ASTM D3363/);
  assert.match(section("arcane"), /developed with PETRONAS.*waste product of oil refining/);
  // Eclipse has no maker's page: label facts only, no background paragraph.
  assert.doesNotMatch(section("eclipse"), /partners-product-background/);
  const steps = section("process");
  assert.match(steps, /class="landing-section landing-wrap landing-stage partners-steps"/);
  assert.deepEqual([...steps.matchAll(/<h3 class="landing-step-name">([^<]+)<\/h3>/g)].map((m) => m[1]), ["Prep", "Apply", "Cure"]);
  assert.match(steps, /<b data-workshop-shot="true">01<\/b><span>\/<\/span>03/);
});

test("partners: built from the landing's sections, header menu and footer reach both pages", () => {
  const html = page();
  for (const cls of ["landing-hero-art", "landing-about-frame", "landing-about-facts", "landing-concern-list", "landing-gallery-grid", "landing-band-stage", "landing-footer-mark"]) assert.match(html, new RegExp(`class="([^"]* )?${cls}[ "]`), cls);
  assert.match(html, /<nav class="landing-menu-links"[^>]*>.*href="\/preview\/partners"[^>]*>Partnership</);
  assert.match(html, /<ul class="landing-footer-links">.*href="\/preview\/landing#visit"/);
  const landing = renderToStaticMarkup(createElement(LandingPage, { catalog: null, status: "OPEN" }));
  assert.match(landing, /<ul class="landing-footer-links">.*href="\/preview\/partners">Partners<.*href="#visit"/);
  // Gold only for booking: hero, closing band and the phone bar.
  assert.equal(html.match(/landing-pill landing-gold/g)?.length, 3);
});

test("partners photo files: every referenced WebP exists, under 250 KB, no EXIF/XMP/ICC chunk; the folder holds nothing else", () => {
  const html = page();
  // Every photo is a website CMS spot; its shipped file (public/media/partners/<name>.webp) is the spot's fallback.
  const keys = [...html.matchAll(/(?:url=%2Fapi%2Fsite-media%2Fspot%2F|src="\/api\/site-media\/spot\/)(partners\.[a-z0-9-]+)/g)].map((m) => m[1]);
  const used = new Set(keys.map((key) => siteSpot(key)!.fallback.replace("/media/partners/", "")));
  assert.deepEqual(readdirSync("public/media/partners").sort(), [...used].sort());
  for (const name of used) {
    const file = readFileSync(`public/media/partners/${name}`);
    assert.equal(file.toString("latin1", 0, 4) + file.toString("latin1", 8, 12), "RIFFWEBP", name);
    assert.ok(file.length < 250 * 1024, `${name} is ${file.length} bytes`);
    const chunks: string[] = [];
    for (let at = 12; at + 8 <= file.length; at += 8 + file.readUInt32LE(at + 4) + (file.readUInt32LE(at + 4) & 1)) chunks.push(file.toString("latin1", at, at + 4));
    assert.deepEqual(chunks, ["VP8 "], name);
  }
});

// Each <img>'s own source, once (a next/image srcset repeats it per width).
const imgSrcs = (html: string) => [...html.matchAll(/<img[^>]*?\ssrc="(?:\/_next\/image\?url=)?([^&"]+)/g)].map((m) => decodeURIComponent(m[1]));

// CEO 2026-12-06: the gallery's shipped photos are listed in the Website admin (each can be replaced, re-cropped or reset), and
// photos the admin adds show after them. No photo on the page bypasses the CMS.
test("partners gallery: the shipped photos are spots shown first, added photos follow, nothing is a bare file", () => {
  const fixed = siteGallery("gallery.partners")!.fixed;
  assert.equal(fixed.length, 8);
  fixed.forEach((key, i) => {
    const spot = siteSpot(key)!;
    assert.equal(spot.page, "Partners", key);
    assert.equal(spot.label, `Gallery photo ${i + 1}`, key);
    assert.equal(spot.aspect, 1, key);
  });
  const added = { id: "11111111-1111-4111-8111-111111111111", src: "/api/site-media/item/11111111-1111-4111-8111-111111111111", alt: "Added", caption: null, width: 1600, height: 1600 };
  const html = renderToStaticMarkup(PartnersPage({ gallery: [added] }));
  const cells = imgSrcs(html.slice(html.indexOf('class="partners-gallery"')));
  assert.deepEqual(cells.slice(0, 9), [...fixed.map((key) => `/api/site-media/spot/${key}`), added.src]);
  assert.doesNotMatch(page(), /media%2Fpartners%2F|"\/media\/partners\//);
});

test("partners: a photo shown in two places has two spots (the Apply step and the kit section)", () => {
  const srcs = imgSrcs(page());
  const count = (key: string) => srcs.filter((src) => src === `/api/site-media/spot/${key}`).length;
  assert.equal(count("partners.kenzo-trio"), 1);
  assert.equal(count("partners.kit-trio"), 1);
  assert.equal(siteSpot("partners.kit-trio")?.fallback, "/media/partners/kenzo-trio.webp");
  const keys = SITE_SPOTS.filter((s) => s.page === "Partners").map((s) => s.key);
  for (const key of keys) assert.equal(count(key), 1, key);
});
