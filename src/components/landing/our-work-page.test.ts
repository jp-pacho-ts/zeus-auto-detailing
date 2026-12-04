import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
// The page imports its stylesheets; Next bundles them, node:test only needs them to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { OurWorkPage } = require("./our-work-page") as typeof import("./our-work-page");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { LANDING_PHOTOS } = require("./landing-photos") as typeof import("./landing-photos");

const page = (status: "OPEN" | "PAUSED" | "UNKNOWN") => renderToStaticMarkup(createElement(OurWorkPage, { status }));
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

test("our work: one H1, real shop photos only, feedback is a labelled slot with no invented reviews", () => {
  const html = page("OPEN"), words = text(html);
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.match(html, /<h1>Our work<\/h1>/);
  for (const p of Object.values(LANDING_PHOTOS)) assert.ok(html.includes(encodeURIComponent(p.src)) || html.includes(p.src), p.src);
  const srcs = [...html.matchAll(/url=([^&"]+)/g)].map((m) => decodeURIComponent(m[1]));
  assert.ok(srcs.length > 0 && srcs.every((src) => src.startsWith("/media/landing/") || src === "/images/logo.png"), "only approved shop photos");
  assert.match(words, /Customer feedback will appear here\./);
  assert.doesNotMatch(html, /<blockquote|aggregateRating|reviewCount|★/);
  assert.doesNotMatch(words, /[—–]|!/);
});

test("our work: header links reach the landing sections, gold only on the hero, closing and hidden phone-bar pills", () => {
  const html = page("OPEN");
  assert.match(html, /href="\/preview\/landing#services"[^>]*>Services</);
  assert.match(html, /href="\/preview\/ourwork"[^>]*>Our work</);
  assert.equal(html.match(/landing-pill landing-gold" href="\/book">Book an appointment</g)?.length, 3);
});

test("our work: PAUSED sends every booking pill to a call", () => {
  const html = page("PAUSED");
  assert.doesNotMatch(html, /href="\/book"/);
  assert.match(html, /href="tel:\+639300162234">Call to book</);
  assert.match(text(html), /Online booking is paused\. Call or message us to book\./);
});
