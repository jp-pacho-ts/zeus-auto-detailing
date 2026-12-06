import type { ServicePackage } from "@/types/catalog-contracts";
import { siteSpot, spotSrc, type SiteSpotVersions } from "@/lib/site-media";

// Shop photos for the service cards (P1-88 17.13, UI/UX rulings on the CEO picks, 2026-11-16).
// One photo per service it shows. Services without an entry use a compact price row.
// Keyed by catalog slug, which the public projection already carries. Each is a website CMS spot (photo.<slug>): the admin's
// upload, else the shipped file, 4:3 1600x1200 WebP in public/media/landing,
// re-encoded from the shop's photos with no EXIF, GPS, XMP or ICC data (sources, crops and blur: P1-88 implementation handoff).
// position: focal point for the card crop; contain: shown whole on a dark mat (Kenzo kit).
export type LandingPhoto = { src: string; alt: string; position?: string; contain?: true };

// src is a getter: each read names the upload current when the page renders (spotSrc's ?v=), not when this module loaded.
export const LANDING_PHOTOS: Record<string, LandingPhoto> = {
  "basic-wash": { get src() { return spotSrc("photo.basic-wash"); }, alt: "Zeus detailer drying a blue sedan's roof with a microfiber towel", position: siteSpot("photo.basic-wash")?.position },
  "signature-wash": { get src() { return spotSrc("photo.signature-wash"); }, alt: "Gloved hand drying a blue sedan beside the tail light" },
  "exterior-detailing": { get src() { return spotSrc("photo.exterior-detailing"); }, alt: "Detailer machine-polishing the front fender of a white pickup" },
  "full-detailing": { get src() { return spotSrc("photo.full-detailing"); }, alt: "Detailer machine-polishing the hood of a white pickup" },
  "eclipse-graphene": { get src() { return spotSrc("photo.eclipse-graphene"); }, alt: "Detailer applying coating to a white pickup's hood with an applicator block", position: siteSpot("photo.eclipse-graphene")?.position },
  "arcane-graphene": { get src() { return spotSrc("photo.arcane-graphene"); }, alt: "Gloved detailer wiping coating across a white pickup's hood", position: siteSpot("photo.arcane-graphene")?.position },
  "kenzo-graphene": { get src() { return spotSrc("photo.kenzo-graphene"); }, alt: "Kenzo coating kit: base and top bottles, Strip panel-prep spray, applicator and card", contain: true },
};

// Own keys only: a staff-set slug such as "constructor" or "__proto__" must not resolve to an Object prototype member.
// A plain copy: its src is read now, and it can be passed to a client component.
export const landingPhoto = (slug: string, versions?: SiteSpotVersions): LandingPhoto | undefined => Object.hasOwn(LANDING_PHOTOS, slug) ? { ...LANDING_PHOTOS[slug], src: spotSrc(`photo.${slug}`, versions) } : undefined;

// A photo placed on one page (a spot of its own, e.g. "about.hero"): the shop photo's alt and focal point at the spot's own URL.
export const pagePhoto = (key: string, versions?: SiteSpotVersions): LandingPhoto => {
  const spot = siteSpot(key);
  if (!spot?.photo) throw new Error(`Unknown page photo ${key}`);
  return { ...LANDING_PHOTOS[spot.photo], src: spotSrc(key, versions) };
};

// A published Website upload takes priority on the Services pages. Otherwise use the catalog cover or shop photo.
export function servicePhoto(service: Pick<ServicePackage, "slug" | "name" | "coverPhoto">, versions?: SiteSpotVersions): LandingPhoto | undefined {
  const shopPhoto = landingPhoto(service.slug, versions);
  if (shopPhoto && versions && Object.hasOwn(versions, `photo.${service.slug}`)) return shopPhoto;
  return service.coverPhoto ? { src: service.coverPhoto.src, alt: service.coverPhoto.caption ?? service.name } : shopPhoto;
}
