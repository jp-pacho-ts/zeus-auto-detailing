import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { websiteText } from "./website-copy";
import { WEBSITE_COPY_FIELDS } from "./website-copy-fields";

require.extensions[".css"] = () => {};
/* eslint-disable @typescript-eslint/no-require-imports */
const { AboutPage } = require("../components/landing/about-page") as typeof import("../components/landing/about-page");
const { LandingPage } = require("../components/landing/landing-page") as typeof import("../components/landing/landing-page");
const { OurWorkPage } = require("../components/landing/our-work-page") as typeof import("../components/landing/our-work-page");
const { PartnersPage } = require("../components/landing/partners-page") as typeof import("../components/landing/partners-page");
const { ServicesListPage } = require("../components/landing/landing-service-pages") as typeof import("../components/landing/landing-service-pages");
const { ComingSoon } = require("../components/home/coming-soon") as typeof import("../components/home/coming-soon");
/* eslint-enable @typescript-eslint/no-require-imports */

test("public copy has unique keys and a default for every field", () => {
  const keys = WEBSITE_COPY_FIELDS.map(([key]) => key);
  assert.equal(new Set(keys).size, keys.length);
  for (const [key, section, label, fallback] of WEBSITE_COPY_FIELDS) {
    assert.match(key, /^[a-z0-9-]+(\.[a-z0-9-]+){2}$/);
    assert.ok(section && label && fallback);
    assert.equal(websiteText({}, key), fallback);
  }
});

test("saved copy reaches each public page and the hamburger menu as plain text", () => {
  const copy = {
    "landing.hero.beyond-clean": "Landing & care",
    "about.hero.about-zeus": "About our shop",
    "ourwork.workshop.how-we-work-on-your-vehicle": "Our detailing process",
    "partners.hero.the-coatings-and-window-films-we": "Our products",
    "services.services-and-prices.our-services": "Detailing services",
    "home.hero.coming": "Opening",
    "shared.hamburger-menu.book-now": "Reserve a time",
    "shared.hamburger-menu.about": "Meet <Zeus>",
  };
  const landing = renderToStaticMarkup(createElement(LandingPage, { copy, catalog: null, status: "OPEN" }));
  assert.match(landing, /Landing &amp; care/);
  assert.match(landing, /Reserve a time/);
  assert.match(landing, /href="\/preview\/about">Meet &lt;Zeus&gt;<\/a>/);
  assert.match(renderToStaticMarkup(AboutPage({ copy })), /About our shop/);
  assert.match(renderToStaticMarkup(OurWorkPage({ copy })), /Our detailing process/);
  assert.match(renderToStaticMarkup(PartnersPage({ copy })), /Our products/);
  assert.match(renderToStaticMarkup(createElement(ServicesListPage, { copy, catalog: null, status: "OPEN" })), /Detailing <\/span><span class="lsp-word">services/);
  assert.match(renderToStaticMarkup(ComingSoon({ copy })), /Opening/);
});
