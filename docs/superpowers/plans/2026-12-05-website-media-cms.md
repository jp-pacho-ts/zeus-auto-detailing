# Website Media CMS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (AGENTS.md forbids launching subagents). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin **Website** page where the shop replaces the logo, page photos and hero videos, crops each to fit its spot, and manages photo galleries, all stored in the main Postgres.

**Architecture:** A client-safe registry names every spot (key, page, kind, crop shape, fallback file). Each spot has one stable public URL, `/api/site-media/spot/<key>`, which serves the published upload or else today's file, so page code only swaps a path string. Uploads are stored in pieces (`site_media_parts`) behind a `ready` flag, written only by ADMIN `SECURITY DEFINER` functions in the service-photo pattern; images are cropped in the browser, videos are checked and cleaned on the server.

**Tech Stack:** Next.js 16 App Router, React 19, strict TypeScript, Prisma 6 / PostgreSQL, Zod 4, node:test. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-05-website-media-cms-design.md`

## Changes from the approved design (need CEO OK)

1. **Stable spot URLs with a 60-second cache, not hash URLs cached for a year.** The logo and photos are used by about 15 components, half server and half client. A stable URL means none of them needs new data plumbing. Visitors see a change within about a minute; repeat views send a tiny "still the same?" check (ETag, answered from app memory, no database read). Gallery photos keep the year-long cache (each upload has its own id).
2. **No stored phone-size copy.** Next's image optimizer already makes phone and desktop sizes from one file. `images.minimumCacheTTL` is set to 60 so it picks up a new upload within a minute.
3. **Videos: MP4 with H.264 only.** iPhones record HEVC/MOV by default, which many browsers cannot play; the upload refuses it with "export as MP4 (H.264)". WebM is dropped.
4. **The logo is saved as PNG, not WebP.** It keeps transparency, and email apps (Outlook) cannot show WebP.

**Posters come from the video (CEO 2026-12-05).** A hero is a video; its poster (the still shown while it loads, and on data-saver or reduced motion) is taken from a frame of the uploaded video, never a separate upload. The landing hero gets its own poster spots: today it borrows the home posters, so a new landing video would show the old home still.

## Global Constraints

- Photos up to 20 MB as picked; each stored copy at most 5 MB (`MAX_PROOF_BYTES`); videos up to 50 MB (52 428 800 bytes).
- Storage: main Postgres only. No new npm package. No Railway volume, bucket or second database.
- Writes: ADMIN `SECURITY DEFINER` functions, `search_path=pg_catalog,public,pg_temp` (pg_temp last), every object schema-qualified, PUBLIC revoked in the migration; `zeus_app` gets SELECT on `site_media` and `site_media_parts` only; audit table insert-only.
- App layer: `authorize(actor, "SETTINGS_READ" | "SETTINGS_WRITE")` (ADMIN only), like `service-media.ts`.
- Every spot falls back to today's file; no page may show an empty box.
- Out of scope: payment QR codes, `zeus-wordmark-mask.png`, service photos, fonts, kiosk icons.
- Server modules import `server-only`; database access stays in `src/server`; Zod at every trust boundary.
- 44 px touch targets in admin: use px classes (admin root font is 92.5%).

## Review Focus

1. **iPhone video (HEVC in MOV, or HEVC in MP4).** Expect a clear refusal naming MP4 (H.264), not a stored file that will not play. Test: Task 3 `M4 refuses HEVC and QuickTime`.
2. **A transparent PNG logo.** Expect transparency kept; the service editor's `shrinkPhoto` paints black behind JPEG. Test: Task 7 `crop output keeps alpha for PNG spots` (format choice) plus browser check.
3. **An upload abandoned halfway.** Expect it never to reach the public and to be cleaned after 24 h. Test: Task 2 `S5 pending rows are never public and expire`.
4. **Safari's first video request `Range: bytes=0-1` and a range past the end.** Expect 206 with exact `Content-Range`, and 416 for an unsatisfiable range. Test: Task 4 `parseRange` cases.
5. **A spot key or id typed by hand in the public URL** (`__proto__`, `../`, unknown key, malformed id). Expect a plain 404 with no database query. Test: Task 5 `R2 unknown or hostile keys are 404`.

---

### Task 1: Spot registry

**Files:**
- Create: `src/lib/site-media.ts`
- Test: `src/lib/site-media.test.ts`

**Interfaces:**
- Produces:
  - `type SpotKind = "IMAGE" | "VIDEO"`
  - `type SiteSpot = { key: string; page: SitePage; label: string; kind: SpotKind; fallback: string; aspect: number | null; format: "webp" | "png" | "mp4"; alt: string }`
  - `type SitePage = "All pages" | "Home" | "Landing" | "About" | "Our work" | "Partners"`
  - `SITE_SPOTS: readonly SiteSpot[]`, `siteSpot(key: string): SiteSpot | undefined` (own keys only, like `landingPhoto`)
  - `SITE_GALLERIES: readonly { key: "gallery.ourwork" | "gallery.about" | "gallery.partners"; page: SitePage; label: string }[]`, `siteGallery(key: string)`
  - `spotSrc(key: string): string` → `/api/site-media/spot/${key}`; `itemSrc(id: string): string` → `/api/site-media/item/${id}`
  - Constants: `MAX_IMAGE_INPUT_BYTES = 20 * 1024 * 1024`, `MAX_VIDEO_BYTES = 50 * 1024 * 1024`, `VIDEO_PART_BYTES = 4 * 1024 * 1024`, `MAX_GALLERY_ITEMS = 24`, `MAX_ALT = 160`, `MAX_CAPTION = 120`

Spots (fallback = current file; aspect = that file's width/height, `null` for logos and videos):
- `logo.dark` `/images/logo.png`, `logo.light` `/images/logo-light.png` (format png, page "All pages")
- `home.hero.video` `/media/home/hero-1080.mp4`, `home.hero.video-phone` `/media/home/hero-720.mp4`, `home.hero.poster` `/media/home/hero-poster.jpg`, `home.hero.poster-phone` `/media/home/hero-poster-720.jpg`
- `landing.hero.video` `/media/landing-hero/zeus-cut-1080.mp4`, `landing.hero.video-phone` `/media/landing-hero/zeus-cut-720.mp4`, `landing.hero.poster` `/media/home/hero-poster.jpg`, `landing.hero.poster-phone` `/media/home/hero-poster-720.jpg` (fallbacks are the home posters the landing uses today)
- Poster spots carry `posterOf: "<video spot key>"` (add `posterOf?: string` to `SiteSpot`); the admin shows them inside their video's card, not as separate upload cards
- `photo.<slug>` for each of the 7 `LANDING_PHOTOS` slugs (page "Landing"; label notes "also used on About, Our work and service cards without a cover")
- `partners.<name>` for every fixed (non-gallery) partners image `partners-page.tsx` passes to `media()`

- [ ] **Step 1: Write the failing tests**

```ts
test("every spot's fallback file exists and its aspect matches the file", () => {
  for (const s of SITE_SPOTS) {
    const bytes = readFileSync(path.join("public", s.fallback));
    if (s.aspect === null) continue;
    const img = inspectImageSize(bytes); // test helper: width/height from PNG/JPEG/WebP headers
    assert.ok(Math.abs(s.aspect - img.width / img.height) < 0.01, s.key);
  }
});
test("keys are unique, match ^[a-z0-9]+(\\.[a-z0-9-]+)+$ and are at most 64 chars", ...);
test("siteSpot ignores prototype keys", () => { assert.equal(siteSpot("__proto__"), undefined); assert.equal(siteSpot("constructor"), undefined); });
test("no component still hard-codes a public media path outside the registry", () => {
  // walk src/components, src/app, src/server/notifications, src/config (*.ts, *.tsx, not *.test.ts / *.check.cjs)
  // fail on any "/media/" or "/images/" string literal, except: /images/payment/, zeus-wordmark-mask.png, /kiosk/
});
```

- [ ] **Step 2: Run** `node --require ./src/server/__tests__/register.cjs --test src/lib/site-media.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `src/lib/site-media.ts`** (plain constants, no `server-only`, safe for client components). The last test stays red until Task 6; mark it `{ todo: "Task 6" }` now and remove the `todo` in Task 6.
- [ ] **Step 4: Run** the same command. Expected: PASS (one todo).
- [ ] **Step 5: Commit** `feat(cms): registry of website image and video spots`

