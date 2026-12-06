import type { Metadata } from "next";
import { AboutPage } from "@/components/landing/about-page";
export const metadata: Metadata = { title: "About preview | Zeus Auto Detailing", description: "Good paint deserves great protection. Car and motorcycle detailing, graphene coating, window tint and paint protection film in Tacloban City.", robots: { index: false, follow: false } };
export default function AboutPreviewPage() {
  return <AboutPage />;
}
