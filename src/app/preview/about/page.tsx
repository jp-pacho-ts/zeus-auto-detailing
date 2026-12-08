import { loadWebsiteCopy } from "@/server/site-media";
import type { Metadata } from "next";
import { listGallery, loadSpotVersions } from "@/server/site-media";
import { SpotVersions } from "@/components/site-media-versions";
import { AboutPage } from "@/components/landing/about-page";
export const metadata: Metadata = { title: "About preview | Zeus Auto Detailing", description: "Good paint deserves great protection. Car and motorcycle detailing, graphene coating, window tint and paint protection film in Tacloban City.", robots: { index: false, follow: false } };
// Reads the admin's gallery on each request (website CMS); a failed read shows the shipped photos.
export const dynamic = "force-dynamic";
export default async function AboutPreviewPage() {
  const [copy, gallery, versions] = await Promise.all([loadWebsiteCopy(), listGallery("gallery.about").catch(() => []), loadSpotVersions()]);
  return <><SpotVersions versions={versions} /><AboutPage copy={copy} gallery={gallery} versions={versions} /></>;
}
