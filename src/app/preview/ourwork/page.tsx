import type { Metadata } from "next";
import { listGallery } from "@/server/site-media";
import { OurWorkPage } from "@/components/landing/our-work-page";
const description = "How Zeus Auto Detailing in Tacloban City works on your car or motorcycle, and what you get from us.";
export const metadata: Metadata = { title: "Our work preview | Zeus Auto Detailing", description, robots: { index: false, follow: false } };
// Reads the admin's gallery on each request (website CMS); a failed read shows the shipped photos.
export const dynamic = "force-dynamic";
export default async function OurWorkPreviewPage() {
  const gallery = await listGallery("gallery.ourwork").catch(() => []);
  return <OurWorkPage gallery={gallery} />;
}
