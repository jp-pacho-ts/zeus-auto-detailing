import { getLandingStatus } from "@/server/landing/status";
import { getBookingCatalog } from "@/server/catalog";
import { LandingPage } from "@/components/landing/landing-page";
export const dynamic = "force-dynamic";
export default async function HomePage() {
  const [catalog, status] = await Promise.all([getBookingCatalog(), getLandingStatus()]);
  return <LandingPage catalog={catalog.ok ? catalog.data : null} status={status} />;
}
