// Website media CMS (CEO 2026-12-05): every image and video spot on the public pages, and the photo galleries. Plain
// constants, safe for client components. Each spot has one stable public URL that serves the admin's upload when there is
// one and the file named in `fallback` otherwise, so the pages never show an empty box.
// aspect: the crop shape (width / height) the admin crops to, taken from the fallback file; null = free crop (logos) or none (videos).
export type SpotKind = "IMAGE" | "VIDEO";
export type SitePage = "All pages" | "Home" | "Landing" | "About" | "Our work" | "Partners" | "Services";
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
  // A placed page photo: the shop photo (photo.<slug>) it starts from, whose file, alt text and focal point it shares until replaced.
  photo?: string;
  // The phone box's shape where phones show the picture in a box of another shape: the crop dialog marks that part (a guide).
  phoneAspect?: number;
  // The page's CSS object-position for the picture ("55% 35%"), where it is not centred: where a phone's part of the crop sits.
  position?: string;
};
export type SiteGalleryItem = { id: string; src: string; alt: string | null; caption: string | null; width: number; height: number };
// fixed: spots (shipped photos the admin can replace, re-crop or reset) shown before the photos the admin adds.
export type SiteGallery = { key: string; page: SitePage; label: string; aspect: number; fixed: readonly string[] };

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

