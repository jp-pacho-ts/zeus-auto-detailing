import * as React from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import type { SiteSpot } from "@/lib/site-media";
import type { AdminSiteMediaCrop } from "@/types/admin-contracts";
import { MAX_PHOTO_BYTES } from "../image-tools";
import { cropOutputType, cropSource, outputSize, phoneGuide } from "./crop-math";

export type Crop = AdminSiteMediaCrop;
type View = { zoom: number; cx: number; cy: number };
const MAX_ZOOM = 5;
const BOX = 800; // the preview canvas's longest side, in canvas pixels

// Crop one photo to its spot's shape. The preview shows exactly what will be saved: drag it (or use the arrow keys) to move the
// photo inside the frame, and the slider (or + and -) to zoom. Logos keep their transparency (checkerboard behind). The frame is
// the picture's desktop shape on the website; `guide` (its phone shape and CSS focal point) marks with a dotted box the part a
// phone shows (preview only, never saved).
export function CropDialog({ title, source, aspect, format, guide, initial, onCancel, onSave }: {
  title: string;
  source: Blob;
  aspect: number | null;
  format: Exclude<SiteSpot["format"], "mp4">;
  guide?: { aspect: number; position?: string };
  initial?: Crop | null;
  onCancel: () => void;
  onSave: (result: { image: Blob; crop: Crop }) => Promise<void>;
}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const drag = React.useRef<{ x: number; y: number; view: View } | null>(null);
  const [bitmap, setBitmap] = React.useState<ImageBitmap | null>(null);
  const [view, setView] = React.useState<View | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  React.useEffect(() => {
    let open: ImageBitmap | null = null, live = true;
    createImageBitmap(source).then((b) => {
      if (!live) return b.close();
      open = b;
      setBitmap(b);
      setView(initial ? { zoom: initial.zoom, cx: initial.x + initial.w / 2, cy: initial.y + initial.h / 2 } : { zoom: 1, cx: b.width / 2, cy: b.height / 2 });
    }, () => setError("This photo could not be opened. Use a JPEG, PNG or WebP photo."));
    return () => { live = false; open?.close(); };
  }, [source, initial]);

  const img = React.useMemo(() => (bitmap ? { w: bitmap.width, h: bitmap.height } : null), [bitmap]);
  const frame = img && view ? cropSource(img, aspect, view) : null;
  // Keeps the centre where the clamped frame actually is, so a drag past an edge does not have to be dragged back.
  const settle = React.useCallback((v: View): View => {
    if (!img) return v;
    const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom)), f = cropSource(img, aspect, { ...v, zoom });
    return { zoom, cx: f.sx + f.sw / 2, cy: f.sy + f.sh / 2 };
  }, [img, aspect]);

  const preview = frame ? (frame.sw >= frame.sh ? { w: BOX, h: Math.round((BOX * frame.sh) / frame.sw) } : { w: Math.round((BOX * frame.sw) / frame.sh), h: BOX }) : null;
  React.useEffect(() => {
    const node = canvas.current, ctx = node?.getContext("2d");
    if (!node || !ctx || !bitmap || !frame || !preview) return;
    ctx.clearRect(0, 0, node.width, node.height);
    ctx.drawImage(bitmap, frame.sx, frame.sy, frame.sw, frame.sh, 0, 0, preview.w, preview.h);
    if (!guide) return;
    const g = phoneGuide(preview, guide.aspect, guide.position);
    ctx.save();
    ctx.fillStyle = "rgb(0 0 0 / 0.35)"; // what only computers show, dimmed
    ctx.beginPath();
    ctx.rect(0, 0, preview.w, preview.h);
    ctx.rect(g.x, g.y, g.w, g.h);
    ctx.fill("evenodd");
    ctx.setLineDash([10, 6]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff";
    ctx.strokeRect(g.x + 1.5, g.y + 1.5, g.w - 3, g.h - 3);
    ctx.restore();
  });

  const move = (dx: number, dy: number) => setView((v) => (v && frame ? settle({ ...v, cx: v.cx + dx * frame.sw, cy: v.cy + dy * frame.sh }) : v));
  const zoomBy = (by: number) => setView((v) => (v ? settle({ ...v, zoom: Math.round((v.zoom + by) * 100) / 100 }) : v));
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(-step, 0), ArrowRight: () => move(step, 0), ArrowUp: () => move(0, -step), ArrowDown: () => move(0, step),
      "+": () => zoomBy(0.1), "=": () => zoomBy(0.1), "-": () => zoomBy(-0.1),
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!view) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, view };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    if (!start || !frame) return;
    // Screen pixels to photo pixels: the frame's width in the photo over the canvas's width on screen.
    const scale = frame.sw / e.currentTarget.getBoundingClientRect().width;
    setView(settle({ ...start.view, cx: start.view.cx - (e.clientX - start.x) * scale, cy: start.view.cy - (e.clientY - start.y) * scale }));
  };

  async function save() {
    if (!bitmap || !frame || !view || busy) return;
    setBusy(true);
    setError(null);
    try {
      const size = outputSize(frame.sw, frame.sh, format);
      const out = document.createElement("canvas");
      out.width = size.w;
      out.height = size.h;
      const ctx = out.getContext("2d");
      if (!ctx) throw new Error("This browser cannot crop photos. Try another browser.");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, frame.sx, frame.sy, frame.sw, frame.sh, 0, 0, size.w, size.h); // transparent canvas: PNG keeps its alpha
      const image = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, cropOutputType(format), 0.85));
      if (!image || image.type !== cropOutputType(format)) throw new Error(`This browser cannot save ${format === "png" ? "PNG" : "WebP"} photos. Try Chrome, Edge or Firefox.`);
      if (image.size > MAX_PHOTO_BYTES) throw new Error("The cropped photo is over 5 MB. Zoom in or use a smaller photo.");
      await onSave({ image, crop: { x: frame.sx, y: frame.sy, w: frame.sw, h: frame.sh, zoom: view.zoom } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const button = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded border border-border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50";
  const icon = "inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40";
  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-busy={busy}
      onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/80">
      <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">Drag the photo or use the arrow keys to move it. Zoom with the slider or the + and − keys. The frame is the picture&apos;s shape on the website.{guide ? " Computers show all of it; phones show the part inside the dotted box." : ""}</p>
      <div className="mt-4 flex justify-center rounded border border-border bg-[repeating-conic-gradient(#8884_0_25%,transparent_0_50%)] bg-[length:16px_16px]">
        {preview ? (
          <canvas ref={canvas} width={preview.w} height={preview.h} tabIndex={0} role="img"
            aria-label={`Crop preview. Arrow keys move the photo, plus and minus zoom. Zoom ${view?.zoom.toFixed(1)}x.`}
            onKeyDown={onKey} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            className="block max-h-[55dvh] w-auto max-w-full cursor-move touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            style={{ aspectRatio: `${preview.w} / ${preview.h}` }} />
        ) : (
          <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">{error ? null : <Loader2 className="h-5 w-5 animate-spin" aria-label="Opening the photo" />}</div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" className={icon} disabled={!view || view.zoom <= 1} aria-label="Zoom out" onClick={() => zoomBy(-0.1)}><Minus className="h-4 w-4" aria-hidden="true" /></button>
        <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view?.zoom ?? 1} disabled={!view} aria-label="Zoom"
          onChange={(e) => setView((v) => (v ? settle({ ...v, zoom: Number(e.target.value) }) : v))}
          className="h-[44px] min-w-0 flex-1 accent-primary" />
        <button type="button" className={icon} disabled={!view || view.zoom >= MAX_ZOOM} aria-label="Zoom in" onClick={() => zoomBy(0.1)}><Plus className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-400">{error}</p>}
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" className={button} disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className={`${button} border-primary bg-primary text-primary-foreground`} disabled={busy || !frame} onClick={() => void save()}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{busy ? "Saving…" : "Save"}
        </button>
      </div>
    </dialog>
  );
}
