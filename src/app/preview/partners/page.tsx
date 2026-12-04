import type { Metadata } from "next";
import { PartnersPage } from "@/components/landing/partners-page";
export const metadata: Metadata = { title: "Coating partners preview | Zeus Auto Detailing", description: "The graphene coatings Zeus Auto Detailing applies in its coating service: IGL Coatings Kenzo and Arcane, and Intergalactic Chemicals Eclipse.", robots: { index: false, follow: false } };
export default function PartnersPreviewPage() {
  return <PartnersPage />;
}
