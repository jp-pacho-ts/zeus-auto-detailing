import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute, type RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Checks the whole video (size, hash, MP4 with H.264), removes its location and device data, and publishes it.
export async function POST(request: NextRequest, { params }: RouteContext<{ id: string }>) {
  const { id } = await params;
  return adminRoute(request, (actor) => admin.finishSiteVideo(actor, id));
}
