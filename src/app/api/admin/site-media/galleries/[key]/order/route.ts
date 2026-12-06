import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute, type RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// { ids }: the whole gallery, in its new order.
export async function POST(request: NextRequest, { params }: RouteContext<{ key: string }>) {
  const { key } = await params;
  return adminRoute(request, (actor, body) => admin.orderSiteGallery(actor, key, body));
}
