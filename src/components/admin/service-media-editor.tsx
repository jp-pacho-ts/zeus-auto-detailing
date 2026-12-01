import * as React from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from "lucide-react";
import type { AdminServiceMedia, AdminServicePhoto } from "@/types/admin-contracts";
import { MAX_GALLERY_PHOTOS, MAX_PHOTO_CAPTION } from "@/lib/service-photos";
import { adminRequest } from "./bookings/client";

// Edit Service: the cover photo (landing card and /book) and up to six gallery photos with captions (landing "View details").
// Every action saves at once; the parent's Save button covers the text fields only.
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp";

// Phone photos are often 10-20 MB: over the 5 MB limit, the browser re-encodes a smaller JPEG first (longest side 2560 px,
// then smaller steps until it fits). The server still checks and cleans every upload.
const SHRINK_STEPS = [[2560, 0.85], [2048, 0.8], [1600, 0.75]] as const;
async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("This photo could not be opened. Use a JPEG, PNG or WebP photo."); });
  try {
    for (const [edge, quality] of SHRINK_STEPS) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#000"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
    }
  } finally {
    bitmap.close();
  }
  throw new Error("This photo could not be made small enough. Try another photo.");
}

const readBase64 = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
  reader.onerror = () => reject(new Error("The photo could not be read. Try another file."));
  reader.readAsDataURL(file);
});

export function ServiceMediaEditor({ serviceId, serviceName, media, onReload }: {
  serviceId: string; serviceName: string; media: AdminServiceMedia; onReload: () => Promise<void>;
}) {
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const coverInput = React.useRef<HTMLInputElement>(null);
  const galleryInput = React.useRef<HTMLInputElement>(null);
  const base = `/api/admin/services/${serviceId}/photos`;

  const run = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await work();
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not save. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const upload = (kind: "COVER" | "GALLERY") => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await run(kind, async () => {
      const photo = file.size > MAX_PHOTO_BYTES ? await shrinkPhoto(file) : file;
      return adminRequest(base, { method: "POST", body: { kind, image: await readBase64(photo) } });
    });
  };
  const remove = (p: AdminServicePhoto) => run(p.id, () => adminRequest(`${base}/${p.id}`, { method: "DELETE" }));
  const caption = (p: AdminServicePhoto, value: string) => {
    if (value.trim() === (p.caption ?? "")) return;
    return run(p.id, () => adminRequest(`${base}/${p.id}`, { method: "PATCH", body: { caption: value } }));
  };
  const move = (index: number, by: -1 | 1) => {
    const ids = media.gallery.map((g) => g.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    return run("order", () => adminRequest(`${base}/order`, { method: "POST", body: { photoIds: ids } }));
  };

  const thumb = (p: AdminServicePhoto, label: string) => (
    <a href={p.src} target="_blank" rel="noopener noreferrer" className="block h-[72px] w-24 shrink-0 overflow-hidden rounded border border-border bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <Image src={p.src} alt={`${label}, opens full size`} width={p.width} height={p.height} sizes="96px" className="h-full w-full object-cover" />
    </a>
  );
  const captionField = (p: AdminServicePhoto, label: string) => (
    <label className="block min-w-0 flex-1 text-xs font-semibold text-muted-foreground">
      Caption (optional)
      <input
        type="text"
        defaultValue={p.caption ?? ""}
        key={p.id + (p.caption ?? "")}
        maxLength={MAX_PHOTO_CAPTION}
        placeholder="e.g. Toyota Fortuner, 35% shade"
        aria-label={`Caption for ${label}`}
        disabled={busy !== null}
        onBlur={(e) => caption(p, e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
        className="mt-1 w-full rounded border border-border bg-card px-3 py-2 text-xs font-normal text-foreground focus:border-primary focus:outline-none"
      />
    </label>
  );
  const iconButton = "inline-flex h-11 w-11 items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground disabled:opacity-40";
  const pickButton = "inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-3 text-xs font-semibold text-foreground hover:border-primary disabled:opacity-40";
  const spin = (key: string) => busy === key ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null;

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-primary">Photos</h4>
        <p className="mt-0.5 text-xs text-muted-foreground">
          JPEG, PNG or WebP. Photos over 5 MB are made smaller before upload. Photos save as soon as you add them. Camera and location details are removed.
        </p>
      </div>
      {error && <p role="alert" className="rounded border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-400">{error}</p>}

      <section aria-label="Cover photo" className="space-y-2">
        <p className="text-xs font-semibold text-foreground">Cover photo <span className="font-normal text-muted-foreground">(service card on the website and /book)</span></p>
        <div className="flex flex-wrap items-end gap-3">
          {media.cover ? thumb(media.cover, `Cover photo for ${serviceName}`) : (
            <div className="flex h-[72px] w-24 shrink-0 items-center justify-center rounded border border-dashed border-border text-center text-[10px] text-muted-foreground">No cover</div>
          )}
          {media.cover && captionField(media.cover, "the cover photo")}
          <div className="flex gap-2">
            <button type="button" className={pickButton} disabled={busy !== null} onClick={() => coverInput.current?.click()}>
              {spin("COVER") ?? <ImagePlus className="h-4 w-4" aria-hidden="true" />}{media.cover ? "Replace" : "Add cover"}
            </button>
            {media.cover && (
              <button type="button" className={iconButton} disabled={busy !== null} aria-label="Remove the cover photo" onClick={() => remove(media.cover!)}>
                {spin(media.cover.id) ?? <Trash2 className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>
          <input ref={coverInput} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={upload("COVER")} />
        </div>
      </section>

      <section aria-label="Gallery photos" className="space-y-2">
        <p className="text-xs font-semibold text-foreground">
          Gallery <span className="font-normal text-muted-foreground">({media.gallery.length} of {MAX_GALLERY_PHOTOS}, shown in &quot;View details&quot; on the website)</span>
        </p>
        <ol className="space-y-2">
          {media.gallery.map((p, i) => (
            <li key={p.id} className="flex flex-wrap items-end gap-3 rounded border border-border p-2">
              {thumb(p, `Gallery photo ${i + 1} for ${serviceName}`)}
              {captionField(p, `gallery photo ${i + 1}`)}
              <div className="flex gap-1">
                <button type="button" className={iconButton} disabled={busy !== null || i === 0} aria-label={`Move gallery photo ${i + 1} up`} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" className={iconButton} disabled={busy !== null || i === media.gallery.length - 1} aria-label={`Move gallery photo ${i + 1} down`} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" className={iconButton} disabled={busy !== null} aria-label={`Remove gallery photo ${i + 1}`} onClick={() => remove(p)}>
                  {spin(p.id) ?? <Trash2 className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className={pickButton} disabled={busy !== null || media.gallery.length >= MAX_GALLERY_PHOTOS} onClick={() => galleryInput.current?.click()}>
          {spin("GALLERY") ?? <ImagePlus className="h-4 w-4" aria-hidden="true" />}Add gallery photo
        </button>
        {busy === "order" && <span className="sr-only" role="status">Saving the new order</span>}
        <input ref={galleryInput} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={upload("GALLERY")} />
      </section>
    </div>
  );
}
