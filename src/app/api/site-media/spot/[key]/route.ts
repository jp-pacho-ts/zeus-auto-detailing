import { handleSpotRequest } from "@/server/site-media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A website image or video spot (src/lib/site-media.ts): the admin's upload, or the file the site ships with.
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  return handleSpotRequest(request, (await params).key);
}
