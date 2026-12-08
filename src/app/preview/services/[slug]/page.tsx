import { loadWebsiteCopy } from "@/server/site-media";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getBookingCatalog } from "@/server/catalog";
import { getLandingStatus } from "@/server/landing/status";
import { ServiceDetailPage, ServicesListPage, SERVICES_HOME, categoryAnchor } from "@/components/landing/landing-service-pages";
import { categoryPage } from "@/components/landing/landing-pages";
import { loadSpotVersions } from "@/server/site-media";
import { SpotVersions } from "@/components/site-media-versions";

export const dynamic = "force-dynamic";

// One catalog read per request, shared by the metadata and the page.
const loadCatalog = cache(getBookingCatalog);
type Props = { params: Promise<{ slug: string }> };

// The title only ever comes from a catalog service, never from the URL. Preview pages stay out of search.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await loadCatalog();
  const service = catalog.ok ? catalog.data.services.find((s) => s.slug === slug) : undefined;
  const robots = { index: false, follow: false };
  if (!service) return { title: "Services | Zeus Auto Detailing", robots };
  return { title: `${service.name} | Zeus Auto Detailing`, description: service.description ?? `${service.name} at Zeus Auto Detailing, Tacloban City.`, robots };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  // The landing's category links (wash, detailing, graphene-coating) open that category on the services page.
  const category = categoryPage(slug);
  if (category) redirect(`${SERVICES_HOME}#${categoryAnchor(category.kind)}`);
  const [copy, catalog, status, versions] = await Promise.all([loadWebsiteCopy(), loadCatalog(), getLandingStatus(), loadSpotVersions()]);
  // The catalog is down: the list page's "unavailable" notice, not a 404 for a service that may well exist.
  if (!catalog.ok) return <><SpotVersions versions={versions} /><ServicesListPage copy={copy} versions={versions} catalog={null} status={status} /></>;
  const service = catalog.data.services.find((s) => s.slug === slug);
  if (!service) notFound();
  return <><SpotVersions versions={versions} /><ServiceDetailPage copy={copy} versions={versions} catalog={catalog.data} service={service} status={status} /></>;
}
