import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
  for (const page of ["wash", "detailing", "graphene-coating"]) assert.match(html, new RegExp(`href="/preview/services/${page}"`));
});

test("our work: only approved shop photos, feedback is a labelled slot with no invented or sample reviews", () => {
  const srcs = [...html.matchAll(/url=([^&"]+)/g)].map((m) => decodeURIComponent(m[1]));
  assert.ok(srcs.length > 0 && srcs.every((src) => src.startsWith("/media/landing/") || src.startsWith("/images/")), srcs.join(", "));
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
  assert.match(html, /href="\/preview\/landing#services"/);
  // One link: the menu's Our work opens this page, never the old /preview/work.
  assert.match(html, /<a href="\/preview\/ourwork">Our work<\/a>/);
  assert.doesNotMatch(html, /href="\/preview\/work"/);
});
