"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Loader2, Scissors, Trash2, Upload } from "lucide-react";
import {
  MAX_ALT, MAX_CAPTION, MAX_GALLERY_ITEMS, MAX_IMAGE_INPUT_BYTES, MAX_VIDEO_BYTES, SITE_SPOTS, siteGallery, siteSpot, spotSrc,
  type SiteGallery, type SiteSpot,
} from "@/lib/site-media";
import { MAX_REVIEWER_NAME, MAX_REVIEW_QUOTE, MAX_REVIEW_SERVICE, type SiteReview, type SiteReviewChange } from "@/lib/site-reviews";
import { MAX_WEBSITE_TEXT, type WebsiteCopy } from "@/lib/website-copy";
import { WEBSITE_COPY_FIELDS } from "@/lib/website-copy-fields";
import type { AdminSiteMedia, AdminSiteMediaCurrent, AdminSiteMediaItem } from "@/types/admin-contracts";
import type { UserRole } from "@/types/contracts";
import { adminRequest } from "../bookings/client";
import { LoadState } from "../bookings/use-admin-resource";
import { useKeptResource } from "../team/use-kept-resource";
import { readBase64, shrinkPhoto } from "../image-tools";
import { CropDialog, type Crop } from "./crop-dialog";
import { captureFrame } from "./video-frame";
import { WEBSITE_TABS, cardLabel, type WebsiteTab } from "./website-layout";

// Website CMS (CEO 2026-12-05): the logo, photos, hero videos and galleries of the public pages. Every action saves at once and
// goes live within a minute. Every photo can be replaced or cropped; Delete removes an upload and puts back the file the site
// shipped with. Photos are shrunk and cropped in the browser; the
// server checks and cleans every upload. One tab per public page, its pictures grouped by section in page order (website-layout).
const PHOTO_TYPES = "image/jpeg,image/png,image/webp";
const API = "/api/admin/site-media";
type ImageFormat = Exclude<SiteSpot["format"], "mp4">;
type Guide = { aspect: number; position?: string };
type CropJob = { title: string; source: Blob; aspect: number | null; format: ImageFormat; guide?: Guide; initial?: Crop | null; save: (r: { image: Blob; crop: Crop }) => Promise<void> };
// A spot whose phone box has another shape: the crop dialog marks the part phones show.
const guideOf = (spot: SiteSpot): Guide | undefined => (spot.phoneAspect ? { aspect: spot.phoneAspect, position: spot.position } : undefined);

const button = "inline-flex min-h-[44px] items-center gap-1.5 rounded border border-border px-3 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40";
const iconButton = "inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40";
const ratio = (a: number) => (Math.abs(a - 1) < 0.01 ? "square" : Math.abs(a - 4 / 3) < 0.01 ? "4:3" : Math.abs(a - 16 / 9) < 0.01 ? "16:9" : `${a.toFixed(2)}:1`);
const shape = (spot: Pick<SiteSpot, "aspect" | "phoneAspect">) =>
  spot.aspect === null ? "free shape" : spot.phoneAspect ? `${ratio(spot.aspect)} on computers, ${ratio(spot.phoneAspect)} on phones` : ratio(spot.aspect);
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// The poster spots a video's chosen frame fills: its own, and the phone poster too while the phone video is the shipped one.
function postersFor(videoKey: string, data: AdminSiteMedia): SiteSpot[] {
  const own = SITE_SPOTS.filter((s) => s.posterOf === videoKey);
  if (videoKey.endsWith("-phone") || data.spots.find((s) => s.key === `${videoKey}-phone`)?.current) return own;
  return [...own, ...SITE_SPOTS.filter((s) => s.posterOf === `${videoKey}-phone`)];
}

async function photoOriginal(file: File, format: ImageFormat): Promise<Blob> {
  if (!PHOTO_TYPES.split(",").includes(file.type)) throw new Error("Choose a JPEG, PNG or WebP photo.");
  if (file.size > MAX_IMAGE_INPUT_BYTES) throw new Error("Use a photo of 20 MB or less.");
  // The stored original, at most 2560 px: the crop is made on it, so editing the crop later lines up exactly.
  return shrinkPhoto(file, format === "png" ? "image/png" : "image/jpeg");
}