### Task 2: Database: tables, writers, grants

**Files:**
- Create: `prisma/migrations/20261205000000_site_media/migration.sql`
- Modify: `prisma/schema.prisma` (models `SiteMedia`, `SiteMediaPart`, `SiteMediaAuditEvent`, relation on `Staff`)
- Modify: `prisma/sql/runtime-role.sql` (grants, same shape as the `service_photos` block at lines 150-170)
- Test: `src/server/admin/site-media-db.integration.test.ts` (sibling DB `sitemedia`, fixture pattern of `service-media.integration.test.ts`)

**Interfaces:**
- Tables:
  - `site_media(id text pk default gen_random_uuid()::text, slot text, position int null, kind text IN ('IMAGE','VIDEO'), "contentType" text IN ('image/webp','image/png','image/jpeg','video/mp4'), "byteSize" int 1..52428800, "originalSize" int null 1..5242880, width int null 1..10000, height int null 1..10000, "contentHash" text ^[a-f0-9]{64}$, alt text null (1..160, no control chars), caption text null (1..120), crop jsonb null, ready bool default false, "createdAt", "createdByStaffId" fk staff, "publishedAt" timestamptz null)`
    - slot check: `^[a-z0-9]+(\.[a-z0-9-]+)+$`, length ≤ 64. Gallery rows: slot starts with `gallery.` and position 1..24 once ready; spot rows: position null.
    - `UNIQUE (slot, position) DEFERRABLE INITIALLY DEFERRED`; partial unique index on `(slot) WHERE ready AND position IS NULL`.
    - Immutable after ready except `alt`, `caption`, `position` (trigger, as `guard_service_photo_update`).
  - `site_media_parts("mediaId" fk cascade, variant text IN ('MAIN','ORIGINAL'), part int ≥ 0, data bytea 1..4194304, pk (mediaId, variant, part))`. Insert/update allowed only while the parent is not ready (trigger).
  - `site_media_audit_events` insert-only (same three guard triggers as `service_media_audit_events`): action IN `('MEDIA_PUBLISHED','MEDIA_REMOVED','META_SET','GALLERY_ORDERED')`, `actorStaffId`, `slot`, `mediaId` null, `newValue` ≤ 160.
