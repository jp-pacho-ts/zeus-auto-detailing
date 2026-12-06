BEGIN;
-- Website media CMS (CEO 2026-12-05). EXPAND ONLY: three new tables and new functions. No existing object is changed, so the code that is
-- live while this runs keeps working and ignores them. Release order: this migration with the OLD code live, then
-- prisma/sql/runtime-role.sql, then the code. NEVER edit this file after it has been applied anywhere.
--
-- What it adds
--  * site_media: one row per upload for a named spot of the public pages (the logo, a hero video, a page photo; slot such as
--    'photo.full-detailing') or a photo in a gallery (slot 'gallery.<page>', position 1..24). A row is written NOT ready, its bytes
--    are added in parts, and publish checks them and makes it ready in one transaction; only ready rows are ever public. Publishing
--    to a spot replaces its previous upload. The bytes, type and provenance of a ready row never change; only alt text, caption and
--    gallery position move. The app keeps the list of spots; the database checks the slot's shape only.
--  * site_media_parts: the bytes, in parts of exactly 4 MiB (the last may be shorter): MAIN (the cropped image or the video) and,
--    for images, ORIGINAL (the uncropped source, kept so the crop can be edited later). Images were rebuilt without metadata by
--    src/server/deposit-image.ts and videos cleaned by src/server/mp4-inspect.ts before they get here.
--  * site_media_audit_events: insert-only, one row per change.
--
-- How it is protected
--  * zeus_app gets SELECT on site_media and site_media_parts (the pages are public) and NOTHING on the audit table. Every write is a
--    SECURITY DEFINER function owned by the migration owner (search_path pg_catalog, public, pg_temp with pg_temp LAST, every object
--    schema-qualified), EXECUTE for zeus_app only; PUBLIC is revoked HERE, not only in runtime-role.sql. Each requires an active
--    SUPERADMIN, ADMIN or MANAGER actor (admin_assert_actor); the app allows ADMIN only. Writers on one slot are serialised by an
--    advisory transaction lock on the slot.
--  * A pending row is written only by the staff member who began it, and their pending rows older than 24 hours are removed the
--    next time they begin one.
--  * publish checks the MAIN parts' sha256 against the declared hash, so the stored bytes are exactly the bytes the app checked.
--
-- Error codes the service maps: ZT001 row missing or not the caller's, ZT003 gallery full, ZT004 not an admin, ZT006 invalid input.
--
-- Down steps (documented only; Prisma does not run them). Uploads and audit rows go with their tables.
--   DROP FUNCTION admin_site_media_begin(text, text, text, text, integer, integer, integer, integer, text, text, text, jsonb),
--     admin_site_media_put_part(text, text, text, integer, bytea), admin_site_media_copy_original(text, text, text),
--     admin_site_media_publish(text, text), admin_site_media_remove(text, text), admin_site_media_meta(text, text, text, text),
--     admin_site_media_order(text, text, text[]), site_media_parts_complete(text, text, integer), guard_site_media_update(),
--     guard_site_media_part_write(), guard_site_media_audit_insert(), reject_site_media_audit_change();
--   DROP TABLE site_media_audit_events, site_media_parts, site_media;

