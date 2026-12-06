import type { NextRequest } from "next/server";
import { siteMediaOriginalRoute } from "@/server/admin/site-media";
import type { RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The uncropped original of a published photo, for editing its crop. Staff session (ADMIN) required; never cached.
export async function GET(request: NextRequest, { params }: RouteContext<{ id: string }>) {
  const { id } = await params;
  return siteMediaOriginalRoute(request, id);
}
