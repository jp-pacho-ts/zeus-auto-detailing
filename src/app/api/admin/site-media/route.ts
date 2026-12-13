import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute } from "@/server/admin/http";

export async function PUT(request: NextRequest) {
  return adminRoute(request, (actor, body) => admin.setSiteReview(actor, body));
}

export async function PATCH(request: NextRequest) {
  return adminRoute(request, (actor, body) => admin.setWebsiteCopy(actor, body), 200, 96 * 1024);
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Every spot and gallery of the website, with what is uploaded now, and the storage used.
export async function GET(request: NextRequest) {
  return adminRoute(request, (actor) => admin.getSiteMediaOverview(actor));
}