async function putVideoPart(id: string, n: number, data: Blob): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}/videos/${id}/parts/${n}`, {
      method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/octet-stream" }, body: data,
    }).catch(() => null);
    if (res?.ok) return;
    const failure = res ? ((await res.json().catch(() => null)) as { error?: { message?: string } } | null) : null;
    // Three retries for a dropped connection or a busy server; a refused part is not retried.
    if (attempt >= 3 || (res && res.status < 500 && res.status !== 429)) {
      throw new Error(failure?.error?.message ?? "Part of the video did not upload. Check the connection and try again.");
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
  }
}

export function WebsiteTab({ role }: { role: UserRole }) {
  // Kept while a reload runs, so a row keeps its state (the poster panel after an upload, an open crop) through the save.
  const resource = useKeptResource<AdminSiteMedia>(role === "ADMIN" ? API : null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [job, setJob] = React.useState<(CropJob & { done: () => void }) | null>(null);
  const [showText, setShowText] = React.useState(false);
  const dirtyText = React.useRef(false);
  const leaveText = (next: () => void) => {
    if (dirtyText.current && !window.confirm("Discard your unsaved text changes?")) return;
    dirtyText.current = false;
    next();
  };
  const [tabId, setTabId] = React.useState(WEBSITE_TABS[0].id);
  const data = resource.data;

  const askCrop = (j: CropJob) => new Promise<void>((done) => setJob({ ...j, done }));
  // true when the work finished; its error is shown at the top otherwise.
  const run = async (key: string, work: () => Promise<unknown>): Promise<boolean> => {
    if (busy) return false;
    setBusy(key);
    setError(null);
    try {
      await work();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not save. Try again.");
      return false;
    } finally {
      setBusy(null);
      await resource.reload();
    }
  };

  // A new photo for a spot or a gallery: shrink, crop to the shape, save the crop and the original.
  const photoJob = async (slot: string, title: string, aspect: number | null, format: ImageFormat, file: File, guide?: Guide) => {
    const original = await photoOriginal(file, format);
    await askCrop({
      title, source: original, aspect, format, guide,
      save: async ({ image, crop }) => {
        await adminRequest(`${API}/images`, { method: "POST", body: { slot, image: await readBase64(image), original: await readBase64(original), crop } });
      },
    });
  };
  const addPhoto = (slot: string, title: string, aspect: number | null, format: ImageFormat, file: File, guide?: Guide) => run(slot, () => photoJob(slot, title, aspect, format, file, guide));
  const loadOriginal = async (id: string) => {
    const res = await fetch(`${API}/${id}/original`, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) throw new Error("The original photo could not be loaded. Replace the photo instead.");
    return res.blob();
  };
  // A crop of the current photo. A shipped photo is cropped from the file the site ships with (saved as your upload); an upload
  // from its stored original, opened where the last crop was.
  const editCrop = (spot: SiteSpot, current: AdminSiteMediaCurrent | null) => run(spot.key, async () => {
    const format = spot.format as ImageFormat;
    if (!current) {
      if (!spot.fallback) return;
      const res = await fetch(spot.fallback, { cache: "no-store" });
      if (!res.ok) throw new Error("The photo could not be loaded. Replace the photo instead.");
      const blob = await res.blob();
      return photoJob(spot.key, `Crop: ${spot.label}`, spot.aspect, format, new File([blob], spot.fallback.split("/").pop()!, { type: blob.type }), guideOf(spot));
    }
    const source = await loadOriginal(current.id);
    await askCrop({
      title: `Crop: ${spot.label}`, source, aspect: spot.aspect, format: spot.format as ImageFormat, guide: guideOf(spot), initial: current.crop,
      save: async ({ image, crop }) => {
        await adminRequest(`${API}/images`, { method: "POST", body: { slot: spot.key, image: await readBase64(image), copyOriginalFrom: current.id, crop } });
      },
    });
  });
  const reset = (spot: SiteSpot, current: AdminSiteMediaCurrent) => {
    const posters = spot.kind === "VIDEO" && data ? postersFor(spot.key, data) : [];
    const extra = posters.length ? " and its poster" + (posters.length > 1 ? "s" : "") : "";
    const afterDelete = spot.fallback ? `The page goes back to the original ${spot.kind === "VIDEO" ? "video" : "photo"}.` : "The row will have no photo.";
    if (!window.confirm(`Delete your upload for "${spot.label}"${extra}? ${afterDelete}`)) return Promise.resolve(false);
    return run(spot.key, async () => {
      await adminRequest(`${API}/${current.id}`, { method: "DELETE" });
      for (const p of posters) {
        const id = data?.spots.find((s) => s.key === p.key)?.current?.id;
        if (id) await adminRequest(`${API}/${id}`, { method: "DELETE" });
      }
    });
  };
  const uploadVideo = (spot: SiteSpot, file: File, progress: (share: number) => void) => run(spot.key, async () => {
    if (file.type !== "video/mp4" && !/\.mp4$/i.test(file.name)) throw new Error("Choose an MP4 video.");
    if (file.size > MAX_VIDEO_BYTES) throw new Error("Use a video of 50 MB or less.");
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    const contentHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    const started = await adminRequest<{ id: string; partBytes: number }>(`${API}/videos`, { method: "POST", body: { slot: spot.key, byteSize: file.size, contentHash } });
    const count = Math.ceil(file.size / started.partBytes);
    for (let n = 0; n < count; n++) {
      await putVideoPart(started.id, n, file.slice(n * started.partBytes, (n + 1) * started.partBytes));
      progress((n + 1) / count);
    }
    await adminRequest(`${API}/videos/${started.id}/finish`, { method: "POST", body: {} });
  });
  // The poster: a frame of the stored video, cropped once for each poster spot this video fills; the frame is kept as the
  // poster's original, so its crop can be edited later.
  const savePoster = (spot: SiteSpot, src: string, at: number) => run(`${spot.key}:poster`, async () => {
    const frame = await shrinkPhoto(await captureFrame(src, at));
    for (const poster of data ? postersFor(spot.key, data) : []) {
      await askCrop({
        title: `Poster: ${poster.page}, ${poster.label}`, source: frame, aspect: poster.aspect, format: "webp", guide: guideOf(poster),
        save: async ({ image, crop }) => {
          await adminRequest(`${API}/images`, { method: "POST", body: { slot: poster.key, image: await readBase64(image), original: await readBase64(frame), crop } });
        },
      });
    }
  });
  const gallery = {
    add: (g: SiteGallery, file: File) => addPhoto(g.key, `Add to ${g.page} gallery`, g.aspect, "webp", file),
    text: (item: AdminSiteMediaItem, alt: string, caption: string) => {
      if (alt.trim() === (item.alt ?? "") && caption.trim() === (item.caption ?? "")) return Promise.resolve(false);
      return run(item.id, () => adminRequest(`${API}/${item.id}`, { method: "PATCH", body: { alt, caption } }));
    },
    move: (g: SiteGallery, items: AdminSiteMediaItem[], index: number, by: -1 | 1) => {
      const ids = items.map((i) => i.id);
      [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
      return run(g.key, () => adminRequest(`${API}/galleries/${g.key}/order`, { method: "POST", body: { ids } }));
    },
    // A new crop of a gallery photo takes its place: saved from the stored original with the same description and caption, moved
    // to the old one's position, then the old one is removed.
    crop: (g: SiteGallery, items: AdminSiteMediaItem[], item: AdminSiteMediaItem) => run(item.id, async () => {
      if (items.length >= MAX_GALLERY_ITEMS) throw new Error(`The gallery is full (${MAX_GALLERY_ITEMS}). Remove a photo, then crop again.`);
      const source = await loadOriginal(item.id);
      await askCrop({
        title: `Crop: ${g.page} gallery photo ${items.indexOf(item) + 1}`, source, aspect: g.aspect, format: "webp", initial: item.crop,
        save: async ({ image, crop }) => {
          const made = await adminRequest<{ id: string }>(`${API}/images`, { method: "POST", body: { slot: g.key, image: await readBase64(image), original: await readBase64(source), crop, ...(item.alt ? { alt: item.alt } : {}), ...(item.caption ? { caption: item.caption } : {}) } });
          await adminRequest(`${API}/galleries/${g.key}/order`, { method: "POST", body: { ids: [...items.map((i) => (i.id === item.id ? made.id : i.id)), item.id] } });
          await adminRequest(`${API}/${item.id}`, { method: "DELETE" });
        },
      });
    }),
    remove: (item: AdminSiteMediaItem) => {
      if (!window.confirm("Delete this photo from the gallery?")) return Promise.resolve(false);
      return run(item.id, () => adminRequest(`${API}/${item.id}`, { method: "DELETE" }));
    },
  };

  if (role !== "ADMIN") {
    return <p className="rounded border border-border bg-card p-4 text-sm text-muted-foreground">Only an admin can edit the website.</p>;
  }
  if (!data) return <LoadState loading={resource.loading} error={resource.error} retry={resource.reload} />;

  const current = (key: string) => data.spots.find((s) => s.key === key)?.current ?? null;
  const items = (key: string) => data.galleries.find((g) => g.key === key)?.items ?? [];
  const actions = { busy, addPhoto, editCrop, reset, uploadVideo, savePoster, gallery };
  const tab = WEBSITE_TABS.find((t) => t.id === tabId) ?? WEBSITE_TABS[0];
  // Spots with an upload and galleries with photos: what the admin has changed on a tab.
  const changed = (t: WebsiteTab) => t.sections.flatMap((sec) => sec.keys).filter((k) => current(k) || items(k).length).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Website content</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Manage text, customer reviews, photos and videos. Photos up to 20 MB and MP4 (H.264) videos up to 50 MB.
          </p>
        </div>
        <p className="text-sm text-muted-foreground">Storage used: <strong className="text-foreground">{megabytes(data.storageBytes)}</strong></p>
      </div>
      {error && <p role="alert" className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-400">{error}</p>}
      <div role="tablist" aria-label="Website pages" className="flex flex-wrap gap-2">
        {WEBSITE_TABS.map((t) => {
          const n = changed(t);
          return (
            <button key={t.id} id={`site-tab-${t.id}`} type="button" role="tab" aria-selected={t.id === tab.id} aria-controls="site-panel" onClick={() => { if (t.id !== tabId) leaveText(() => { setTabId(t.id); setShowText(false); }); }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded border px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${t.id === tab.id ? "border-primary/60 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {t.label}
              {n > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-primary-foreground"><span className="sr-only">, changed: </span>{n}</span>}
            </button>
          );
        })}
      </div>
      <div id="site-panel" role="tabpanel" aria-labelledby={`site-tab-${tab.id}`} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-foreground">{tab.label}</h3>
          <a href={tab.href} target="_blank" rel="noopener noreferrer" className={button}><ExternalLink className="h-4 w-4" aria-hidden="true" />View page</a>
        </div>
        <div role="group" aria-label="Content type" className="flex flex-wrap gap-2">
          <button type="button" className={`${button} aria-pressed:border-primary aria-pressed:bg-primary/10`} aria-pressed={!showText} onClick={() => { if (showText) leaveText(() => setShowText(false)); }}>
            {tab.id === "reviews" ? "Reviews and photos" : "Photos and videos"}
          </button>
          <button type="button" className={`${button} aria-pressed:border-primary aria-pressed:bg-primary/10`} aria-pressed={showText} onClick={() => setShowText(true)}>Edit text</button>
        </div>
        {showText ? <WebsiteTextEditor key={tab.id} page={tab} copy={data.copy ?? {}} busy={busy !== null} dirtyRef={dirtyText}
          onSave={(changes) => run("copy", () => adminRequest(API, { method: "PATCH", body: changes }))} /> : <>
        {tab.id === "reviews" && <ReviewManager reviews={data.reviews ?? []} busy={busy !== null} onSave={(change) =>
          run("reviews", () => adminRequest(API, { method: "PUT", body: change }))} />}
        {tab.sections.map((sec, n) => {
          const photos = tab.id === "reviews";
          const content = (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sec.keys.map((key, i) => {
                const g = siteGallery(key);
                if (g) return <li key={key} className="col-span-full"><GalleryBlock gallery={g} items={items(key)} afterPhotos={i > 0} actions={actions} /></li>;
                const spot = siteSpot(key)!;
                return (
                  <li key={key}>
                    {spot.kind === "VIDEO"
                      ? <VideoRow spot={spot} current={current(key)} posters={postersFor(key, data)} actions={actions} />
                      : <SpotRow spot={spot} current={current(key)} actions={actions} />}
                  </li>
                );
              })}
            </ul>
          );
          return photos ? (
            <details key={sec.title} className="space-y-3 rounded-lg border border-border bg-card p-4">
              <summary className="cursor-pointer text-sm font-semibold">{sec.title}</summary>
              {content}
            </details>
          ) : (
            <section key={sec.title} aria-labelledby={`site-${tab.id}-${n}`} className="space-y-3 rounded-lg border border-border bg-card p-4">
              <h4 id={`site-${tab.id}-${n}`} className="text-xs font-bold uppercase tracking-wider text-primary">{sec.title}</h4>
              {content}
            </section>
          );
        })}
        </>}
      </div>
      {job && (
        <CropDialog key={job.title} title={job.title} source={job.source} aspect={job.aspect} format={job.format} guide={job.guide} initial={job.initial}
          onCancel={() => { job.done(); setJob(null); }}
          onSave={async (result) => { await job.save(result); job.done(); setJob(null); }} />
      )}
    </div>
  );
}

type Done = Promise<boolean>;
type Actions = {
  busy: string | null;
  addPhoto: (slot: string, title: string, aspect: number | null, format: ImageFormat, file: File, guide?: Guide) => Done;
  editCrop: (spot: SiteSpot, current: AdminSiteMediaCurrent | null) => Done;
  reset: (spot: SiteSpot, current: AdminSiteMediaCurrent) => Done;
  uploadVideo: (spot: SiteSpot, file: File, progress: (share: number) => void) => Done;
  savePoster: (spot: SiteSpot, src: string, at: number) => Done;
  gallery: {
    add: (g: SiteGallery, file: File) => Done;
    text: (item: AdminSiteMediaItem, alt: string, caption: string) => Done;
    move: (g: SiteGallery, items: AdminSiteMediaItem[], index: number, by: -1 | 1) => Done;
    crop: (g: SiteGallery, items: AdminSiteMediaItem[], item: AdminSiteMediaItem) => Done;
    remove: (item: AdminSiteMediaItem) => Done;
  };
};

function FilePicker({ accept, label, icon, disabled, onFile }: { accept: string; label: string; icon: React.ReactNode; disabled: boolean; onFile: (file: File) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={button} disabled={disabled} onClick={() => input.current?.click()}>{icon}{label}</button>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file); }} />
    </>
  );
}

function Thumb({ src, alt, png }: { src: string; alt: string; png?: boolean }) {
  return (
    <div className={`h-[72px] w-28 shrink-0 overflow-hidden rounded border border-border ${png ? "bg-[repeating-conic-gradient(#8884_0_25%,transparent_0_50%)] bg-[length:12px_12px]" : "bg-black"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the admin sees the stored file itself, not an optimizer copy */}
      <img src={src} alt={alt} className={`h-full w-full ${png ? "object-contain" : "object-cover"}`} loading="lazy" />
    </div>
  );
}