- Writers (all `PERFORM public.admin_assert_actor(p_actor)`, take `pg_advisory_xact_lock(hashtext('site_media:' || slot))` first, error codes ZT001 missing, ZT003 gallery full, ZT004 not admin, ZT006 invalid):
  - `admin_site_media_begin(p_actor text, p_slot text, p_kind text, p_content_type text, p_byte_size integer, p_original_size integer, p_width integer, p_height integer, p_content_hash text, p_alt text, p_caption text, p_crop jsonb) RETURNS text`: deletes this actor's non-ready rows older than 24 h (any slot), inserts a non-ready row, returns its id.
  - `admin_site_media_put_part(p_actor text, p_id text, p_variant text, p_part integer, p_data bytea) RETURNS void`: insert or replace (row must be non-ready).
  - `admin_site_media_copy_original(p_actor text, p_id text, p_from text) RETURNS void`: copies ORIGINAL parts and `originalSize` from a ready row of the same slot (re-crop).
  - `admin_site_media_publish(p_actor text, p_id text) RETURNS void`: checks MAIN parts are contiguous from 0 and their total equals `byteSize` (ORIGINAL likewise when `originalSize` set); spot slot: deletes the previous ready row; gallery slot: ZT003 if 24 ready, position = count + 1. Sets `ready`, `publishedAt`; audits MEDIA_PUBLISHED.
  - `admin_site_media_remove(p_actor text, p_id text) RETURNS void`: deletes the row (parts cascade), closes gallery gaps, audits MEDIA_REMOVED.
  - `admin_site_media_meta(p_actor text, p_id text, p_alt text, p_caption text) RETURNS void`: no-op and no audit when unchanged.
  - `admin_site_media_order(p_actor text, p_slot text, p_ids text[]) RETURNS void`: ids must be exactly the gallery's ready rows.

