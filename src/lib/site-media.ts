// Website media CMS (CEO 2026-12-05): every image and video spot on the public pages, and the photo galleries. Plain
// constants, safe for client components. Each spot has one stable public URL that serves the admin's upload when there is
// one and the file named in `fallback` otherwise, so the pages never show an empty box.
// aspect: the crop shape (width / height) the admin crops to, taken from the fallback file; null = free crop (logos) or none (videos).
export type SpotKind = "IMAGE" | "VIDEO";
export type SitePage = "All pages" | "Home" | "Landing" | "About" | "Our work" | "Partners";
export type SiteSpot = {
  key: string;
  page: SitePage;
  label: string;
  kind: SpotKind;
  fallback: string;
  aspect: number | null;
  format: "webp" | "png" | "mp4";
  alt: string;
  posterOf?: string;
};
export type SiteGalleryItem = { id: string; src: string; alt: string | null; caption: string | null; width: number; height: number };
export type SiteGallery = { key: string; page: SitePage; label: string; aspect: number; fallback: readonly (readonly [src: string, alt: string])[] };

export const MAX_IMAGE_INPUT_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const VIDEO_PART_BYTES = 4 * 1024 * 1024;
export const MAX_GALLERY_ITEMS = 24;
export const MAX_ALT = 160;
export const MAX_CAPTION = 120;

const image = (key: string, page: SitePage, label: string, fallback: string, aspect: number, alt: string): SiteSpot =>
  ({ key, page, label, kind: "IMAGE", fallback, aspect, format: "webp", alt });
const video = (key: string, page: SitePage, label: string, fallback: string): SiteSpot =>
  ({ key, page, label, kind: "VIDEO", fallback, aspect: null, format: "mp4", alt: "" });
const poster = (key: string, page: SitePage, label: string, fallback: string, posterOf: string): SiteSpot =>
  ({ ...image(key, page, label, fallback, 16 / 9, ""), posterOf });

const PHOTO_NOTE = "also on About, Our work and service cards without their own cover";
const LANDING_PHOTO_SPOTS: [slug: string, file: string, label: string, alt: string][] = [
  ["basic-wash", "basic-wash", "Basic wash photo", "Zeus detailer drying a blue sedan's roof with a microfiber towel"],
  ["signature-wash", "signature-wash", "Signature wash photo", "Gloved hand drying a blue sedan beside the tail light"],
  ["exterior-detailing", "exterior-detailing", "Exterior detailing photo", "Detailer machine-polishing the front fender of a white pickup"],
  ["full-detailing", "full-detailing", "Full detailing photo", "Detailer machine-polishing the hood of a white pickup"],
  ["eclipse-graphene", "eclipse", "Eclipse graphene photo", "Detailer applying coating to a white pickup's hood with an applicator block"],
  ["arcane-graphene", "arcane", "Arcane graphene photo", "Gloved detailer wiping coating across a white pickup's hood"],
  ["kenzo-graphene", "kenzo", "Kenzo graphene photo", "Kenzo coating kit: base and top bottles, Strip panel-prep spray, applicator and card"],
];
const TALL = 1067 / 1600, WIDE = 1600 / 1067;
const PARTNER_SPOTS: [name: string, label: string, aspect: number][] = [
  ["hero-kit", "Hero photo", WIDE],
  ["kenzo-card", "About photo", WIDE],
  ["kenzo-trio-tall", "Concerns photo", TALL],
  ["kenzo-base", "Kenzo product photo", TALL],
  ["arcane", "Arcane product photo", TALL],
  ["eclipse", "Eclipse product photo", TALL],
  ["strip", "Prep step photo", 1066 / 1600],
  ["kenzo-trio", "Apply step photo", WIDE],
  ["kenzo-top", "Cure step photo", TALL],
  ["kit-box", "Kit photo", 1600 / 1066],
  ["arcane-box", "Arcane box photo", 1600 / 1066],
];

export const SITE_SPOTS: readonly SiteSpot[] = [
  { key: "logo.dark", page: "All pages", label: "Logo (for dark backgrounds)", kind: "IMAGE", fallback: "/images/logo.png", aspect: null, format: "png", alt: "" },
  { key: "logo.light", page: "All pages", label: "Logo (for light backgrounds and emails)", kind: "IMAGE", fallback: "/images/logo-light.png", aspect: null, format: "png", alt: "" },
  video("home.hero.video", "Home", "Hero video", "/media/home/hero-1080.mp4"),
  video("home.hero.video-phone", "Home", "Hero video (phones)", "/media/home/hero-720.mp4"),
  poster("home.hero.poster", "Home", "Hero poster", "/media/home/hero-poster.jpg", "home.hero.video"),
  poster("home.hero.poster-phone", "Home", "Hero poster (phones)", "/media/home/hero-poster-720.jpg", "home.hero.video-phone"),
  video("landing.hero.video", "Landing", "Hero video", "/media/landing-hero/zeus-cut-1080.mp4"),
  video("landing.hero.video-phone", "Landing", "Hero video (phones)", "/media/landing-hero/zeus-cut-720.mp4"),
  poster("landing.hero.poster", "Landing", "Hero poster", "/media/home/hero-poster.jpg", "landing.hero.video"),
  poster("landing.hero.poster-phone", "Landing", "Hero poster (phones)", "/media/home/hero-poster-720.jpg", "landing.hero.video-phone"),
  ...LANDING_PHOTO_SPOTS.map(([slug, file, label, alt]) => image(`photo.${slug}`, "Landing", `${label} (${PHOTO_NOTE})`, `/media/landing/${file}.webp`, 4 / 3, alt)),
  ...PARTNER_SPOTS.map(([name, label, aspect]) => image(`partners.${name}`, "Partners", label, `/media/partners/${name}.webp`, aspect, "")),
];

export const SITE_GALLERIES: readonly SiteGallery[] = [
  { key: "gallery.ourwork", page: "Our work", label: "Gallery", aspect: 1, fallback: [] },
  { key: "gallery.about", page: "About", label: "Gallery", aspect: 1, fallback: [] },
  {
    key: "gallery.partners", page: "Partners", label: "Gallery", aspect: 1,
    fallback: ([
      ["strip", "Strip panel-prep spray by IGL Coatings"],
      ["eclipse-angle", "Eclipse Graphene Coating box, up to 7 years protection"],
      ["arcane-angle", "Arcane bottle resting on its box beside a green edge"],
      ["kenzo-top", "Kenzo top bottle with a white cap"],
      ["strip-angle", "Strip bottle in the kit, bio-surfactant 0.5 % panel-prep spray"],
      ["kenzo-base-angle", "Kenzo base bottle lying beside the IGL Coatings card holder"],
      ["arcane-label", "Arcane box label: hybrid polysiloxane graphene ceramic coating"],
      ["eclipse-box", "Eclipse Graphene Coating box with the bottle"],
    ] as const).map(([name, alt]) => [`/media/partners/${name}.webp`, alt] as const),
  },
];

const SPOTS = new Map(SITE_SPOTS.map((s) => [s.key, s]));
const GALLERIES = new Map(SITE_GALLERIES.map((g) => [g.key, g]));
// Map lookups: a hand-typed "__proto__" or "constructor" never resolves to an Object prototype member.
export const siteSpot = (key: string) => SPOTS.get(key);
export const siteGallery = (key: string) => GALLERIES.get(key);

export const spotSrc = (key: string) => `/api/site-media/spot/${key}`;
export const itemSrc = (id: string) => `/api/site-media/item/${id}`;
