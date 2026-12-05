import type { Metadata } from "next";
import { listGallery } from "@/server/site-media";
import { AboutPage } from "@/components/landing/about-page";
export const metadata: Metadata = { title: "About preview | Zeus Auto Detailing", description: "About Zeus Auto Detailing, car and motorcycle detailing in Tacloban City.", robots: { index: false, follow: false } };
// Reads the admin's gallery on each request (website CMS); a failed read shows the shipped photos.
export const dynamic = "force-dynamic";
export default async function AboutPreviewPage() {
  const gallery = await listGallery("gallery.about").catch(() => []);
  return <AboutPage gallery={gallery} />;
}