- [ ] **Step 1: Write the failing integration tests** (as `zeus_app` via `runtimeRoleUrl`):
  - `S1 begin, two parts, publish makes the spot ready and audits it`
  - `S2 publishing a second upload to the same spot removes the first (parts gone too)`
  - `S3 publish refuses missing or short parts (ZT006) and leaves the row not ready`
  - `S4 gallery: publish appends, the 25th is ZT003, remove closes the gap, order must list exactly the ready rows`
  - `S5 pending rows are never public and expire`: a non-ready row is excluded by the Task 4 read query; a non-ready row with `createdAt` moved back 25 h (as owner) is gone after the same actor's next `begin`
  - `S6 zeus_app cannot insert, update or delete any site_media table directly, and cannot read the audit table`
  - `S7 a ready row's bytes, hash and kind cannot change; parts of a ready row cannot be written`
  - `S8 a MANAGER can call the functions (database rule) but a STAFF actor gets ZT004`
- [ ] **Step 2: Run** with a fresh `zeus_t007_*` loopback DB (see `src/server/__tests__/README.md`; set BOTH `DATABASE_URL` and `T007_TEST_DATABASE_URL`, `npx.cmd prisma migrate deploy`, no seed). Expected: FAIL (functions missing).
- [ ] **Step 3: Write the migration, schema models and `runtime-role.sql` grants.** Header comment in the style of `20261130000000_service_photos` (what it adds, how it is protected, error codes, documented down steps). Then `npx.cmd prisma generate`.
- [ ] **Step 4: Run** the integration file again on a **new** fresh DB (fixed-name siblings collide on reuse). Expected: PASS. Also run `npm.cmd run typecheck`.
- [ ] **Step 5: Commit** `feat(db): site_media tables and ADMIN writers for the website CMS`

### Task 3: MP4 check and clean

**Files:**
- Create: `src/server/mp4-inspect.ts`, `src/server/mp4.fixture.ts`
- Test: `src/server/mp4-inspect.test.ts`

**Interfaces:**
- Produces: `inspectMp4(input: Uint8Array): { ok: true; data: Buffer } | { ok: false; reason: "TYPE" | "CODEC" | "SIZE" }`
- Rules: walk the box tree by headers only (32-bit size, `size == 1` 64-bit largesize, `size == 0` only for the last top-level box; any box past the end is "TYPE"). The first box must be `ftyp` with major brand not `qt  `. The top level must contain `moov` and `mdat`. A video track's first `stsd` entry must be `avc1` or `avc3` (`hvc1`/`hev1` give "CODEC"). **Clean in place:** every `udta`, `meta` and `uuid` box at the top level, in `moov` and in each `trak` becomes a `free` box of the same size with zeroed payload, so no chunk offset moves. More than `MAX_VIDEO_BYTES` gives "SIZE".

- [ ] **Step 1: Write the failing tests** with fixture builders `box(type, ...children)`, `mp4({ brand, codec, withLocation })`:
  - `M1 a clean H.264 file comes back byte-identical`
  - `M2 a ©xyz location under moov/udta is zeroed, the box is renamed free and the file length is unchanged`
  - `M3 top-level uuid (XMP) and meta are neutralised the same way`
  - `M4 refuses HEVC and QuickTime`: `hvc1` gives CODEC; brand `qt  ` gives TYPE
  - `M5 truncated or overlong boxes, missing moov or mdat, and non-MP4 bytes give TYPE`
  - `M6 64-bit largesize mdat is walked correctly`
- [ ] **Step 2: Run** `node --require ./src/server/__tests__/register.cjs --test src/server/mp4-inspect.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `inspectMp4`** (copy the input, never mutate the caller's buffer).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(cms): check MP4 uploads and strip their location metadata`

### Task 4: Public read