-- 1. The uploads.
CREATE TABLE "site_media" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "slot" TEXT NOT NULL,
  "position" INTEGER,
  "kind" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "originalSize" INTEGER,
  "width" INTEGER,
  "height" INTEGER,
  "contentHash" TEXT NOT NULL,
  "alt" TEXT,
  "caption" TEXT,
  "crop" JSONB,
  "ready" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdByStaffId" TEXT NOT NULL,
  "publishedAt" TIMESTAMPTZ(3),
  CONSTRAINT "site_media_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "site_media_shape" CHECK (
    "slot" ~ '^[a-z0-9]+(\.[a-z0-9-]+)+$' AND length("slot") <= 64
    AND (("kind" = 'IMAGE' AND "contentType" IN ('image/webp', 'image/png', 'image/jpeg') AND "byteSize" BETWEEN 1 AND 5242880
          AND "width" BETWEEN 1 AND 10000 AND "height" BETWEEN 1 AND 10000)
      OR ("kind" = 'VIDEO' AND "contentType" = 'video/mp4' AND "byteSize" BETWEEN 1 AND 52428800 AND "slot" NOT LIKE 'gallery.%'
          AND "originalSize" IS NULL AND "width" IS NULL AND "height" IS NULL))
    AND ("originalSize" IS NULL OR "originalSize" BETWEEN 1 AND 5242880)
    AND "contentHash" ~ '^[a-f0-9]{64}$'
    AND ("alt" IS NULL OR (length("alt") BETWEEN 1 AND 160 AND "alt" = btrim("alt", E' \t\r\n') AND "alt" !~ '[[:cntrl:]]'))
    AND ("caption" IS NULL OR (length("caption") BETWEEN 1 AND 120 AND "caption" = btrim("caption", E' \t\r\n') AND "caption" !~ '[[:cntrl:]]'))
    AND ("crop" IS NULL OR (jsonb_typeof("crop") = 'object' AND length("crop"::text) <= 200))
    AND "ready" = ("publishedAt" IS NOT NULL)
    -- A spot has no position; a gallery photo gets one when it is published.
    AND ("position" IS NULL OR ("slot" LIKE 'gallery.%' AND "ready" AND "position" BETWEEN 1 AND 24))
    AND (NOT "ready" OR "slot" NOT LIKE 'gallery.%' OR "position" IS NOT NULL)),
  -- Deferred: a reorder or a removal renumbers the gallery inside one statement.
  CONSTRAINT "site_media_slot_position" UNIQUE ("slot", "position") DEFERRABLE INITIALLY DEFERRED
);
-- One published upload per spot.
CREATE UNIQUE INDEX "site_media_spot" ON "site_media"("slot") WHERE "ready" AND "position" IS NULL;
CREATE INDEX "site_media_pending" ON "site_media"("createdByStaffId", "createdAt") WHERE NOT "ready";
ALTER TABLE "site_media" ADD CONSTRAINT "site_media_createdByStaffId_fkey" FOREIGN KEY ("createdByStaffId") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Once ready, only the alt text, caption and gallery position move.
CREATE FUNCTION guard_site_media_update() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF OLD.ready AND ROW(NEW.id, NEW.slot, NEW.kind, NEW."contentType", NEW."byteSize", NEW."originalSize", NEW.width, NEW.height, NEW."contentHash",
     NEW.crop, NEW.ready, NEW."createdAt", NEW."createdByStaffId", NEW."publishedAt")
   IS DISTINCT FROM ROW(OLD.id, OLD.slot, OLD.kind, OLD."contentType", OLD."byteSize", OLD."originalSize", OLD.width, OLD.height, OLD."contentHash",
     OLD.crop, OLD.ready, OLD."createdAt", OLD."createdByStaffId", OLD."publishedAt")
 THEN RAISE EXCEPTION 'Published site media is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER site_media_update BEFORE UPDATE ON site_media FOR EACH ROW EXECUTE FUNCTION guard_site_media_update();

-- 2. The bytes.
CREATE TABLE "site_media_parts" (
  "mediaId" TEXT NOT NULL,
  "variant" TEXT NOT NULL,
  "part" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  CONSTRAINT "site_media_parts_pkey" PRIMARY KEY ("mediaId", "variant", "part"),
  CONSTRAINT "site_media_parts_shape" CHECK ("variant" IN ('MAIN', 'ORIGINAL') AND "part" BETWEEN 0 AND 12 AND octet_length("data") BETWEEN 1 AND 4194304)
);
ALTER TABLE "site_media_parts" ADD CONSTRAINT "site_media_parts_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "site_media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Parts are written only while their upload is pending; removing an upload removes its parts.
CREATE FUNCTION guard_site_media_part_write() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.site_media WHERE id = NEW."mediaId" AND ready) THEN RAISE EXCEPTION 'Parts of published site media are immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER site_media_part_write BEFORE INSERT OR UPDATE ON site_media_parts FOR EACH ROW EXECUTE FUNCTION guard_site_media_part_write();