const PHOTO_NOTE = "service photo on the Services pages and other website sections";
const LANDING_PHOTO_SPOTS: [slug: string, file: string, label: string, alt: string][] = [
  ["basic-wash", "basic-wash", "Basic wash photo", "Zeus detailer drying a blue sedan's roof with a microfiber towel"],
  ["signature-wash", "signature-wash", "Signature wash photo", "Gloved hand drying a blue sedan beside the tail light"],
  ["exterior-detailing", "exterior-detailing", "Exterior detailing photo", "Detailer machine-polishing the front fender of a white pickup"],
  ["full-detailing", "full-detailing", "Full detailing photo", "Detailer machine-polishing the hood of a white pickup"],
  ["eclipse-graphene", "eclipse", "Eclipse graphene photo", "Detailer applying coating to a white pickup's hood with an applicator block"],
  ["arcane-graphene", "arcane", "Arcane graphene photo", "Gloved detailer wiping coating across a white pickup's hood"],
  ["kenzo-graphene", "kenzo", "Kenzo graphene photo", "Kenzo coating kit: base and top bottles, Strip panel-prep spray, applicator and card"],
];
// CEO 2026-12-06: every picture on About, Our work and Landing is its own spot under its page, so a change to one place does not
// change another. Each starts as the shop photo shown there before.
const PAGE_PHOTOS: [key: string, page: SitePage, label: string, photo: string][] = [
  ["menu.about", "All pages", "Menu photo: About link", "full-detailing"],
  ["menu.services", "All pages", "Menu photo: Services link", "signature-wash"],
  ["menu.ourwork", "All pages", "Menu photo: Our work link", "exterior-detailing"],
  ["menu.partners", "All pages", "Menu photo: Partnership link", "kenzo-graphene"],
  ["landing.about", "Landing", "About section photo", "full-detailing"],
  ["landing.concerns", "Landing", "Concerns section photo", "signature-wash"],
  ["landing.care-wash", "Landing", "Our services: Wash photo", "basic-wash"],
  ["landing.care-detailing", "Landing", "Our services: Detailing photo", "exterior-detailing"],
  ["landing.care-graphene", "Landing", "Our services: Graphene coating photo", "eclipse-graphene"],
  ["landing.work-wash", "Landing", "Workshop section: Wash photo", "signature-wash"],
  ["landing.work-detailing", "Landing", "Workshop section: Detailing photo", "exterior-detailing"],
  ["landing.work-graphene", "Landing", "Workshop section: Graphene photo", "arcane-graphene"],
  ["landing.review-1", "Landing", "Reviews: first photo", "basic-wash"],
  ["landing.review-2", "Landing", "Reviews: second photo", "exterior-detailing"],
  ["landing.review-3", "Landing", "Reviews: third photo", "eclipse-graphene"],
  ["landing.review-4", "Landing", "Reviews: fourth photo", "signature-wash"],
  ["landing.prices", "Landing", "Prices section photo", "arcane-graphene"],
  ["landing.coatings", "Landing", "Coatings banner", "eclipse-graphene"],
  ["landing.gallery-1", "Landing", "Gallery: first photo", "signature-wash"],
  ["landing.gallery-2", "Landing", "Gallery: second photo", "eclipse-graphene"],
  ["landing.band", "Landing", "Book your visit banner", "full-detailing"],
  ["about.hero", "About", "Hero banner", "full-detailing"],
  ["about.about", "About", "About section photo", "exterior-detailing"],
  ["about.services", "About", "What we do: Banner", "signature-wash"],
  ["about.service-wash", "About", "What we do: Wash", "signature-wash"],
  ["about.service-detailing", "About", "What we do: Detailing", "exterior-detailing"],
  ["about.service-graphene", "About", "What we do: Graphene coating", "eclipse-graphene"],
  ["about.gallery-1", "About", "Gallery: first photo", "arcane-graphene"],
  ["about.gallery-2", "About", "Gallery: second photo", "basic-wash"],
  ["about.band", "About", "Book your visit banner", "eclipse-graphene"],
  ["ourwork.hero", "Our work", "Hero banner", "full-detailing"],
  ["ourwork.step-wash", "Our work", "How we work: Wash photo", "signature-wash"],
  ["ourwork.step-polish", "Our work", "How we work: Polish photo", "exterior-detailing"],
  ["ourwork.step-prep", "Our work", "How we work: Prep photo", "kenzo-graphene"],
  ["ourwork.step-coat", "Our work", "How we work: Coat photo", "eclipse-graphene"],
  ["ourwork.promise", "Our work", "Promise section photo", "basic-wash"],
  ["ourwork.band", "Our work", "Book your visit banner", "arcane-graphene"],
  ["services.hero", "Services", "Hero banner", "signature-wash"],
];
// The Partners gallery's shipped photos (CEO 2026-12-06: listed in the admin, not hidden behind the gallery), in page order.
const PARTNER_GALLERY: [file: string, alt: string][] = [
  ["strip", "Strip panel-prep spray by IGL Coatings"],
  ["eclipse-angle", "Eclipse Graphene Coating box, up to 7 years protection"],
  ["arcane-angle", "Arcane bottle resting on its box beside a green edge"],
  ["kenzo-top", "Kenzo top bottle with a white cap"],
  ["strip-angle", "Strip bottle in the kit, bio-surfactant 0.5 % panel-prep spray"],
  ["kenzo-base-angle", "Kenzo base bottle lying beside the IGL Coatings card holder"],
  ["arcane-label", "Arcane box label: hybrid polysiloxane graphene ceramic coating"],
  ["eclipse-box", "Eclipse Graphene Coating box with the bottle"],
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
  ["kit-box", "Kit section: first photo", 1600 / 1066],
  ["arcane-box", "Arcane box photo", 1600 / 1066],
  ["nexus-logo", "Nexus logo", 190 / 77],
  ["nexus-85r", "Window film: NEX 85R", 875 / 575],
  ["nexus-ice-blue", "Window film: Ice Blue", 875 / 575],
  ["nexus-65", "Window film: NEX 65", 875 / 575],
  ["nexus-choco-black", "Window film: Choco Black", 875 / 575],
  ["nexus-cold-black", "Window film: Cold Black", 875 / 575],
  ["nexus-eclipse", "Window film: Eclipse", 875 / 575],
];
// Owner 2026-12-06: the coating openers and the added process steps reuse shipped photos under their own spots.
const PARTNER_SHARED: [name: string, label: string, file: string, aspect: number][] = [
  ["reveal-kenzo", "Kenzo opening photo", "kenzo-base-angle", TALL],
  ["reveal-arcane", "Arcane opening photo", "arcane-angle", TALL],
  ["reveal-eclipse", "Eclipse opening photo", "eclipse-angle", TALL],
  ["step-wash", "Wash step photo", "kit-box", 1600 / 1066],
  ["step-polish", "Polish step photo", "kenzo-base-angle", TALL],
  ["step-level", "Level step photo", "arcane-angle", TALL],
  ["step-aftercare", "Aftercare step photo", "arcane-label", TALL],
];

