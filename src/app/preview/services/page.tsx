import type { Metadata } from "next";
import { getBookingCatalog } from "@/server/catalog";
import { getLandingStatus } from "@/server/landing/status";
import { ServicesListPage } from "@/components/landing/landing-service-pages";
import { loadSpotVersions } from "@/server/site-media";
import { SpotVersions } from "@/components/site-media-versions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Services and prices | Zeus Auto Detailing",
  description: "Car and motorcycle washing, detailing, graphene coating, tint, PPF and repaint in Tacloban City. Photos, prices by vehicle size and what's included.",
  robots: { index: false, follow: false },
};

export default async function ServicesPage() {
  const [catalog, status, versions] = await Promise.all([getBookingCatalog(), getLandingStatus(), loadSpotVersions()]);
  return <><SpotVersions versions={versions} /><ServicesListPage versions={versions} catalog={catalog.ok ? catalog.data : null} status={status} /></>;
}
