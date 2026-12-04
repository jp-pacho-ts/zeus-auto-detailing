import type { Metadata } from "next";
import { AboutPage } from "@/components/landing/about-page";
export const metadata: Metadata = { title: "About preview | Zeus Auto Detailing", description: "About Zeus Auto Detailing, car and motorcycle detailing in Tacloban City.", robots: { index: false, follow: false } };
export default function AboutPreviewPage() {
  return <AboutPage />;
}
