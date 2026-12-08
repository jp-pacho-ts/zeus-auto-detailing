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
    assert.match(section.slice(0, section.indexOf("</section>")), /href="\/services#category-graphene">Applied in our graphene coating service/, c.slug);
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
  assert.deepEqual([...steps.matchAll(/<h3 class="landing-step-name">([^<]+)<\/h3>/g)].map((m) => m[1]), ["Wash", "Polish", "Prep", "Apply", "Level", "Cure", "Aftercare"]);
  assert.match(steps, /<b data-workshop-shot="true">01<\/b><span>\/<\/span>07/);
  assert.match(steps, /style="--steps:7"/);
  // Timings from IGL's Kenzo (154303) and Arcane (154387) data sheets.
  for (const fact of [/3 by 3 feet for Kenzo, 1 by 1 foot for Arcane/, /5 to 10 minutes for Kenzo&#x27;s base, 3 to 5 minutes for Arcane/, /about 4 hours after Kenzo, or 2 hours after Arcane/, /Full cure takes 3 to 5 days/, /pH 3 and 9/]) assert.match(steps, fact);
});

test("partners: built from the landing's sections, header menu and footer reach both pages", () => {
  const html = page();
  for (const cls of ["landing-hero-art", "landing-about-frame", "landing-about-facts", "landing-concern-list", "landing-gallery-grid", "landing-band-stage", "landing-footer-mark"]) assert.match(html, new RegExp(`class="([^"]* )?${cls}[ "]`), cls);
  assert.match(html, /<nav class="landing-menu-links"[^>]*>.*href="\/partners"[^>]*>Partnership</);
  assert.doesNotMatch(html.slice(html.indexOf('class="landing-menu-links"'), html.indexOf('</nav>', html.indexOf('class="landing-menu-links"'))), /href="\/preview\//, "launch: the menu only links promoted pages");
  assert.match(html, /<ul class="landing-footer-links">.*href="\/#visit"/);
  assert.doesNotMatch(html, /landing-preview-note|Website preview/, "launch: no preview note");
  const landing = renderToStaticMarkup(createElement(LandingPage, { catalog: null, status: "OPEN" }));
  // Launch: the footer links the public About, Our work and Partners pages, never a /preview path.
  assert.match(landing, /<ul class="landing-footer-links">.*href="\/about".*href="\/ourwork">Our work<.*href="\/partners">Partners<.*href="#visit"/);
  assert.doesNotMatch(landing, /href="\/preview\//);
  // Gold only for booking: hero, closing band and the phone bar.
  assert.equal(html.match(/landing-pill landing-gold/g)?.length, 3);
});

test("partners: Nexus window film, six shades, published specs only", () => {
  const html = page();
  const tint = html.slice(html.indexOf('<section id="tint"'), html.indexOf('<section id="process"'));
  assert.deepEqual([...tint.matchAll(/data-shade="([a-z0-9-]+)"/g)].map((m) => m[1]), ["nexus-85r", "ice-blue", "nexus-65", "choco-black", "cold-black", "nexus-eclipse"]);
  assert.match(tint, /<b data-tint-shot="true">01<\/b><span>\/<\/span>06/);
  assert.equal(tint.match(/class="partners-tint-specs"/g)?.length, 2);
  assert.match(tint, /<td>1095<\/td><td>10%<\/td><td>92%<\/td><td>99%<\/td><td>72%<\/td>/);
  assert.match(tint, /<td>2590<\/td><td>25%<\/td><td>93%<\/td><td>99%<\/td><td>63%<\/td>/);
  assert.match(tint, /href="\/services#category-tint">Applied in our window tint service/);
  const brands = html.slice(html.indexOf('<section id="brands"'), html.indexOf('<section id="coatings"'));
  assert.match(brands, /<span>Korea<\/span>Nexus Tint Philippines<\/h3><p>A Korean window-film brand made by NEXFIL/);
  assert.match(html, /The coatings and window films we use at Zeus/);
  assert.match(html, /We do not sell the products\./);
});

test("partners: coating reveals render final numbers without script", () => {
  const html = page();
  assert.equal(html.match(/class="partners-reveal"/g)?.length, 3);
  assert.match(html, /<span data-count="10">10<\/span>H/);
  assert.match(html, /<span data-count="4">4<\/span> years/);
  assert.match(html, /<span data-count="7">7<\/span> years/);
  assert.doesNotMatch(html, /data-count="\d+">0</);
  // One h2 per coating, in its reveal panel.
  for (const c of PARTNER_COATINGS) assert.equal(html.match(new RegExp(`id="partners-${c.slug}-title"`, "g"))?.length, 1);
});

test("partners: every id on the page is unique", () => {
  const ids = [...page().matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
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
