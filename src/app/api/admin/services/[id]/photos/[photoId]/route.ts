import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute, type RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// { caption }: set or clear (null) the caption.
export async function PATCH(request: NextRequest, { params }: RouteContext<{ id: string; photoId: string }>) {
  const { id, photoId } = await params;
  return adminRoute(request, (actor, body) => admin.setServicePhotoCaption(actor, id, photoId, body));
}

export async function DELETE(request: NextRequest, { params }: RouteContext<{ id: string; photoId: string }>) {
  const { id, photoId } = await params;
  return adminRoute(request, (actor) => admin.removeServicePhoto(actor, id, photoId));
}
