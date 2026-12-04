import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
// The page imports its stylesheet; Next bundles it, node:test only needs it to load.
require.extensions[".css"] = () => {};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { AboutPage } = require("./about-page") as typeof import("./about-page");

test("about: one H1, the landing's About frame and service links, the menu opens this page", () => {
  const html = renderToStaticMarkup(createElement(AboutPage));
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.match(html, /<h1 id="landing-hero-title">.*About Zeus/);
  assert.match(html, /Professional care for your vehicle/);
  for (const page of ["wash", "detailing", "graphene-coating"]) assert.match(html, new RegExp(`href="/preview/services/${page}"`));
  assert.match(html, /href="\/preview\/about"/);
  // Hours are confirmed by phone on every preview page; none are stated here.
  assert.doesNotMatch(html, /08:00|Monday/);
});
