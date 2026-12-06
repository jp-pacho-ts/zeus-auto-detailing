import * as React from "react";
import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { BookingStage } from "@/components/booking/booking-stage";
import { loadSpotVersions } from "@/server/site-media";
import { SpotVersions } from "@/components/site-media-versions";

export const metadata: Metadata = {
  title: `Book an Appointment | ${brandConfig.businessName}`,
  description: `Book your detailing appointment at ${brandConfig.businessName} in ${brandConfig.location}.`,
};

interface BookPageProps {
  searchParams: Promise<{ service?: string; vehicle?: string }>;
}

export default async function BookPage({ searchParams }: BookPageProps) {
  const [params, versions] = await Promise.all([searchParams, loadSpotVersions()]);
  return (<>
    <SpotVersions versions={versions} />
    <BookingStage>
      <BookingWizard initialServiceId={params.service} initialVehicleName={params.vehicle} />
    </BookingStage>
  </>);
}
