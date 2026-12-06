import type { Metadata } from "next";
import { listGallery } from "@/server/site-media";
import { PartnersPage } from "@/components/landing/partners-page";
export const metadata: Metadata = { title: "Coating partners preview | Zeus Auto Detailing", description: "The graphene coatings Zeus Auto Detailing applies in its coating service: IGL Coatings Kenzo and Arcane, and Intergalactic Chemicals Eclipse.", robots: { index: false, follow: false } };
// Reads the admin's gallery on each request (website CMS); a failed read shows the shipped photos.
export const dynamic = "force-dynamic";
export default async function PartnersPreviewPage() {
  const gallery = await listGallery("gallery.partners").catch(() => []);
  return <PartnersPage gallery={gallery} />;
}