// The picture at its shape on the website (desktop), at most 12rem tall; logos (free shape) in a wide box.
function Preview({ aspect, png, children }: { aspect: number; png?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ aspectRatio: String(aspect), width: `min(100%, ${(12 * aspect).toFixed(2)}rem)` }}
      className={`overflow-hidden rounded border border-border ${png ? "bg-[repeating-conic-gradient(#8884_0_25%,transparent_0_50%)] bg-[length:12px_12px]" : "bg-black"}`}>
      {children}
    </div>
  );
}

function Status({ changed }: { changed: boolean }) {
  return changed
    ? <span className="shrink-0 rounded-full border border-primary/60 bg-primary/10 px-2 text-[11px] font-semibold leading-5 text-primary">Changed</span>
    : <span className="shrink-0 rounded-full border border-border px-2 text-[11px] font-semibold leading-5 text-muted-foreground">Original</span>;
}

const card = "flex h-full flex-col gap-3 rounded border border-border p-3";

function SpotRow({ spot, current, actions }: { spot: SiteSpot; current: AdminSiteMediaCurrent | null; actions: Actions }) {
  const png = spot.format === "png";
  const src = current?.src ?? spot.fallback;
  const spin = actions.busy === spot.key;
  return (
    <div className={card}>
      {src && <Preview aspect={spot.aspect ?? 3} png={png}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the admin sees the stored file itself, not an optimizer copy */}
        <img src={src} alt={`${spot.label}, current`} className={`h-full w-full ${png ? "object-contain" : "object-cover"}`} style={{ objectPosition: spot.position }} loading="lazy" />
      </Preview>}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">{cardLabel(spot)}</p>
          {src ? <Status changed={!!current} /> : <span className="text-xs text-muted-foreground">No photo</span>}
        </div>
        <p className="text-xs text-muted-foreground">{shape(spot)}{png ? ", PNG with transparency" : ""}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <FilePicker accept={PHOTO_TYPES} label={src ? "Replace" : "Add photo"} disabled={actions.busy !== null}
          icon={spin ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
          onFile={(file) => void actions.addPhoto(spot.key, `${src ? "Replace" : "Add photo"}: ${spot.label}`, spot.aspect, png ? "png" : "webp", file, guideOf(spot))} />
        {(current ? current.hasOriginal : !!spot.fallback) && (
          <button type="button" className={button} disabled={actions.busy !== null} onClick={() => void actions.editCrop(spot, current)}>
            <Scissors className="h-4 w-4" aria-hidden="true" />Crop
          </button>
        )}
        {current && (
          <button type="button" className={button} disabled={actions.busy !== null} onClick={() => void actions.reset(spot, current)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />Delete
          </button>
        )}
      </div>
    </div>
  );
}

function WebsiteTextEditor({ page, copy, busy, dirtyRef, onSave }: {
  page: WebsiteTab;
  copy: WebsiteCopy;
  dirtyRef: React.RefObject<boolean>;
  busy: boolean;
  onSave: (changes: WebsiteCopy) => Promise<boolean>;
}) {
  const fields = WEBSITE_COPY_FIELDS.filter(([key]) => key.startsWith(`${page.id}.`));
  const sections = [...new Set<string>(fields.map(([, section]) => section))];
  const preferred = page.id === "shared" ? ["Hamburger menu", "Footer"] : page.sections.map(({ title }) => title);
  const ordered = [...preferred.filter((title) => sections.includes(title)), ...sections.filter((title) => !preferred.includes(title))];
  const [section, setSection] = React.useState<string>(ordered[0]);
  const [draft, setDraft] = React.useState<WebsiteCopy>({});
  const [status, setStatus] = React.useState("");
  const rows = fields.filter(([, group]) => group === section);
  const dirty = Object.keys(draft).length > 0;
  React.useEffect(() => { dirtyRef.current = dirty; }, [dirty, dirtyRef]);
  const confirmDiscard = () => !dirty || window.confirm("Discard your unsaved text changes?");
  const update = (key: string, value: string, original: string) => {
    setStatus("");
    setDraft((saved) => {
      const next = { ...saved };
      if (value === original) delete next[key];
      else next[key] = value;
      return next;
    });
  };
  return (
    <form aria-label="Website text" className="space-y-4 rounded-lg border border-border bg-card p-4" onSubmit={async (event) => {
      event.preventDefault();
      const changes = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.replace(/\s+/g, " ").trim()]));
      if (await onSave(changes)) { setDraft({}); setStatus("Text published."); }
    }}>
      <label className="block text-sm font-semibold">Page section
        <select className="mt-1 block min-h-11 w-full rounded border border-border bg-background px-3 sm:w-auto" value={section}
          disabled={busy} onChange={(event) => {
            if (!confirmDiscard()) return;
            setSection(event.target.value); setDraft({}); setStatus("");
          }}>
          {ordered.map((group) => <option key={group}>{group}</option>)}
        </select>
      </label>
      <div className="space-y-4">
        {rows.map(([key, , label, fallback]) => {
          const current = copy[key] ?? fallback;
          const value = draft[key] ?? current;
          return (
            <div key={key} className="space-y-1">
              <label className="block text-sm font-semibold" htmlFor={key}>{label} <span className="font-normal text-muted-foreground">? {fallback.length > 64 ? `${fallback.slice(0, 61)}?` : fallback}</span></label>
              <textarea id={key} value={value} rows={fallback.length > 100 ? 3 : 1} maxLength={MAX_WEBSITE_TEXT} required disabled={busy}
                className="block min-h-11 w-full resize-y rounded border border-border bg-background px-3 py-2 text-sm"
                onChange={(event) => update(key, event.target.value, current)} />
              {value !== fallback && <button type="button" className="min-h-11 text-sm underline" disabled={busy} onClick={() => update(key, fallback, current)}>Restore original</button>}
            </div>
          );
        })}
      </div>
      {dirty && (
        <div className="rounded border border-border p-3">
          <p className="text-sm font-semibold">Preview of changes</p>
          <ul className="space-y-1 break-words text-sm">{Object.entries(draft).map(([key, value]) => <li key={key}>{value}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={button} disabled={!dirty || busy}>Save text</button>
        <button type="button" className={button} disabled={!dirty || busy} onClick={() => { setDraft({}); setStatus(""); }}>Cancel</button>
        <span role="status" className="text-sm text-muted-foreground">{status}</span>
      </div>
    </form>
  );
}

function ReviewManager({ reviews, busy, onSave }: { reviews: readonly SiteReview[]; busy: boolean; onSave: (change: SiteReviewChange) => Promise<boolean> }) {
  const [editor, setEditor] = React.useState<"add" | SiteReview | null>(null);
  const [status, setStatus] = React.useState("");
  const addButton = React.useRef<HTMLButtonElement>(null);
  const selected = editor === "add" ? null : editor;
  const close = () => { setEditor(null); addButton.current?.focus(); };
  const field = "block w-full rounded border border-border bg-background px-3 py-2 text-sm";
  return (
    <section aria-label="Customer reviews" className="space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-base font-semibold">Customer reviews</h4>
        <button ref={addButton} type="button" className={button} disabled={busy} onClick={() => { setStatus(""); setEditor("add"); }}>Add review</button>
      </div>
      {editor && (
        <form key={selected?.id ?? "add"} className="space-y-3 rounded border border-border p-4" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const copy = { reviewer: String(data.get("reviewer")), quote: String(data.get("quote")), service: String(data.get("service")) || null };
          const change: SiteReviewChange = selected ? { action: "edit", id: selected.id, ...copy } : { action: "add", ...copy };
          if (await onSave(change)) { setStatus(selected ? "Review updated." : "Review published."); close(); }
        }}>
          <h5 className="font-semibold">{selected ? "Edit review" : "Add a review"}</h5>
          <label className="block space-y-1 text-sm">Reviewer?s display name
            <input autoFocus className={field} name="reviewer" defaultValue={selected?.reviewer ?? ""} required maxLength={MAX_REVIEWER_NAME} disabled={busy} />
          </label>
          <label className="block space-y-1 text-sm">Comment
            <input className={field} name="quote" defaultValue={selected?.quote ?? ""} required maxLength={MAX_REVIEW_QUOTE} disabled={busy} />
          </label>
          <label className="block space-y-1 text-sm">Service <span className="text-muted-foreground">(optional)</span>
            <input className={field} name="service" defaultValue={selected?.service ?? ""} maxLength={MAX_REVIEW_SERVICE} disabled={busy} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={button} disabled={busy}>{selected ? "Save changes" : "Publish review"}</button>
            <button type="button" className={button} disabled={busy} onClick={close}>Cancel</button>
          </div>
        </form>
      )}
      {reviews.length === 0 ? <p className="text-sm text-muted-foreground">No published reviews yet.</p> : (
        <ul className="divide-y divide-border">
          {reviews.map((review) => (
            <li key={review.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 break-words">
                <p className="font-semibold">{review.reviewer ?? "Reviewer name missing"}</p>
                <p className="text-sm">{review.quote}</p>
                {review.service && <p className="text-xs text-muted-foreground">{review.service}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} disabled={busy} aria-label={`Edit review by ${review.reviewer ?? "unnamed reviewer"}`} onClick={() => { setStatus(""); setEditor(review); }}>Edit</button>
                <button type="button" className={button} disabled={busy} aria-label={`Delete review by ${review.reviewer ?? "unnamed reviewer"}`} onClick={async () => {
                  if (!window.confirm("Delete this review from the website?")) return;
                  setStatus("");
                  if (await onSave({ action: "delete", id: review.id })) {
                    if (selected?.id === review.id) close();
                    setStatus("Review deleted.");
                    addButton.current?.focus();
                  }
                }}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
    </section>
  );
}

function VideoRow({ spot, current, posters, actions }: { spot: SiteSpot; current: AdminSiteMediaCurrent | null; posters: SiteSpot[]; actions: Actions }) {
  const [share, setShare] = React.useState<number | null>(null);
  const [posterOpen, setPosterOpen] = React.useState(false);
  const [at, setAt] = React.useState(1);
  const [duration, setDuration] = React.useState(0);
  const preview = React.useRef<HTMLVideoElement>(null);
  const src = current?.src ?? spotSrc(spot.key);

  const upload = async (file: File) => {
    setShare(0);
    const done = await actions.uploadVideo(spot, file, setShare);
    setShare(null);
    if (done) setPosterOpen(true); // the new video's poster next
  };
  const save = async () => { if (await actions.savePoster(spot, src, at)) setPosterOpen(false); };
  const posterNames = posters.map((p) => p.label.toLowerCase()).join(" and ");
  return (
    <div className={card}>
      <Preview aspect={spot.key.endsWith("-phone") ? 9 / 16 : 16 / 9}>
        <video key={src} src={src} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`${spot.label}, current`} />
      </Preview>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">{cardLabel(spot)}</p>
          <Status changed={!!current} />
        </div>
        <p className="text-xs text-muted-foreground">MP4 (H.264), up to 50 MB</p>
      </div>
      <div className="flex flex-wrap gap-2">
          <FilePicker accept="video/mp4" label="Replace" disabled={actions.busy !== null}
            icon={share !== null ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            onFile={(file) => void upload(file)} />
          {posters.length > 0 && (
            <button type="button" className={button} disabled={actions.busy !== null} aria-expanded={posterOpen} onClick={() => setPosterOpen((o) => !o)}>
              <ImagePlus className="h-4 w-4" aria-hidden="true" />Poster
            </button>
          )}
          {current && (
            <button type="button" className={button} disabled={actions.busy !== null} onClick={() => void actions.reset(spot, current)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />Delete
            </button>
          )}
      </div>
      {share !== null && (
        <div role="status" className="text-xs text-muted-foreground">
          Uploading {Math.round(share * 100)}%
          <progress value={share} max={1} className="mt-1 block h-2 w-full" aria-label="Video upload progress" />
        </div>
      )}
      {posterOpen && (
        <div className="space-y-3 rounded border border-border p-3">
          <video ref={preview} key={src} src={src} muted playsInline preload="auto" className="max-h-56 w-full rounded bg-black object-contain"
            onLoadedMetadata={(e) => { const d = e.currentTarget.duration || 0; setDuration(d); const t = Math.min(1, d); setAt(t); e.currentTarget.currentTime = t; }} />
          <label className="block text-xs font-semibold text-muted-foreground">
            Poster frame ({at.toFixed(1)} s): shown as the {posterNames} until the video plays
            <input type="range" min={0} max={Math.max(0, duration - 0.05)} step={0.1} value={at} disabled={!duration || actions.busy !== null}
              onChange={(e) => { const t = Number(e.target.value); setAt(t); if (preview.current) preview.current.currentTime = t; }}
              className="mt-1 h-[44px] w-full accent-primary" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={button} disabled={actions.busy !== null} onClick={() => setPosterOpen(false)}>Cancel</button>
            <button type="button" className={`${button} border-primary bg-primary text-primary-foreground`} disabled={actions.busy !== null || !duration} onClick={() => void save()}>
              {actions.busy === `${spot.key}:poster` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Scissors className="h-4 w-4" aria-hidden="true" />}Use this frame
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GalleryBlock({ gallery, items, afterPhotos, actions }: { gallery: SiteGallery; items: AdminSiteMediaItem[]; afterPhotos: boolean; actions: Actions }) {
  const full = items.length >= MAX_GALLERY_ITEMS;
  return (
    <div className="space-y-2 rounded border border-dashed border-border p-3">
      <p className="text-sm font-semibold text-foreground">
        Photos you add <span className="text-xs font-normal text-muted-foreground">({items.length} of {MAX_GALLERY_ITEMS}, square)</span>
      </p>
      <p className="text-xs text-muted-foreground">
        {afterPhotos ? "They show after the photos above." : items.length ? "They show in this order." : "No gallery is shown on the page until you add a photo."}
      </p>
      <ol className="space-y-2">
        {items.map((item, i) => (
          <li key={item.id} className="flex flex-wrap items-end gap-3 rounded border border-border p-2">
            <Thumb src={item.src} alt={`Gallery photo ${i + 1}`} />
            <GalleryText item={item} index={i} disabled={actions.busy !== null} onSave={actions.gallery.text} />
            <div className="flex gap-1">
              {item.hasOriginal && (
                <button type="button" className={iconButton} disabled={actions.busy !== null} aria-label={`Crop gallery photo ${i + 1}`} onClick={() => void actions.gallery.crop(gallery, items, item)}>
                  <Scissors className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button type="button" className={iconButton} disabled={actions.busy !== null || i === 0} aria-label={`Move gallery photo ${i + 1} up`} onClick={() => void actions.gallery.move(gallery, items, i, -1)}>
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" className={iconButton} disabled={actions.busy !== null || i === items.length - 1} aria-label={`Move gallery photo ${i + 1} down`} onClick={() => void actions.gallery.move(gallery, items, i, 1)}>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" className={iconButton} disabled={actions.busy !== null} aria-label={`Delete gallery photo ${i + 1}`} onClick={() => void actions.gallery.remove(item)}>
                {actions.busy === item.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </li>
        ))}
      </ol>
      <FilePicker accept={PHOTO_TYPES} label="Add photo" disabled={actions.busy !== null || full}
        icon={actions.busy === gallery.key ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
        onFile={(file) => void actions.gallery.add(gallery, file)} />
    </div>
  );
}

function GalleryText({ item, index, disabled, onSave }: { item: AdminSiteMediaItem; index: number; disabled: boolean; onSave: Actions["gallery"]["text"] }) {
  const alt = React.useRef<HTMLInputElement>(null), caption = React.useRef<HTMLInputElement>(null);
  const save = () => void onSave(item, alt.current?.value ?? "", caption.current?.value ?? "");
  const field = "mt-1 w-full rounded border border-border bg-card px-3 py-2 text-xs font-normal text-foreground focus:border-primary focus:outline-none";
  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } };
  return (
    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
      <label className="block text-xs font-semibold text-muted-foreground">
        Description (for screen readers)
        <input ref={alt} type="text" defaultValue={item.alt ?? ""} key={`a${item.id}${item.alt ?? ""}`} maxLength={MAX_ALT} disabled={disabled}
          aria-label={`Description of gallery photo ${index + 1}`} placeholder="e.g. Blue sedan after a full wash" onBlur={save} onKeyDown={keys} className={field} />
      </label>
      <label className="block text-xs font-semibold text-muted-foreground">
        Caption (optional)
        <input ref={caption} type="text" defaultValue={item.caption ?? ""} key={`c${item.id}${item.caption ?? ""}`} maxLength={MAX_CAPTION} disabled={disabled}
          aria-label={`Caption of gallery photo ${index + 1}`} placeholder="e.g. Toyota Fortuner, ceramic coat" onBlur={save} onKeyDown={keys} className={field} />
      </label>
    </div>
  );
}