**Files:**
- Create: `src/server/site-media.ts`
- Test: `src/server/site-media.test.ts` (pure parts), `src/server/site-media.integration.test.ts`

**Interfaces:**
- Consumes: Task 1 registry, Task 2 tables.
- Produces:
  - `parseRange(header: string | null, size: number): { start: number; end: number } | null | "UNSATISFIABLE"` (one range only; multi-range → null, meaning send the whole file)
  - `type SpotMeta = { id: string; contentType: string; byteSize: number; contentHash: string; width: number | null; height: number | null }`
  - `readSpotMeta(key: string, options?): Promise<SpotMeta | null>`: in-process map with a 30 s TTL; `invalidateSiteMedia(slot?: string): void` (called by Task 6 writers)
  - `readMediaBytes(id: string, variant: "MAIN" | "ORIGINAL", range: { start: number; end: number } | null, options?): Promise<Buffer>`: selects only the parts overlapping the range
  - `listGallery(key: string, options?): Promise<{ id: string; src: string; alt: string | null; caption: string | null; width: number; height: number }[]>` (ready rows by position)
  - `readStorageUsed(options?): Promise<number>` (bytes, all rows incl. pending)
  - `siteMediaResponse(args: { meta: SpotMeta; body: Buffer; range: { start: number; end: number } | null; cache: "SPOT" | "ITEM" }): Response`
- Reads use the `readServicePhoto` shape: own semaphore `{ maxActive: 2, maxQueued: 40, maxWaitMs: 3000 }`, read-only transaction, `statement_timeout` 2000 ms, ready rows only.
- Headers: `Content-Type` from the row (allowlisted), `Accept-Ranges: bytes`, `ETag: "<contentHash>"`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: no-referrer`; SPOT `Cache-Control: public, max-age=60, stale-while-revalidate=600`; ITEM `public, max-age=31536000, immutable`.

- [ ] **Step 1: Write the failing tests:** `parseRange` table (`bytes=0-1` → {0,1}; `bytes=100-` → {100,size-1}; `bytes=-500` → last 500; `bytes=size-` → UNSATISFIABLE; garbage → null; `bytes=0-1,4-5` → null); `siteMediaResponse` returns 206 with `Content-Range: bytes 0-1/<size>` and 200 without a range; integration `P1 range read across a part boundary returns exactly those bytes`, `P2 pending rows are invisible to every read`, `P3 meta cache drops a slot on invalidate`.
- [ ] **Step 2: Run** both files. Expected: FAIL.
- [ ] **Step 3: Implement** `src/server/site-media.ts` (`import "server-only"`).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(cms): read published site media by range with a short in-memory cache`

### Task 5: Public routes

