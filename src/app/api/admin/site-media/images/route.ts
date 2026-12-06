import type { NextRequest } from "next/server";
import * as admin from "@/server/admin";
import { adminRoute } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// { slot, image, original, copyOriginalFrom, crop, alt, caption }: a photo for a spot or a gallery. Base64 images, so the body
// may be up to admin.MAX_SITE_IMAGE_BODY_BYTES.
export async function POST(request: NextRequest) {
  return adminRoute(request, (actor, body) => admin.saveSiteImage(actor, body), 201, admin.MAX_SITE_IMAGE_BODY_BYTES);
}
