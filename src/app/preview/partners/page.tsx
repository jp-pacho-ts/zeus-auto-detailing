import type { Metadata } from "next";
import { PartnersPage } from "@/components/landing/partners-page";
export const metadata: Metadata = { title: "Coating partners preview | Zeus Auto Detailing", description: "The products Zeus Auto Detailing uses in its services: IGL Coatings Kenzo and Arcane and Intergalactic Chemicals Eclipse graphene coatings, and Nexus window film.", robots: { index: false, follow: false } };
export default function PartnersPreviewPage() {
  return <PartnersPage />;
}
