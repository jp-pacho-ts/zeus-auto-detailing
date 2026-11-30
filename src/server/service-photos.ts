import "server-only";
import type { PrismaClient } from "@prisma/client";
import { AdminIdSchema } from "@/lib/admin-validation";
import { createSemaphore } from "./auth/semaphore";
import { prisma } from "./db";

// Public service photos (20261130000000). The images are the sanitized copies admins uploaded for the customer pages, so
// no session is needed; an id is a random UUID, and a photo of a deactivated service is reachable only by that id.
// One read-only, time-boxed query for the image row alone (never the service or who uploaded it), on its own small
// permit so a page of photos cannot starve booking reads. A replaced photo gets a new id, so a cached copy is never stale;
// a removed one drops out of browser caches within a day.
export const SERVICE_PHOTO_READ_POLICY = { statementTimeoutMs: 2000, permit: { maxActive: 2, maxQueued: 40, maxWaitMs: 3000 } } as const;
const permit = createSemaphore(SERVICE_PHOTO_READ_POLICY.permit);
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export interface ServicePhotoImage { contentType: string; data: Uint8Array }

export async function readServicePhoto(rawPhotoId: unknown, options: { db?: PrismaClient; signal?: AbortSignal } = {}): Promise<ServicePhotoImage | null> {
  const id = AdminIdSchema.safeParse(rawPhotoId);
  if (!id.success) return null;
  const release = await permit.acquire(options.signal);
  try {
    return await (options.db ?? prisma).$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('statement_timeout', ${String(SERVICE_PHOTO_READ_POLICY.statementTimeoutMs)}, true), set_config('transaction_read_only', 'on', true)`;
      return tx.servicePhoto.findUnique({ where: { id: id.data }, select: { contentType: true, data: true } });
    });
  } finally {
    release();
  }
}

// Fixed, server-derived image type; inline; never sniffed, framed into another origin or allowed to run anything.
export function servicePhotoResponse(photo: ServicePhotoImage): Response {
  if (!TYPES.has(photo.contentType)) throw new Error("Unexpected service photo content type");
  return new Response(Buffer.from(photo.data), {
    status: 200,
    headers: {
      "Content-Type": photo.contentType,
      "Content-Length": String(photo.data.byteLength),
      "Content-Disposition": "inline",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
    },
  });
}
