import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// { slot, byteSize, contentHash }: starts a video upload; the parts follow as raw PUTs of partBytes each.
export async function POST(request: NextRequest) {
  return adminRoute(request, (actor, body) => admin.startSiteVideo(actor, body), 201);
}
