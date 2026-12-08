import { loadWebsiteCopy } from "@/server/site-media";
import type { Metadata } from "next";
import { listGallery, loadSpotVersions } from "@/server/site-media";
import { SpotVersions } from "@/components/site-media-versions";
import { PartnersPage } from "@/components/landing/partners-page";
export const metadata: Metadata = { title: "Coating partners | Zeus Auto Detailing", description: "The products Zeus Auto Detailing uses in its services: IGL Coatings Kenzo and Arcane and Intergalactic Chemicals Eclipse graphene coatings, and Nexus window film." };
// Reads the admin's gallery on each request (website CMS); a failed read shows the shipped photos.
export const dynamic = "force-dynamic";
export default async function PartnersPageRoute() {
  const [copy, gallery, versions] = await Promise.all([loadWebsiteCopy(), listGallery("gallery.partners").catch(() => []), loadSpotVersions()]);
  return <><SpotVersions versions={versions} /><PartnersPage copy={copy} gallery={gallery} /></>;
}
