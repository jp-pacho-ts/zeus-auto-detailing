import type { SiteSpot } from "@/lib/site-media";

// CEO 2026-12-06: the Website admin page shows one tab per public page, its pictures grouped by section in the order the page
// shows them (checked in the browser on the preview pages). Keys are spot keys, or gallery keys ("gallery.*"). A new spot or
// gallery must be placed here: website-layout.test.ts fails until it is.
export type WebsiteSection = { title: string; keys: readonly string[] };
export type WebsiteTab = { id: string; label: string; href: string; sections: readonly WebsiteSection[] };

const section = (title: string, ...keys: string[]): WebsiteSection => ({ title, keys });
const numbered = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

export const WEBSITE_TABS: readonly WebsiteTab[] = [
  { id: "landing", label: "Landing", href: "/preview/landing", sections: [
    section("Hero", "landing.hero.video", "landing.hero.video-phone", "landing.hero.poster", "landing.hero.poster-phone"),
    section("About", "landing.about"),
    section("Concerns", "landing.concerns"),
    section("Care", "landing.care-wash", "landing.care-detailing", "landing.care-graphene"),
    section("Workshop", "landing.work-wash", "landing.work-detailing", "landing.work-graphene"),
    section("Services and prices", "landing.prices"),
    section("Coatings", "landing.coatings"),
    section("Gallery", "landing.gallery-1", "landing.gallery-2"),
    section("Book your visit", "landing.band"),
  ] },
  { id: "reviews", label: "Reviews", href: "/preview/landing#reviews", sections: [
    section("Existing review photos", ...numbered("landing.review-", 4)),
  ] },
  { id: "about", label: "About", href: "/preview/about", sections: [
    section("Hero", "about.hero"),
    section("About", "about.about"),
    section("What we do", "about.services", "about.service-wash", "about.service-detailing", "about.service-graphene",
      "about.service-tint", "about.service-ppf", "about.service-repaint"),
    section("Gallery", "about.gallery-1", "about.gallery-2", "gallery.about"),
    section("Book your visit", "about.band"),
  ] },
  { id: "services", label: "Services", href: "/preview/services", sections: [
    section("Hero", "services.hero"),
    section("Service photos", "photo.basic-wash", "photo.signature-wash", "photo.exterior-detailing", "photo.full-detailing",
      "photo.eclipse-graphene", "photo.arcane-graphene", "photo.kenzo-graphene"),
  ] },
  { id: "ourwork", label: "Our work", href: "/preview/ourwork", sections: [
    section("Hero", "ourwork.hero"),
    section("How we work", "ourwork.step-wash", "ourwork.step-polish", "ourwork.step-prep", "ourwork.step-coat"),
    section("Promise", "ourwork.promise"),
    section("Gallery", "gallery.ourwork"),
    section("Book your visit", "ourwork.band"),
  ] },
  { id: "partners", label: "Partnership", href: "/preview/partners", sections: [
    section("Hero", "partners.hero-kit"),
    section("About", "partners.kenzo-card"),
    section("Coatings", "partners.kenzo-trio-tall"),
    section("Products", "partners.reveal-kenzo", "partners.kenzo-base", "partners.reveal-arcane", "partners.arcane", "partners.reveal-eclipse", "partners.eclipse"),
    section("Window film", "partners.nexus-logo", "partners.nexus-85r", "partners.nexus-ice-blue", "partners.nexus-65", "partners.nexus-choco-black", "partners.nexus-cold-black", "partners.nexus-eclipse"),
    section("Process", "partners.step-wash", "partners.step-polish", "partners.strip", "partners.kenzo-trio", "partners.step-level", "partners.kenzo-top", "partners.step-aftercare"),
    section("Kit and gallery", "partners.kit-box", "partners.kit-trio", ...numbered("partners.gallery-", 8), "gallery.partners"),
    section("Book your visit", "partners.arcane-box"),
  ] },
  { id: "shared", label: "Logo & menu", href: "/preview/landing", sections: [
    section("Logo", "logo.dark", "logo.light"),
    section("Menu photos", "menu.about", "menu.services", "menu.ourwork", "menu.partners"),
  ] },
  { id: "home", label: "Coming soon", href: "/", sections: [
    section("Hero", "home.hero.video", "home.hero.video-phone", "home.hero.poster", "home.hero.poster-phone"),
  ] },
];

// A card sits under its section heading, so "Care section: Wash photo" reads "Wash photo" there.
export function cardLabel(spot: Pick<SiteSpot, "label">): string {
  const name = spot.label.replace(/^[^:]+:\s*/, "");
  return name.charAt(0).toUpperCase() + name.slice(1);
}
