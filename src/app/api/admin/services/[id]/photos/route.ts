import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute, type RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The service's photos and long description, for the Edit Service dialog.
export async function GET(request: NextRequest, { params }: RouteContext<{ id: string }>) {
  const { id } = await params;
  return adminRoute(request, (actor) => admin.getServiceMedia(actor, id));
}

// Upload one photo: { kind: "COVER" | "GALLERY", caption, image (base64) }. The only admin body allowed past 16 KiB.
export async function POST(request: NextRequest, { params }: RouteContext<{ id: string }>) {
  const { id } = await params;
  return adminRoute(request, (actor, body) => admin.addServicePhoto(actor, id, body), 201, admin.MAX_SERVICE_PHOTO_BODY_BYTES);
}
