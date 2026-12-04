import type { NextRequest } from "next/server";
import { DomainError } from "@/server/errors";
import { rateLimit } from "@/server/http";
import { readServicePhoto, servicePhotoResponse } from "@/server/service-photos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const plain = (status: number, extra: Record<string, string> = {}) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra } });

// A stored service photo for the landing page and /book (20261130000000). Unknown or malformed ids are a plain 404.
export async function GET(request: NextRequest, { params }: { params: Promise<{ photoId: string }> }) {
  try {
    rateLimit(request.headers, "service-photo", 300);
  } catch (error) {
    if (error instanceof DomainError && error.code === "RATE_LIMITED") return plain(429, { "Retry-After": "60" });
    return plain(503, { "Retry-After": "10" });
  }
  try {
    const photo = await readServicePhoto((await params).photoId, { signal: request.signal });
    return photo ? servicePhotoResponse(photo) : plain(404);
  } catch {
    return plain(503, { "Retry-After": "10" });
  }
}