// CEO 2026-12-06: a photo is cropped to the shape of the box it fills on the website. Measured in the browser on the preview
// pages: [desktop at 1920x1080, phone at 390x844 when phones show another shape]. Boxes that follow the screen height are a
// little narrower on 16:10 laptops; cover-fit then trims the sides. Keep in step with the page CSS (landing.css).
const HERO: readonly [number, number] = [1.76, 0.48], SECTION: readonly [number, number] = [2.74, 0.77], CONCERNS: readonly [number, number] = [2.74, 0.82];
const BAND: readonly [number, number] = [1.81, 1.3], STEP: readonly [number, number] = [16 / 9, 4 / 3], PRODUCT: readonly [number, number] = [0.8, 4 / 3];
const FULL: readonly [number, number] = [16 / 9, 0.46], CARE: readonly [number, number] = [1.52, 0.94], FOUR_THREE = [4 / 3] as const;
export const PAGE_SHAPES: Readonly<Record<string, readonly [desktop: number, phone?: number]>> = {
  "home.hero.poster": FULL, "home.hero.poster-phone": [0.46], "landing.hero.poster": HERO, "landing.hero.poster-phone": [0.48],
  "menu.about": FULL, "menu.services": FULL, "menu.ourwork": FULL, "menu.partners": FULL,
  "landing.about": SECTION, "landing.concerns": CONCERNS, "landing.care-wash": CARE, "landing.care-detailing": CARE, "landing.care-graphene": CARE,
  "landing.work-wash": STEP, "landing.work-detailing": STEP, "landing.work-graphene": STEP,
  "landing.review-1": FOUR_THREE, "landing.review-2": FOUR_THREE, "landing.review-3": FOUR_THREE, "landing.review-4": FOUR_THREE,
  "landing.prices": [2.29, 1.67], "landing.coatings": [2.59, 0.7], "landing.gallery-1": FOUR_THREE, "landing.gallery-2": FOUR_THREE, "landing.band": BAND,
  "about.hero": HERO, "about.about": SECTION, "about.services": CONCERNS, "about.gallery-1": FOUR_THREE, "about.gallery-2": FOUR_THREE, "about.band": BAND,
  "about.service-wash": [8], "about.service-detailing": [8], "about.service-graphene": [8],
  "about.service-tint": [8], "about.service-ppf": [8], "about.service-repaint": [8],
  "ourwork.hero": HERO, "ourwork.step-wash": STEP, "ourwork.step-polish": STEP, "ourwork.step-prep": STEP, "ourwork.step-coat": STEP,
  "ourwork.promise": CONCERNS, "ourwork.band": BAND, "services.hero": HERO,
  "partners.hero-kit": HERO, "partners.kenzo-card": SECTION, "partners.kenzo-trio-tall": CONCERNS,
  "partners.kenzo-base": PRODUCT, "partners.arcane": PRODUCT, "partners.eclipse": PRODUCT,
  "partners.strip": STEP, "partners.kenzo-trio": STEP, "partners.kenzo-top": STEP, "partners.kit-box": FOUR_THREE, "partners.kit-trio": FOUR_THREE,
  "partners.arcane-box": BAND,
  "partners.nexus-logo": [190 / 77], "partners.step-wash": STEP, "partners.step-polish": STEP, "partners.step-level": STEP, "partners.step-aftercare": STEP,
  "partners.reveal-kenzo": [1067 / 1600, 0.75], "partners.reveal-arcane": [1067 / 1600, 0.75], "partners.reveal-eclipse": [1067 / 1600, 0.75],
  ...Object.fromEntries(["85r", "ice-blue", "65", "choco-black", "cold-black", "eclipse"].map((s) => [`partners.nexus-${s}`, [875 / 575] as const])),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`partners.gallery-${i + 1}`, [1] as const])),
};
// The shop photos' CSS focal points (landing-photos.ts shows them at these); centred when not listed.
const POSITIONS: Readonly<Record<string, string>> = { "basic-wash": "55% 35%", "eclipse-graphene": "40% 40%", "arcane-graphene": "35% 40%" };
const shaped = (s: SiteSpot): SiteSpot => {
  const shape = PAGE_SHAPES[s.key];
  return shape ? { ...s, aspect: shape[0], ...(shape[1] === undefined ? {} : { phoneAspect: shape[1] }) } : s;
};

