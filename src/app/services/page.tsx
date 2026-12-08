import type { Metadata } from "next";
import { getLandingStatus } from "@/server/landing/status";
import { getBookingCatalog } from "@/server/catalog";
import { LandingPage } from "@/components/landing/landing-page";
import { brandConfig } from "@/config/brand";
export const dynamic = "force-dynamic";
const title = `Services and prices | ${brandConfig.businessName}`;
const description = "Washes, detailing, graphene coating, window tint, paint protection film and panel repaint in Tacloban City. Prices by vehicle size.";
export const metadata: Metadata = { title, description, openGraph: { title, description } };
export default async function ServicesPage() {
  const [catalog, status] = await Promise.all([getBookingCatalog(), getLandingStatus()]);
  return <LandingPage catalog={catalog.ok ? catalog.data : null} status={status} view="services" />;
}
