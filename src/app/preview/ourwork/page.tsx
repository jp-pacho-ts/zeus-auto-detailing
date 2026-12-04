import type { Metadata } from "next";
import { OurWorkPage } from "@/components/landing/our-work-page";
const description = "How Zeus Auto Detailing in Tacloban City works on your car or motorcycle, and what you get from us.";
export const metadata: Metadata = { title: "Our work preview | Zeus Auto Detailing", description, robots: { index: false, follow: false } };
export default function OurWorkPreviewPage() {
  return <OurWorkPage />;
}