export const SITE_SPOTS: readonly SiteSpot[] = ([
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
  ...LANDING_PHOTO_SPOTS.map(([slug, file, label, alt]): SiteSpot => ({
    ...image(`photo.${slug}`, "Services", `${label} (${PHOTO_NOTE})`, `/media/landing/${file}.webp`, 4 / 3, alt),
    ...(POSITIONS[slug] ? { position: POSITIONS[slug] } : {}),
  })),
  ...PAGE_PHOTOS.map(([key, page, label, photo]): SiteSpot => {
    const [, file, , alt] = LANDING_PHOTO_SPOTS.find(([slug]) => slug === photo)!;
    return { ...image(key, page, label, `/media/landing/${file}.webp`, 4 / 3, alt), photo, ...(POSITIONS[photo] ? { position: POSITIONS[photo] } : {}) };
  }),
  image("about.service-tint", "About", "What we do: Window tint", "", 8, ""),
  image("about.service-ppf", "About", "What we do: Paint protection film", "", 8, ""),
  image("about.service-repaint", "About", "What we do: Repaint", "", 8, ""),
  ...PARTNER_SPOTS.map(([name, label, aspect]) => image(`partners.${name}`, "Partners", label, `/media/partners/${name}.webp`, aspect, "")),
  image("partners.kit-trio", "Partners", "Kit section: second photo", "/media/partners/kenzo-trio.webp", WIDE, ""),
  ...PARTNER_SHARED.map(([name, label, file, aspect]) => image(`partners.${name}`, "Partners", label, `/media/partners/${file}.webp`, aspect, "")),
  ...PARTNER_GALLERY.map(([file, alt], i) => image(`partners.gallery-${i + 1}`, "Partners", `Gallery photo ${i + 1}`, `/media/partners/${file}.webp`, 1, alt)),
] satisfies SiteSpot[]).map(shaped);

export const SITE_GALLERIES: readonly SiteGallery[] = [
  { key: "gallery.ourwork", page: "Our work", label: "Gallery", aspect: 1, fixed: [] },
  { key: "gallery.about", page: "About", label: "Gallery", aspect: 1, fixed: [] },
  { key: "gallery.partners", page: "Partners", label: "Gallery", aspect: 1, fixed: PARTNER_GALLERY.map((_, i) => `partners.gallery-${i + 1}`) },
];

const SPOTS = new Map(SITE_SPOTS.map((s) => [s.key, s]));
const GALLERIES = new Map(SITE_GALLERIES.map((g) => [g.key, g]));
// Map lookups: a hand-typed "__proto__" or "constructor" never resolves to an Object prototype member.
export const siteSpot = (key: string) => SPOTS.get(key);
export const siteGallery = (key: string) => GALLERIES.get(key);

// CEO 2026-12-06: a spot URL names its published upload (?v=, the content hash's start), so a new photo or crop is a new URL
// and no cache (the browser's, Next's image optimizer) keeps showing the old one. Set per request before the page renders:
// on the server by loadSpotVersions, in the browser by <SpotVersions> (src/components/site-media-versions.tsx). A spot with
// no upload, or no versions known, keeps the plain URL.
export type SiteSpotVersions = Readonly<Record<string, string>>;
let versions: SiteSpotVersions = {};
export const setSpotVersions = (next: Readonly<Record<string, string>>) => { versions = next; };
export const spotSrc = (key: string, current: SiteSpotVersions = versions) => {
  const v = Object.hasOwn(current, key) ? current[key] : undefined;
  return v ? `/api/site-media/spot/${key}?v=${encodeURIComponent(v)}` : `/api/site-media/spot/${key}`;
};
export const itemSrc = (id: string) => `/api/site-media/item/${id}`;
