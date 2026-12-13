import { loadWebsiteCopy } from "@/server/site-media";
import { getLandingStatus } from "@/server/landing/status";
import { getBookingCatalog } from "@/server/catalog";
import { LandingPage } from "@/components/landing/landing-page";
import { loadSpotVersions, readSiteReviews } from "@/server/site-media";
import { SpotVersions } from "@/components/site-media-versions";
export const dynamic = "force-dynamic";
export default async function HomePage() {
    const [copy, catalog, status, versions, reviews] = await Promise.all([loadWebsiteCopy(), getBookingCatalog(), getLandingStatus(), loadSpotVersions(), readSiteReviews().catch(() => [])]);
    return <><SpotVersions versions={versions} /><LandingPage copy={copy} reviews={reviews} versions={versions} catalog={catalog.ok ? catalog.data : null} status={status} /></>;
}
