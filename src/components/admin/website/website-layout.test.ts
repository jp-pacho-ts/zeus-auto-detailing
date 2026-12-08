import assert from "node:assert/strict";
import { test } from "node:test";
import { SITE_GALLERIES, SITE_SPOTS, siteSpot } from "@/lib/site-media";
import { WEBSITE_COPY_FIELDS } from "@/lib/website-copy-fields";
import { WEBSITE_TABS, cardLabel, websiteEditorSections } from "./website-layout";

// CEO 2026-12-06: the Website page was one long list. It is now one tab per public page, its pictures grouped by section in the
// order the page shows them.
const keys = WEBSITE_TABS.flatMap((t) => t.sections.flatMap((s) => s.keys));

test("W1 every photo, video and gallery is on exactly one tab", () => {
  const all = [...SITE_SPOTS.map((s) => s.key), ...SITE_GALLERIES.map((g) => g.key)];
  assert.deepEqual([...keys].sort(), [...all].sort());
  assert.equal(new Set(keys).size, keys.length, "no key twice");
});

test("W2 one tab per page the menu opens, then the shared logo and menu, then the coming-soon home page", () => {
  assert.deepEqual(WEBSITE_TABS.map((t) => [t.label, t.href]), [
    ["Landing", "/preview/landing"], ["Reviews", "/preview/landing#reviews"], ["About", "/preview/about"], ["Services", "/preview/services"], ["Our work", "/preview/ourwork"],
    ["Partnership", "/preview/partners"], ["Shared content", "/preview/landing"], ["Coming soon", "/"],
  ]);
  const page = { Landing: "Landing", Reviews: "Landing", About: "About", Services: "Services", "Our work": "Our work", Partnership: "Partners", "Coming soon": "Home" } as Record<string, string>;
  for (const tab of WEBSITE_TABS) {
    for (const key of tab.sections.flatMap((s) => s.keys)) {
      const owner = siteSpot(key)?.page ?? SITE_GALLERIES.find((g) => g.key === key)?.page;
      assert.equal(owner, page[tab.label] ?? "All pages", `${key} on ${tab.label}`);
    }
  }
});

test("W3 sections follow the page from top to bottom", () => {
  const titles = (label: string) => WEBSITE_TABS.find((t) => t.label === label)!.sections.map((s) => s.title);
  assert.deepEqual(titles("Landing"), ["Hero", "About", "Concerns", "Care", "Workshop", "Services and prices", "Coatings", "Gallery", "Book your visit"]);
  assert.deepEqual(titles("About"), ["Hero", "About", "What we do", "Gallery", "Book your visit"]);
  assert.deepEqual(titles("Our work"), ["Hero", "How we work", "Promise", "Gallery", "Book your visit"]);
  assert.deepEqual(titles("Partnership"), ["Hero", "About", "Coatings", "Products", "Window film", "Process", "Kit and gallery", "Book your visit"]);
  const gallery = WEBSITE_TABS.find((t) => t.label === "Partnership")!.sections.find((s) => s.title === "Kit and gallery")!.keys;
  assert.equal(gallery.at(-1), "gallery.partners", "photos you add show after the eight fixed ones");
});

test("W4 a card drops the section name its section heading already shows", () => {
  assert.equal(cardLabel(siteSpot("landing.care-wash")!), "Wash photo");
  assert.equal(cardLabel(siteSpot("landing.gallery-1")!), "First photo");
  assert.equal(cardLabel(siteSpot("menu.about")!), "About link");
  assert.equal(cardLabel(siteSpot("about.hero")!), "Hero banner");
});

test("the section editor pairs live page text and media in one place", () => {
  const landing = WEBSITE_TABS.find((tab) => tab.id === "landing")!;
  const care = websiteEditorSections(landing).find((section) => section.title === "Our services")!;
  assert.equal(care.href, "/preview/landing#care");
  assert.ok(care.keys.includes("landing.care-wash"));
  assert.ok(care.fields.some(([key]) => key === "landing.our-services.choose-your-service"));
  const shared = WEBSITE_TABS.find((tab) => tab.id === "shared")!;
  const menu = websiteEditorSections(shared).find((section) => section.title === "Navigation menu")!;
  assert.ok(menu.keys.includes("menu.about"));
  assert.ok(menu.fields.some(([key]) => key === "shared.hamburger-menu.about"));
  assert.ok(websiteEditorSections(shared).some((section) => section.title === "Footer"));
});

test("every editable field and media slot appears exactly once in the section editor", () => {
  const sections = WEBSITE_TABS.flatMap(websiteEditorSections);
  assert.deepEqual(sections.flatMap((section) => section.keys).sort(), [...keys].sort());
  assert.deepEqual(sections.flatMap((section) => section.fields.map(([key]) => key)).sort(), WEBSITE_COPY_FIELDS.map(([key]) => key).sort());
});