**Files:**
- Create: `src/app/api/site-media/spot/[key]/route.ts`, `src/app/api/site-media/item/[id]/route.ts`
- Modify: `next.config.mjs` (`images: { minimumCacheTTL: 60 }`)
- Test: `src/app/api/site-media/site-media-routes.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Spot route `GET`: `siteSpot(key)` unknown → 404 (before any DB call). `rateLimit(headers, "site-media", 600)`. `If-None-Match` equal to the meta ETag → 304. Published → bytes (range for video). Not published: image spot → read the fallback from `public/` once (module-level Map) and serve it with SPOT headers and an ETag of its sha256; video spot → `307` to the fallback path with `Cache-Control: public, max-age=60`. Errors → 503 `Retry-After: 10`, as `api/services/photos/[photoId]`.
- Item route `GET`: `AdminIdSchema` check, gallery rows only, ITEM cache.

- [ ] **Step 1: Write the failing tests** (handlers called directly, DB reads injected or skipped without T007): `R1 unknown spot is 404`, `R2 unknown or hostile keys are 404` (`__proto__`, `constructor`, `..%2F..%2Fpackage.json`, 65-char key) with the read stub asserting it was never called, `R3 no upload serves the fallback image with an ETag and a matching If-None-Match gives 304`, `R4 an unpublished video spot redirects to its file`, `R5 malformed item id is 404`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement both routes and the config line.**
- [ ] **Step 4: Run**, then `npm.cmd run typecheck` and `npm.cmd run lint`. Expected: PASS, zero warnings.
- [ ] **Step 5: Commit** `feat(cms): public spot and gallery routes with fallback to the current files`

### Task 6: Pages use the spots

**Files:**
- Modify: `src/config/brand.ts` (`logoUrl: spotSrc("logo.dark")`, `logoLightUrl: spotSrc("logo.light")`)
- Modify: `src/components/ui/logo.tsx` (4 literals → `brandConfig.logoUrl` / `brandConfig.logoLightUrl`)
- Modify: `src/server/notifications/email-layout.ts:44` (`${origin}${brandConfig.logoLightUrl}`)
- Modify: `src/components/home/hero-video.ts` (`HERO_VIDEO_FILES`, `HERO_POSTER_FILES` → `spotSrc`)
- Modify: `src/components/landing/landing-video.tsx` (`LANDING_VIDEO_FILES` → `spotSrc`; its `<picture>` uses `landing.hero.poster` / `landing.hero.poster-phone` instead of `HERO_POSTER_FILES`)
- Modify: `src/components/landing/landing-photos.ts` (each `src` → `spotSrc("photo.<slug>")`)
- Modify: `landing-page.tsx:223`, `about-page.tsx:104`, `our-work-page.tsx:172` (literal → `landingPhoto(...)!.src`)
- Modify: `src/components/landing/partners-page.tsx` (`media(slug)` → `spotSrc("partners." + slug)`; `GALLERY` becomes the default list of `gallery.partners`)
- Create: `src/components/landing/site-gallery.tsx` (server component; reuses the `.partners-gallery` markup and CSS)
- Modify: `src/app/preview/ourwork/page.tsx`, `src/app/preview/about/page.tsx`, `src/app/preview/partners/page.tsx` (async, `export const dynamic = "force-dynamic"`, pass `await listGallery(...)`)
- Test: update `src/components/home/hero-video.test.ts`, `landing-page.test.ts`, `our-work-page.test.ts`, `partners-page.test.ts` path expectations to the spot URLs (same assertions, new values; nothing removed); remove the `todo` from Task 1's last test

**Interfaces:**
- `SiteGallery({ items, fallback }: { items: GalleryItem[]; fallback?: readonly (readonly [string, string])[] })`: uploaded items when any exist, else the fallback list; renders nothing when both are empty (Our work and About start empty).

- [ ] **Step 1: Make Task 1's last test live** (drop `todo`). Run it. Expected: FAIL listing every hard-coded path.
- [ ] **Step 2: Swap each path** in the files above.
- [ ] **Step 3: Run** `npm.cmd test` (DB tests may skip), `npm.cmd run typecheck`, `npm.cmd run lint`. Expected: PASS.
- [ ] **Step 4: Browser check** in an isolated export with synthetic env (`next-start-synthetic-env` memory: `connection_limit>=32`): `/`, `/preview/landing`, `/preview/about`, `/preview/ourwork`, `/preview/partners` at 390 and 1440 look the same as before (screenshots before/after to the scratchpad).
- [ ] **Step 5: Commit** `feat(cms): pages load images and videos through their spots`

### Task 7: Admin service and routes for images

**Files:**
- Create: `src/server/admin/site-media.ts`; export from `src/server/admin/index.ts`
- Create: `src/app/api/admin/site-media/route.ts` (GET overview), `.../images/route.ts` (POST), `.../[id]/route.ts` (PATCH meta, DELETE), `.../[id]/original/route.ts` (GET), `.../galleries/[key]/order/route.ts` (POST)
- Modify: `src/lib/admin-validation.ts` (schemas), `src/types/admin-contracts.ts` (`AdminSiteMedia`)
- Test: `src/server/admin/site-media.integration.test.ts`

**Interfaces:**
- `getSiteMediaOverview(actor, options?): Promise<AdminSiteMedia>` where `AdminSiteMedia = { storageBytes: number; spots: { key: string; current: { id: string; src: string; width: number | null; height: number | null; alt: string | null; hasOriginal: boolean } | null }[]; galleries: { key: string; items: (GalleryItem & { id: string })[] }[] }`. `current.src` is `itemSrc(id)` so the admin never sees a 60 s stale thumbnail.
- `saveSiteImage(actor, rawInput, options?): Promise<{ id: string }>`. Input (Zod `SiteImageUploadSchema`): `{ slot, image: base64, original: base64 | null, copyOriginalFrom: uuid | null, crop: { x, y, w, h, zoom } | null, alt: string | null, caption: string | null }`. Slot must be an IMAGE spot or a gallery key. Both images pass `inspectDepositImage`; the main image's type must match the spot's `format` (png for logos, webp otherwise; gallery webp). Then begin, put parts (≤ 4 MB each), copy or put the original, publish, `invalidateSiteMedia(slot)`.
- `MAX_SITE_IMAGE_BODY_BYTES = 2 * (Math.ceil(MAX_PROOF_BYTES / 3) * 4) + 4096`
- `setSiteMediaMeta(actor, id, { alt, caption })`, `removeSiteMedia(actor, id)` (gallery item, or reset a spot to its file), `orderSiteGallery(actor, key, { ids })`, `readSiteMediaOriginal(actor, id): Promise<{ contentType; data }>` (admin, `no-store`).
- DB error mapping as `mapDbError` in `service-media.ts` (ZT001/3/4/6).

- [ ] **Step 1: Write the failing integration tests:** `A1 a logo upload must be PNG and a photo upload WebP` (wrong type → field error), `A2 upload strips trailing bytes and metadata from both copies`, `A3 re-crop with copyOriginalFrom keeps the original bytes and replaces the main image`, `A4 reset removes the upload and the overview shows the spot as default`, `A5 gallery add, caption, order, remove round-trip`, `A6 a MANAGER is refused by the app (SETTINGS_WRITE is ADMIN only)`, `A7 an unknown slot or a video spot is a validation error`.
- [ ] **Step 2: Run** on a fresh DB. Expected: FAIL.
- [ ] **Step 3: Implement** the service, schemas, contract type and routes (`adminRoute(..., 201, MAX_SITE_IMAGE_BODY_BYTES)` for the upload).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(cms): admin upload, re-crop, reset and gallery routes for site images`