-- 3. The audit trail. Text columns, no foreign key on the upload: it outlives it. No bytes.
CREATE TABLE "site_media_audit_events" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "action" TEXT NOT NULL,
  "actorStaffId" TEXT NOT NULL,
  "slot" TEXT NOT NULL,
  "mediaId" TEXT,
  "newValue" TEXT,
  "txId" BIGINT NOT NULL DEFAULT txid_current(),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "site_media_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "site_media_audit_shape" CHECK (
    "action" IN ('MEDIA_PUBLISHED', 'MEDIA_REMOVED', 'META_SET', 'GALLERY_ORDERED')
    AND (("action" = 'GALLERY_ORDERED') = ("mediaId" IS NULL))
    AND ("newValue" IS NULL OR length("newValue") <= 160))
);
ALTER TABLE "site_media_audit_events" ADD CONSTRAINT "site_media_audit_events_actorStaffId_fkey" FOREIGN KEY ("actorStaffId") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "site_media_audit_events_slot_createdAt_idx" ON "site_media_audit_events"("slot", "createdAt");

CREATE FUNCTION guard_site_media_audit_insert() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF NEW."txId" IS DISTINCT FROM txid_current() THEN RAISE EXCEPTION 'Site media audit txId must be the inserting transaction'; END IF;
 NEW."createdAt" := CURRENT_TIMESTAMP;
 RETURN NEW;
END $$;
CREATE TRIGGER site_media_audit_insert BEFORE INSERT ON site_media_audit_events FOR EACH ROW EXECUTE FUNCTION guard_site_media_audit_insert();
CREATE FUNCTION reject_site_media_audit_change() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$ BEGIN RAISE EXCEPTION 'Site media audit is append-only'; END $$;
CREATE TRIGGER site_media_audit_immutable BEFORE UPDATE OR DELETE ON site_media_audit_events FOR EACH ROW EXECUTE FUNCTION reject_site_media_audit_change();
CREATE TRIGGER site_media_audit_no_truncate BEFORE TRUNCATE ON site_media_audit_events FOR EACH STATEMENT EXECUTE FUNCTION reject_site_media_audit_change();

-- 4. The writers.

-- True when the variant's parts are 0..n-1, every part but the last exactly 4 MiB, and they add up to p_size.
CREATE FUNCTION site_media_parts_complete(p_id text, p_variant text, p_size integer) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,public,pg_temp AS $$
  SELECT count(*) = ((p_size + 4194303) / 4194304)
    AND COALESCE(sum(octet_length(data)), 0) = p_size
    AND bool_and(part < (p_size + 4194303) / 4194304 AND (octet_length(data) = 4194304 OR part = (p_size + 4194303) / 4194304 - 1))
  FROM public.site_media_parts WHERE "mediaId" = p_id AND variant = p_variant
$$;

-- Starts an upload: a pending row the caller fills with parts and then publishes. Returns its id.
CREATE FUNCTION admin_site_media_begin(p_actor text, p_slot text, p_kind text, p_content_type text, p_byte_size integer, p_original_size integer,
  p_width integer, p_height integer, p_content_hash text, p_alt text, p_caption text, p_crop jsonb) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE v_id text;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 DELETE FROM public.site_media WHERE "createdByStaffId" = p_actor AND NOT ready AND "createdAt" < CURRENT_TIMESTAMP - interval '24 hours';
 BEGIN
  INSERT INTO public.site_media (slot, kind, "contentType", "byteSize", "originalSize", width, height, "contentHash", alt, caption, crop, "createdByStaffId")
   VALUES (p_slot, p_kind, p_content_type, p_byte_size, p_original_size, p_width, p_height, p_content_hash, p_alt, p_caption, p_crop, p_actor)
   RETURNING id INTO v_id;
 EXCEPTION WHEN check_violation OR not_null_violation THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END;
 RETURN v_id;
END $$;

-- Writes (or rewrites, on a retry) one part of the caller's pending upload.
CREATE FUNCTION admin_site_media_put_part(p_actor text, p_id text, p_variant text, p_part integer, p_data bytea) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE m record; v_size integer;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 SELECT ready, "byteSize", "originalSize", "createdByStaffId" INTO m FROM public.site_media WHERE id = p_id FOR UPDATE;
 IF NOT FOUND OR m."createdByStaffId" IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 v_size := CASE p_variant WHEN 'MAIN' THEN m."byteSize" WHEN 'ORIGINAL' THEN m."originalSize" END;
 IF m.ready OR v_size IS NULL OR p_part IS NULL OR p_part < 0 OR p_part::bigint * 4194304 >= v_size OR p_data IS NULL
    OR octet_length(p_data) NOT BETWEEN 1 AND 4194304 THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 INSERT INTO public.site_media_parts ("mediaId", variant, part, data) VALUES (p_id, p_variant, p_part, p_data)
  ON CONFLICT ("mediaId", variant, part) DO UPDATE SET data = EXCLUDED.data;
