import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute, type RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// { alt, caption }: set or clear (null) a published upload's text.
export async function PATCH(request: NextRequest, { params }: RouteContext<{ id: string }>) {
  const { id } = await params;
  return adminRoute(request, (actor, body) => admin.setSiteMediaMeta(actor, id, body));
}

// Removes a gallery photo, or resets a spot to the file the site ships with.
export async function DELETE(request: NextRequest, { params }: RouteContext<{ id: string }>) {
  const { id } = await params;
  return adminRoute(request, (actor) => admin.removeSiteMedia(actor, id));
}