### Task 8: Video upload in pieces

**Files:**
- Modify: `src/server/admin/site-media.ts`
- Create: `src/app/api/admin/site-media/videos/route.ts` (POST start), `.../videos/[id]/parts/[n]/route.ts` (PUT raw bytes), `.../videos/[id]/finish/route.ts` (POST)
- Test: add to `src/server/admin/site-media.integration.test.ts`

**Interfaces:**
- `startSiteVideo(actor, { slot, byteSize, contentHash }): Promise<{ id: string; partBytes: number }>`: slot must be a VIDEO spot; `byteSize` ≤ `MAX_VIDEO_BYTES`.
- `putSiteVideoPart(actor, id, n, body: Buffer)`: every part except the last is exactly `VIDEO_PART_BYTES`; idempotent on retry.
- `finishSiteVideo(actor, id)`: reads all parts (one finish at a time: semaphore `{ maxActive: 1, maxQueued: 2, maxWaitMs: 5000 }`), checks sha256 = `contentHash`, runs `inspectMp4`, rewrites only the parts whose bytes changed, publishes, invalidates.
- The PUT route does not use `readAdminJson`: `checkSameOrigin`, then the staff session, then reads `application/octet-stream` with a hard cap of `VIDEO_PART_BYTES`, stopping at the cap.

