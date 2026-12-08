import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { siteSpot } from "@/lib/site-media";
// The page imports its stylesheet; Next bundles it, node:test only needs it to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { OurWorkPage } = require("./our-work-page") as typeof import("./our-work-page");

const html = renderToStaticMarkup(createElement(OurWorkPage));
const text = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

test("our work: one H1, four shop steps on the landing's workshop stage, each linking its service page", () => {
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.match(html, /<h1 id="landing-hero-title">.*Our work/);
  assert.equal(html.match(/class="landing-step"/g)?.length, 4);
  assert.match(html, /<b data-workshop-shot[^>]*>01<\/b><span>\/<\/span>04/);
  for (const page of ["wash", "detailing", "graphene-coating"]) assert.match(html, new RegExp(`href="/services/${page}"`));
});

test("our work: every workshop slide lists the four named steps of its work", () => {
  const work = html.slice(html.indexOf('id="work"'), html.indexOf('id="steps"'));
  const slides = work.split('class="landing-step"').slice(1);
  assert.equal(slides.length, 4);
  for (const slide of slides) {
    const list = slide.slice(slide.indexOf('<ol class="ourwork-step-work">'), slide.indexOf("</ol>"));
    assert.equal(list.match(/<li><strong>/g)?.length, 4, slide.slice(0, 120));
  }
  // The owner's graphene wording, word for word, on the Prep and Coat slides.
  for (const line of ["Remove polishing oils and residue using approved panel prep.", "Apply evenly using an applicator with overlapping horizontal and vertical passes.", "Inspect all panels under detailing lights."]) assert.ok(work.includes(line), line);
});

test("our work: step by step for every detailing service, catalog inclusions verbatim, no cure-time claims", () => {
  const steps = html.slice(html.indexOf('id="steps"'), html.indexOf('id="promise"'));
  assert.match(steps, /<h2 id="landing-faq-title">Step by step, service by service<\/h2>/);
  for (const name of ["Wash: Basic, Signature and Premium", "Interior Detailing", "Exterior Detailing", "Engine Detailing", "Full Detailing", "Headlight Restoration", "Graphene coating: Eclipse, Arcane and Kenzo"]) assert.ok(steps.includes(`>${name}<`), name);
  // Catalog facts (prisma/catalog/manifest.json) stay word for word.
  for (const fact of ["tire black", "Signature Wash adds a cabin sanitize", "Premium Wash adds a coat of wax", "5 stages of graphene-reinforced coating", "acid rain removal", "clay bar treatment", "paint enhancement polish", "basic interior cleaning"]) assert.ok(steps.toLowerCase().includes(fact.toLowerCase()), fact);
  assert.equal(steps.match(/<ol>/g)?.length, 6);
  // Owner's graphene process (2026-12-04), word for word, each step a name and one line.
  for (const step of ["Panel Preparation", "Graphene Coating Application", "Leveling and Buffing", "Final Inspection", "Curing"]) assert.ok(steps.includes(`<strong>${step}</strong>`), step);
  assert.ok(steps.includes("Inspect all panels under detailing lights."));
  // No cure-time figures (the owner defers to the manufacturer), and Full Detailing makes no engine claim.
  assert.doesNotMatch(steps, /\b\d+ (hours?|days?)\b/i);
  assert.doesNotMatch(steps.slice(steps.indexOf(">Full Detailing<"), steps.indexOf(">Headlight Restoration<")), /engine/i);
});

test("our work: only approved shop photos, feedback is a labelled slot with no invented or sample reviews", () => {
  const srcs = [...html.matchAll(/url=([^&"]+)/g)].map((m) => decodeURIComponent(m[1]));
  // Each photo is its own CMS spot (CEO 2026-12-06) that starts as an approved shop photo.
  const spot = (src: string) => siteSpot(src.replace("/api/site-media/spot/", ""));
  assert.ok(srcs.length > 0 && srcs.every((src) => spot(src)?.photo || src.startsWith("/api/site-media/spot/logo.")), srcs.join(", "));
  assert.match(text, /Customer feedback will appear here\./);
  assert.doesNotMatch(html, /<blockquote|aggregateRating|reviewCount|Sample review|landing-review-frame/);
  // Hours are confirmed by phone on every preview page; none are stated here.
  assert.doesNotMatch(html, /08:00|Monday/);
  assert.doesNotMatch(text, /[—–]|!/);
});

test("our work: booking actions and footer links point at real routes", () => {
  assert.match(html, /id="landing-hero-actions"/);
  assert.match(html, /id="landing-closing-cta"[\s\S]*?href="\/book"/);
  assert.match(html, /href="\/book\/manage"/);
  assert.match(html, /href="\/#services"/);
  assert.doesNotMatch(html, /landing-preview-note|Website preview/, "launch: no preview note");
  assert.doesNotMatch(html.slice(html.indexOf('class="landing-menu-links"'), html.indexOf('</nav>', html.indexOf('class="landing-menu-links"'))), /href="\/preview\//, "launch: the menu only links promoted pages");
  assert.doesNotMatch(html, /href="\/preview\/work"/);
});