END $$;

-- A new crop of a published image: the caller's pending upload takes the original from the published row of the same slot.
CREATE FUNCTION admin_site_media_copy_original(p_actor text, p_id text, p_from text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE m record; f record;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 SELECT slot, ready, kind, "originalSize", "createdByStaffId" INTO m FROM public.site_media WHERE id = p_id FOR UPDATE;
 IF NOT FOUND OR m."createdByStaffId" IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 SELECT slot, ready, "originalSize" INTO f FROM public.site_media WHERE id = p_from;
 IF NOT FOUND OR NOT f.ready OR f.slot IS DISTINCT FROM m.slot OR f."originalSize" IS NULL THEN RAISE EXCEPTION 'Source not found' USING ERRCODE = 'ZT001'; END IF;
 IF m.ready OR m.kind <> 'IMAGE' OR m."originalSize" IS NOT NULL THEN RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006'; END IF;
 UPDATE public.site_media SET "originalSize" = f."originalSize" WHERE id = p_id;
 INSERT INTO public.site_media_parts ("mediaId", variant, part, data)
  SELECT p_id, 'ORIGINAL', part, data FROM public.site_media_parts WHERE "mediaId" = p_from AND variant = 'ORIGINAL';
END $$;

-- Checks the parts and the hash, then makes the upload public: a spot's previous upload is removed; a gallery photo goes last.
CREATE FUNCTION admin_site_media_publish(p_actor text, p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE m record; v_old text; v_count integer; v_position integer;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 SELECT slot INTO m FROM public.site_media WHERE id = p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('site_media:' || m.slot));
 SELECT slot, ready, "byteSize", "originalSize", "contentHash", "createdByStaffId" INTO m FROM public.site_media WHERE id = p_id FOR UPDATE;
 IF NOT FOUND OR m."createdByStaffId" IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 IF m.ready OR NOT public.site_media_parts_complete(p_id, 'MAIN', m."byteSize")
    OR (m."originalSize" IS NOT NULL AND NOT public.site_media_parts_complete(p_id, 'ORIGINAL', m."originalSize"))
    OR (SELECT pg_catalog.encode(pg_catalog.sha256(pg_catalog.string_agg(data, ''::bytea ORDER BY part)), 'hex')
          FROM public.site_media_parts WHERE "mediaId" = p_id AND variant = 'MAIN') IS DISTINCT FROM m."contentHash" THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 IF m.slot LIKE 'gallery.%' THEN
  SELECT count(*) INTO v_count FROM public.site_media WHERE slot = m.slot AND ready;
  IF v_count >= 24 THEN RAISE EXCEPTION 'At most 24 gallery photos' USING ERRCODE = 'ZT003'; END IF;
  v_position := v_count + 1;
 ELSE
  DELETE FROM public.site_media WHERE slot = m.slot AND ready RETURNING id INTO v_old;
  IF v_old IS NOT NULL THEN
   INSERT INTO public.site_media_audit_events (action, "actorStaffId", slot, "mediaId") VALUES ('MEDIA_REMOVED', p_actor, m.slot, v_old);
  END IF;
 END IF;
 UPDATE public.site_media SET ready = true, "publishedAt" = CURRENT_TIMESTAMP, position = v_position WHERE id = p_id;
 INSERT INTO public.site_media_audit_events (action, "actorStaffId", slot, "mediaId") VALUES ('MEDIA_PUBLISHED', p_actor, m.slot, p_id);
END $$;

-- Removes a published upload (a spot goes back to its file) or abandons a pending one of the caller's; the gallery closes the gap.
CREATE FUNCTION admin_site_media_remove(p_actor text, p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE m record;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 SELECT slot INTO m FROM public.site_media WHERE id = p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('site_media:' || m.slot));
 SELECT slot, ready, "createdByStaffId" INTO m FROM public.site_media WHERE id = p_id FOR UPDATE;
 IF NOT FOUND OR (NOT m.ready AND m."createdByStaffId" IS DISTINCT FROM p_actor) THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 DELETE FROM public.site_media WHERE id = p_id;
 IF m.slot LIKE 'gallery.%' THEN
  UPDATE public.site_media s SET position = r.n
    FROM (SELECT id, row_number() OVER (ORDER BY position, id)::integer AS n FROM public.site_media WHERE slot = m.slot AND ready) r
   WHERE s.id = r.id AND s.position <> r.n;
 END IF;
 IF m.ready THEN
  INSERT INTO public.site_media_audit_events (action, "actorStaffId", slot, "mediaId") VALUES ('MEDIA_REMOVED', p_actor, m.slot, p_id);
 END IF;
END $$;

-- Sets or clears (NULL) the alt text and caption of a published upload. Unchanged values write nothing.
CREATE FUNCTION admin_site_media_meta(p_actor text, p_id text, p_alt text, p_caption text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE m record;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF NOT public.service_media_text_ok(p_alt, 160, false) OR NOT public.service_media_text_ok(p_caption, 120, false) THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 SELECT slot INTO m FROM public.site_media WHERE id = p_id AND ready;
 IF NOT FOUND THEN RAISE EXCEPTION 'Upload not found' USING ERRCODE = 'ZT001'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('site_media:' || m.slot));
 UPDATE public.site_media SET alt = p_alt, caption = p_caption WHERE id = p_id AND ready AND (alt, caption) IS DISTINCT FROM (p_alt, p_caption);
 IF FOUND THEN
  INSERT INTO public.site_media_audit_events (action, "actorStaffId", slot, "mediaId", "newValue") VALUES ('META_SET', p_actor, m.slot, p_id, p_alt);
 END IF;
END $$;

-- Puts a gallery in the given order. The list must be exactly the gallery's published photos, each once.
CREATE FUNCTION admin_site_media_order(p_actor text, p_slot text, p_ids text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_slot IS NULL OR p_slot NOT LIKE 'gallery.%' OR p_ids IS NULL OR array_position(p_ids, NULL) IS NOT NULL THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('site_media:' || p_slot));
 IF cardinality(p_ids) <> (SELECT count(DISTINCT x) FROM unnest(p_ids) x)
    OR ARRAY(SELECT x FROM unnest(p_ids) x ORDER BY x) IS DISTINCT FROM
       ARRAY(SELECT id FROM public.site_media WHERE slot = p_slot AND ready ORDER BY id) THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 UPDATE public.site_media s SET position = o.n::integer
   FROM unnest(p_ids) WITH ORDINALITY AS o(id, n)
  WHERE s.id = o.id AND s.slot = p_slot AND s.position <> o.n;
 IF FOUND THEN
  INSERT INTO public.site_media_audit_events (action, "actorStaffId", slot) VALUES ('GALLERY_ORDERED', p_actor, p_slot);
 END IF;
END $$;

-- 5. Privileges. Closed to PUBLIC here (not only in runtime-role.sql): the migration runs first, with the old code live.
REVOKE ALL ON "site_media", "site_media_parts", "site_media_audit_events" FROM PUBLIC;
REVOKE ALL ON FUNCTION admin_site_media_begin(text, text, text, text, integer, integer, integer, integer, text, text, text, jsonb),
  admin_site_media_put_part(text, text, text, integer, bytea), admin_site_media_copy_original(text, text, text), admin_site_media_publish(text, text),
  admin_site_media_remove(text, text), admin_site_media_meta(text, text, text, text), admin_site_media_order(text, text, text[]),
  site_media_parts_complete(text, text, integer), guard_site_media_update(), guard_site_media_part_write(), guard_site_media_audit_insert(),
  reject_site_media_audit_change() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname = 'zeus_app') THEN
 REVOKE ALL ON "site_media", "site_media_parts", "site_media_audit_events" FROM zeus_app;
 GRANT SELECT ON "site_media", "site_media_parts" TO zeus_app;
 GRANT EXECUTE ON FUNCTION admin_site_media_begin(text, text, text, text, integer, integer, integer, integer, text, text, text, jsonb),
  admin_site_media_put_part(text, text, text, integer, bytea), admin_site_media_copy_original(text, text, text), admin_site_media_publish(text, text),
  admin_site_media_remove(text, text), admin_site_media_meta(text, text, text, text), admin_site_media_order(text, text, text[]) TO zeus_app;
END IF; END $$;
COMMIT;
