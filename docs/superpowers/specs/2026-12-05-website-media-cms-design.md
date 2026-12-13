# Website media CMS: design

Date: 2026-12-05. Requested by the CEO/LE. Status: draft for approval.

## Intent

The shop needs to change the logo, page photos and page videos on the public site without a code change and redeploy.
Service photos already have an uploader (0af923a, `service_photos`); this extends the same idea to every other picture
and video on the site, with a crop step so each upload fits its spot.

## Goals

- One admin page, **Website**, as a new item in the admin sidebar (`src/components/admin/admin-portal.tsx` tabs).
- **Fixed spots**: each image or video the pages show today becomes a named spot. Upload, crop, edit crop, reset to the original file.
- **Galleries**: Our work, About and Partners get add photo, crop, caption, reorder and delete.
- **Crop to fit**: the crop frame has the spot's exact shape; drag to move, slider to zoom; edit the crop later without re-uploading.
- **Limits**: photos up to 20 MB as picked; videos up to 50 MB.
- **Fast pages**: visitors download small optimized files; repeat views come from cache, not the database.

## Non-goals

- Service photos (already handled by the service editor).
- Text editing, page builder, new page layouts beyond the three galleries.
- Payment QR codes: stay in code. An admin account takeover could otherwise redirect customer deposits.
- Footer ZEUS wordmark (`zeus-wordmark-mask.png`): a hand-made cut of the logo; stays a file. A new logo does not update it.

## Anti-goals (failure even if it works)

- A page breaks or shows an empty box when no upload exists: every spot falls back to today's file.
- Pages get slower, or a 50 MB video loads on a phone before the page is usable.
- An upload leaks camera metadata (GPS location, device) to the public.
- Image traffic starves bookings of database connections.

## Constraints

- Storage: main Railway Postgres (LE 2026-12-05). No outside storage, no Railway volume, no second database.
- All storage access sits in one server module, so a later move to a bucket or second database touches that module only.
- Follow the service-photo security pattern: writes via ADMIN `SECURITY DEFINER` functions (search_path with `pg_temp` last,
  qualified types, closed to PUBLIC); runtime role `zeus_app` gets SELECT only; insert-only audit table.
- Schema/migration change: one writer at a time; needs DBA and Security review (this is not frontend-only).
- No new npm dependency (crop and image conversion use canvas, like `shrinkPhoto` in the service editor).
- Branch must start from current dev (which contains the service-photo work), not from the stale local dev at de69505.

## Approaches considered

1. **Named spots and galleries in the main database, reusing the service-photo pipeline (picked).** Least new machinery; one pattern for all site media.
2. Shared media library, then pick a picture per spot. More flexible, about twice the admin screens; nobody needs it yet.
3. Outside storage (Cloudinary, R2) or a Railway bucket. New account, secret, bill and package; LE ruled it out.
4. Separate Railway Postgres for media. Second client, double migrations and grants, no cross-database transaction with the audit log; not worth it at this size.

## Design

### Data

- `site_media`: one row per placed item. Spot key (for example `logo.dark`, `home.hero.poster`, `landing.full-detailing`)
  or gallery key plus position; kind (image or video); alt text; caption (galleries); crop box (x, y, w, h, zoom, as JSON);
  content hash; created by and at.
- `site_media_chunks`: the bytes, split into pieces of at most 1 MB, keyed by media id, variant and piece number.
  Variants: images `orig` (shrunk original, for re-cropping), `lg` (2560 px), `sm` (1080 px); videos `video` and `poster`.
- `site_media_audit_events`: insert-only, one row per add, replace, re-crop, reorder, caption change, delete and reset.
- Replacing is a new row; the old row is removed in the same transaction. Nothing is edited in place.

### Photos

- Accept JPEG, PNG or WebP up to 20 MB in the picker. (Chrome cannot decode iPhone HEIC; the admin page says to share as JPEG.)
- The browser crops and converts to WebP in two sizes plus the shrunk original. Typical stored total: 1–2 MB per photo.
- The server re-checks every variant by content with the existing inspector (`deposit-image.ts`): type from bytes,
  metadata dropped, size and dimension caps.

### Videos

- Accept MP4 (H.264/AAC) or WebM up to 50 MB. Upload in 4 MB pieces, so app memory stays low and a dropped connection can resume.
- The server checks the container by its bytes and removes metadata boxes (location, device) before saving.
- Each video has a poster: the browser captures a frame at a chosen time, or the owner uploads a photo. Cropped to the spot's shape.

### Serving

- `GET /api/site-media/[id]/[variant]`, with the content hash in the URL: `Cache-Control: public, max-age=31536000, immutable`.
- Video supports byte ranges and reads only the pieces asked for.
- Same guards as the service-photo route: rate limit, own small database permit, `nosniff`, sandbox CSP, same-origin CORP.
- Pages read all their spots in one query, cached and refreshed when the owner saves (`revalidateTag`).
- Images use `srcset` (sm/lg). Videos show the poster first and load after the page is ready; with Save-Data or reduced motion, the poster only.

### Admin page

```
Website                                   Storage used: 312 MB
 ┌ Home ──────────────────────────────────────────────┐
 │ [thumb] Hero video (16:9)   Replace · Poster · Reset │
 ├ Landing ───────────────────────────────────────────┤
 │ [thumb] Full detailing photo (4:3)  Replace · Edit crop · Reset │
 ├ Our work (gallery) ────────────────────────────────┤
 │ [t][t][t][t]  + Add photo     drag to reorder      │
 └────────────────────────────────────────────────────┘
Crop: frame in the spot's shape · drag to move · zoom slider · [Cancel] [Save]
```

- Same roles that can edit services. Keyboard-usable crop (arrow keys move, +/- zoom). 44 px targets.
- Shows storage used so the owner can see the database cost.

### Spots (from current dev)

Logo dark and light (site, emails); home hero video, phone video and posters; landing hero video and photo;
landing full-detailing photo; About photo; Our work photo; Partners images. Final list taken from the code at build time.

## Left to the builder

- Exact spot keys and aspect ratios, read from the current pages.
- MP4 metadata stripping approach; if a file cannot be cleaned safely, reject it with a clear message.
- Chunked upload session handling (expiry of unfinished uploads).
- Whether Partners logos are a gallery or fixed spots.
