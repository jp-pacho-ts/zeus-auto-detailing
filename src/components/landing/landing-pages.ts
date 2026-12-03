import type { CatalogServiceKind } from "@/types/catalog-contracts";

// LE 2026-11-20: each service has its own page at /preview/services/<slug> (landing-service-pages). A category slug
// below opens that category's section of /preview/services.
export const CATEGORY_PAGES = {
  wash: { kind: "WASH", title: "Wash", photo: "basic-wash" },
  detailing: { kind: "DETAILING", title: "Detailing", photo: "exterior-detailing" },
  "graphene-coating": { kind: "GRAPHENE", title: "Graphene coating", photo: "eclipse-graphene" },
} as const satisfies Record<string, { kind: CatalogServiceKind; title: string; photo: string }>;
export type CategoryPage = keyof typeof CATEGORY_PAGES;

export const CATEGORY_LABEL: Record<CatalogServiceKind, string> = {
  WASH: "Wash", DETAILING: "Detailing", GRAPHENE: "Graphene coating", TINT: "Window tint", PPF: "Paint protection film", REPAINT: "Repaint",
};

export const SERVICES_HOME = "/preview/services";
export const servicePage = (slug: string) => `${SERVICES_HOME}/${encodeURIComponent(slug)}`;
export const categoryAnchor = (c: CatalogServiceKind) => `category-${c.toLowerCase()}`;
// The landing's category cards open their section of /preview/services.
export const categoryHref = (slug: CategoryPage) => `${SERVICES_HOME}#${categoryAnchor(CATEGORY_PAGES[slug].kind)}`;

// Own keys only, so a slug such as "constructor" never resolves to an Object prototype member.
export const categoryPage = (slug: string) => Object.hasOwn(CATEGORY_PAGES, slug) ? CATEGORY_PAGES[slug as CategoryPage] : undefined;

// LE 2026-11-28: each header menu link opens its own coming-soon page (/preview/<key>) until that page is built.
export const MENU_PAGES = {
  about: { title: "About", photo: "full-detailing" },
  services: { title: "Services", photo: "signature-wash" },
  work: { title: "Our work", photo: "exterior-detailing" },
  // The product brands the shop uses in its detailing.
  partnership: { title: "Partnership", photo: "kenzo-graphene" },
} as const;
export const menuPage = (slug: string) => Object.hasOwn(MENU_PAGES, slug) ? MENU_PAGES[slug as keyof typeof MENU_PAGES] : undefined;