- [ ] **Step 1: Write the failing tests:** `V1 three parts and finish publish a playable spot whose location box is zeroed`, `V2 a retried part replaces itself`, `V3 a wrong hash or an HEVC file fails finish and stays unpublished`, `V4 a part over 4 MB or a start over 50 MB is refused`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(cms): upload hero videos in 4 MB pieces, checked and cleaned on finish`

### Task 9: Website admin page with crop

**Files:**
- Create: `src/components/admin/image-tools.ts` (move `shrinkPhoto` and `readBase64` out of `service-media-editor.tsx`, and import them back there; no behavior change)
- Create: `src/components/admin/website/crop-math.ts` + `crop-math.test.ts`
- Create: `src/components/admin/website/crop-dialog.tsx`, `src/components/admin/website/website-tab.tsx`
- Create: `src/app/admin/website/page.tsx` (as `src/app/admin/services/page.tsx`)
- Modify: `src/components/admin/admin-portal.tsx` (`AdminTab` gets `"Website"`; `NAV_ITEMS` gets `{ name: "Website", group: "Administration", icon: Images, adminOnly: true }`; render `<WebsiteTab />`)

**Interfaces:**
- `cropSource(img: { w: number; h: number }, aspect: number | null, view: { zoom: number; cx: number; cy: number }): { sx: number; sy: number; sw: number; sh: number }`: zoom ≥ 1, the frame always inside the image (clamped), `aspect === null` → the whole image at zoom 1.
- `outputSize(sw: number, sh: number, format: "webp" | "png"): { w: number; h: number }`: longest edge ≤ 2560 (webp) or ≤ 1600 (png); never upscales.
- Crop dialog: frame in the spot's aspect, drag (pointer) and arrow keys move, slider and `+`/`-` zoom, Save and Cancel; output `canvas.toBlob(type === "png" ? "image/png" : "image/webp", 0.85)`; PNG is never painted on black. Original: `shrinkPhoto` to ≤ 2560 px JPEG.
- `captureFrame(file: File, atSeconds: number): Promise<Blob>` in `src/components/admin/website/video-frame.ts`: loads the file in a hidden muted `<video>` (object URL, revoked after), seeks, draws the frame to a canvas, returns a JPEG blob at the video's own size.
- Website tab: groups by `SitePage`; spot card (thumbnail, Replace, Edit crop when `hasOriginal`, Reset with confirm); video card: MP4 picker, 50 MB check before upload, a preview with a "poster frame" slider (default 1 s), progress, 3 retries per part. After the video publishes, the chosen frame goes through the crop dialog once per poster spot of that video (desktop 16:9, phone at its spot's aspect) and is saved with `saveSiteImage` as that poster, with the frame as the original so the poster crop can be edited later. Reset on a video also resets its posters. A desktop video's frame feeds `*.poster`; a phone video's frame feeds `*.poster-phone`; with no phone video, the desktop frame feeds both; gallery block (Add photo, caption and alt fields, up/down reorder, delete); storage used at the top. Picker refuses files over 20 MB before reading them.

- [ ] **Step 1: Write the failing tests** in `crop-math.test.ts`: `C1 zoom 1 with a 4:3 frame on a 3:2 photo crops the sides equally`, `C2 the frame never leaves the image at any zoom or centre`, `C3 null aspect keeps the whole image`, `C4 outputSize caps webp at 2560 and png at 1600 and never upscales`, and `crop output keeps alpha for PNG spots` (format choice returns `image/png` for `logo.*`).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the math, dialog, tab, page and nav entry.
- [ ] **Step 4: Run** `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`. Expected: PASS. Then the browser check (repo-browser-checks recipe, synthetic DB): replace `photo.full-detailing` with a cropped photo and see it on `/preview/landing` within 60 s; upload a transparent PNG logo and check the corners stay transparent; upload a landing hero MP4, pick a frame, and see `/preview/landing` show the new poster then the new video, at 390 and 1440; upload an HEVC clip and see the refusal; page itself does not scroll vertically; 44 px targets measured in the browser.
- [ ] **Step 5: Commit** `feat(cms): Website admin page with crop, galleries and video upload`

### Task 10: Final gates

- [ ] `npm.cmd ci` (clean checkout), `npx.cmd prisma generate`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test` with both DB variables on a fresh `zeus_t007_*` DB, `npm.cmd run build` in an isolated export without `.env`. Record exact commands and exit codes in the handoff.
- [ ] Handoff notes: release order is migration with old code live, then `prisma/sql/runtime-role.sql`, then the code (as for service photos). Reviews needed: DBA (migration and grants), Security (uploads, public routes, MP4 cleaning), then independent QA.
