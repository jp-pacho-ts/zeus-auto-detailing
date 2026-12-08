import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
// The page imports its stylesheet; Next bundles it, node:test only needs it to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { AboutPage } = require("./about-page") as typeof import("./about-page");

test("about: one H1 with the owner's tagline, cars and motorcycles, a link to every service category", () => {
  const html = renderToStaticMarkup(createElement(AboutPage));
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.match(html, /<h1 id="landing-hero-title">.*About Zeus.*Good paint deserves great protection/);
  assert.match(html, /we take pride in making every vehicle look its best/);
  assert.match(html, /Motorcycles get the same care/);
  for (const kind of ["wash", "detailing", "graphene", "tint", "ppf", "repaint"]) assert.match(html, new RegExp(`href="/services#category-${kind}"`));
  assert.match(html, /href="\/ourwork"/);
  assert.doesNotMatch(html, /landing-preview-note|Website preview/, "launch: no preview note");
  // Magazine layout: the tagline is the pull quote and What we do is a six-row contents list.
  assert.match(html, /class="about-quote"[^>]*>.*Good paint deserves great protection/);
  assert.equal(html.match(/<ol class="about-contents">/g)?.length, 1);
  assert.equal(html.split('<ol class="about-contents">')[1].split("</ol>")[0].match(/<li>/g)?.length, 6);
  assert.doesNotMatch(html.slice(html.indexOf('class="landing-menu-links"'), html.indexOf('</nav>', html.indexOf('class="landing-menu-links"'))), /href="\/preview\//, "launch: the menu only links promoted pages");
  // Hours are confirmed by phone on every preview page; none are stated here.
  assert.doesNotMatch(html, /08:00|Monday/);
});

test("About What we do uses independent editable photos for all six rows", () => {
  const kinds = ["wash", "detailing", "graphene", "tint", "ppf", "repaint"];
  const versions = Object.fromEntries(kinds.map((kind) => [`about.service-${kind}`, "abc123def456"]));
  const rows = (html: string) => html.split('<ol class="about-contents">')[1].split("</ol>")[0];
  const original = rows(renderToStaticMarkup(createElement(AboutPage)));
  assert.equal(original.match(/<img /g)?.length, 3);
  assert.doesNotMatch(original, /about\.(gallery-2|about|band)/);
  const published = rows(renderToStaticMarkup(createElement<NonNullable<Parameters<typeof AboutPage>[0]>>(AboutPage, { versions })));
  for (const key of Object.keys(versions)) {
    assert.ok(published.includes(`url=${encodeURIComponent(`/api/site-media/spot/${key}?v=abc123def456`)}&`), key);
  }
});
