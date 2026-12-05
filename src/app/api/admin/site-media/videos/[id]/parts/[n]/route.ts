import type { NextRequest } from "next/server";
import { siteVideoPartRoute } from "@/server/admin/site-media";
import type { RouteContext } from "@/server/admin/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Part n of a started video, as application/octet-stream, at most 4 MiB. A retry replaces the part.
export async function PUT(request: NextRequest, { params }: RouteContext<{ id: string; n: string }>) {
  const { id, n } = await params;
  return siteVideoPartRoute(request, id, n);
}
