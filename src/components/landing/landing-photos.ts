import type { ServicePackage } from "@/types/catalog-contracts";
import { siteSpot, spotSrc } from "@/lib/site-media";

// Shop photos for the service cards (P1-88 17.13, UI/UX rulings on the CEO picks, 2026-11-16).
// One photo per service it shows. Services without an entry use a compact price row.
// Keyed by catalog slug, which the public projection already carries. Each is a website CMS spot (photo.<slug>): the admin's
// upload, else the shipped file, 4:3 1600x1200 WebP in public/media/landing,
// re-encoded from the shop's photos with no EXIF, GPS, XMP or ICC data (sources, crops and blur: P1-88 implementation handoff).
// position: focal point for the card crop; contain: shown whole on a dark mat (Kenzo kit).
export type LandingPhoto = { src: string; alt: string; position?: string; contain?: true };

export const LANDING_PHOTOS: Record<string, LandingPhoto> = {
  "basic-wash": { src: spotSrc("photo.basic-wash"), alt: "Zeus detailer drying a blue sedan's roof with a microfiber towel", position: siteSpot("photo.basic-wash")?.position },
  "signature-wash": { src: spotSrc("photo.signature-wash"), alt: "Gloved hand drying a blue sedan beside the tail light" },
  "exterior-detailing": { src: spotSrc("photo.exterior-detailing"), alt: "Detailer machine-polishing the front fender of a white pickup" },
  "full-detailing": { src: spotSrc("photo.full-detailing"), alt: "Detailer machine-polishing the hood of a white pickup" },
  "eclipse-graphene": { src: spotSrc("photo.eclipse-graphene"), alt: "Detailer applying coating to a white pickup's hood with an applicator block", position: siteSpot("photo.eclipse-graphene")?.position },
  "arcane-graphene": { src: spotSrc("photo.arcane-graphene"), alt: "Gloved detailer wiping coating across a white pickup's hood", position: siteSpot("photo.arcane-graphene")?.position },
  "kenzo-graphene": { src: spotSrc("photo.kenzo-graphene"), alt: "Kenzo coating kit: base and top bottles, Strip panel-prep spray, applicator and card", contain: true },
};

// Own keys only: a staff-set slug such as "constructor" or "__proto__" must not resolve to an Object prototype member.
export const landingPhoto = (slug: string) => Object.hasOwn(LANDING_PHOTOS, slug) ? LANDING_PHOTOS[slug] : undefined;

// A photo placed on one page (a spot of its own, e.g. "about.hero"): the shop photo's alt and focal point at the spot's own URL.
export const pagePhoto = (key: string): LandingPhoto => {
  const spot = siteSpot(key);
  if (!spot?.photo) throw new Error(`Unknown page photo ${key}`);
  return { ...LANDING_PHOTOS[spot.photo], src: spotSrc(key) };
};

// A service card's photo: the admin-uploaded cover wins (its caption is the alt text, else the service name), then the shop photo above.
export const servicePhoto = (service: Pick<ServicePackage, "slug" | "name" | "coverPhoto">): LandingPhoto | undefined =>
  service.coverPhoto ? { src: service.coverPhoto.src, alt: service.coverPhoto.caption ?? service.name } : landingPhoto(service.slug);
