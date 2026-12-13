import { handleItemRequest } from "@/server/site-media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A published gallery photo. A new upload gets a new id, so a URL always shows the same image.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleItemRequest(request, (await params).id);
}
