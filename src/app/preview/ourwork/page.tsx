import type { Metadata } from "next";
import { getLandingStatus } from "@/server/landing/status";
import { OurWorkPage } from "@/components/landing/our-work-page";
export const dynamic = "force-dynamic";
const description = "How Zeus Auto Detailing in Tacloban City works on your car or motorcycle, and what you get from us.";
export const metadata: Metadata = { title: "Our work | Zeus Auto Detailing", description, robots: { index: false, follow: false }, openGraph: { title: "Our work | Zeus Auto Detailing", description } };
export default async function OurWorkPreviewPage() {
  return <OurWorkPage status={await getLandingStatus()} />;
}
