import "server-only";
import { createHash } from "node:crypto";
import { withStaffDb, type StaffTx } from "@/server/auth/db-admission";
import { inspectDepositImage, MAX_PROOF_BYTES } from "@/server/deposit-image";
import { AdminIdSchema, ServiceGalleryOrderSchema, ServicePhotoCaptionSchema, ServicePhotoUploadSchema } from "@/lib/admin-validation";
import { MAX_GALLERY_PHOTOS, servicePhotoSrc } from "@/lib/service-photos";
import type { AdminServiceMedia, AdminServicePhoto } from "@/types/admin-contracts";
import { authorize, parse, type AdminOptions, type StaffActor } from "./context";
import { AdminServiceError, fieldError } from "./errors";

// Service photos (20261130000000): one cover and up to six gallery photos per service, each with an optional caption.
// ADMIN only here (SETTINGS_*); every write is one admin_service_photo_* database function, which repeats the check.
// An upload passes the deposit-proof inspection: the type comes from the bytes, and the stored copy is rebuilt without
// camera metadata, so nothing but pixels is ever served to customers.
const MAX_PHOTO_BASE64 = Math.ceil(MAX_PROOF_BYTES / 3) * 4;
// The JSON body of an upload: the base64 image plus the kind and caption.
export const MAX_SERVICE_PHOTO_BODY_BYTES = MAX_PHOTO_BASE64 + 2048;

function mapDbError(error: unknown): never {
  const text = error instanceof Error ? error.message : "";
  if (text.includes("ZT001")) throw new AdminServiceError("NOT_FOUND", "That service or photo no longer exists. Reload and try again.");
  if (text.includes("ZT003")) throw new AdminServiceError("NOT_ALLOWED", `A service can have at most ${MAX_GALLERY_PHOTOS} gallery photos. Remove one first.`);
  if (text.includes("ZT004")) throw new AdminServiceError("FORBIDDEN");
  if (text.includes("ZT006")) throw new AdminServiceError("VALIDATION_ERROR");
  throw error;
}

function write<T>(options: AdminOptions, work: (tx: StaffTx) => Promise<T>): Promise<T> {
  return withStaffDb("STAFF_MUTATION", async (tx) => { try { return await work(tx); } catch (error) { mapDbError(error); } }, { access: "write", db: options.db, signal: options.signal });
}

// The photo must belong to the service in the URL; a guessed or foreign id is a plain 404.
async function ownPhoto(tx: StaffTx, serviceId: string, photoId: string) {
  if (!(await tx.servicePhoto.findFirst({ where: { id: photoId, serviceId }, select: { id: true } }))) throw new AdminServiceError("NOT_FOUND");
}

export async function getServiceMedia(actor: StaffActor, rawServiceId: unknown, options: AdminOptions = {}): Promise<AdminServiceMedia> {
  authorize(actor, "SETTINGS_READ");
  const serviceId = parse(AdminIdSchema, rawServiceId);
  const service = await withStaffDb("STAFF_READ", (tx) => tx.service.findUnique({
    where: { id: serviceId },
    select: { longDescription: true, durationLabel: true, photos: { select: { id: true, kind: true, position: true, caption: true, width: true, height: true }, orderBy: { position: "asc" } } },
  }), { access: "read", db: options.db, signal: options.signal });
  if (!service) throw new AdminServiceError("NOT_FOUND");
  const photos: AdminServicePhoto[] = service.photos.map((p) => ({ ...p, kind: p.kind as AdminServicePhoto["kind"], src: servicePhotoSrc(p.id) }));
  return { longDescription: service.longDescription, durationLabel: service.durationLabel, cover: photos.find((p) => p.kind === "COVER") ?? null, gallery: photos.filter((p) => p.kind === "GALLERY") };
}

export async function addServicePhoto(actor: StaffActor, rawServiceId: unknown, rawInput: unknown, options: AdminOptions = {}): Promise<{ id: string }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId);
  const image = rawInput && typeof rawInput === "object" ? (rawInput as { image?: unknown }).image : undefined;
  if (typeof image === "string" && image.length > MAX_PHOTO_BASE64) throw fieldError("image", "Use a photo of 5 MB or less.");
  const input = parse(ServicePhotoUploadSchema, rawInput);
  const inspected = inspectDepositImage(Buffer.from(input.image, "base64"));
  if (!inspected.ok) throw fieldError("image", inspected.reason === "SIZE" ? "Use a photo of 5 MB or less." : "Choose a JPEG, PNG or WebP photo.");
  const contentHash = createHash("sha256").update(inspected.data).digest("hex");
  return write(options, async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT admin_service_photo_add(${actor.staffId}, ${serviceId}, ${input.kind}, ${input.caption}, ${inspected.contentType},
        ${inspected.width}::integer, ${inspected.height}::integer, ${contentHash}, ${inspected.data}::bytea) AS id`;
    return { id: rows[0].id };
  });
}

export async function removeServicePhoto(actor: StaffActor, rawServiceId: unknown, rawPhotoId: unknown, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId), photoId = parse(AdminIdSchema, rawPhotoId);
  return write(options, async (tx) => {
    await ownPhoto(tx, serviceId, photoId);
    await tx.$executeRaw`SELECT admin_service_photo_remove(${actor.staffId}, ${photoId})`;
    return { ok: true as const };
  });
}

export async function setServicePhotoCaption(actor: StaffActor, rawServiceId: unknown, rawPhotoId: unknown, rawInput: unknown, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId), photoId = parse(AdminIdSchema, rawPhotoId);
  const input = parse(ServicePhotoCaptionSchema, rawInput);
  return write(options, async (tx) => {
    await ownPhoto(tx, serviceId, photoId);
    await tx.$executeRaw`SELECT admin_service_photo_caption(${actor.staffId}, ${photoId}, ${input.caption})`;
    return { ok: true as const };
  });
}

export async function orderServiceGallery(actor: StaffActor, rawServiceId: unknown, rawInput: unknown, options: AdminOptions = {}): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId);
  const input = parse(ServiceGalleryOrderSchema, rawInput);
  return write(options, async (tx) => {
    await tx.$executeRaw`SELECT admin_service_gallery_order(${actor.staffId}, ${serviceId}, ${input.photoIds}::text[])`;
    return { ok: true as const };
  });
}
