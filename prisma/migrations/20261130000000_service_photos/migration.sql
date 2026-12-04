BEGIN;
-- Service photos and long descriptions (CEO 2026-11-30). EXPAND ONLY: one new column, two new tables and new functions. No existing object
-- is changed, so the code that is live while this runs keeps working and ignores them. Release order: this migration with the OLD code
-- live, then prisma/sql/runtime-role.sql, then the code. NEVER edit this file after it has been applied anywhere.
--
-- What it adds
--  * services."longDescription": the text the landing "View details" panel shows. Live, like services."isActive": not part of a catalog
--    release, so it never changes a published price, a quote or a booking snapshot.
--  * service_photos: per service one COVER (position 0) and up to six GALLERY photos (positions 1 to 6, kept contiguous), each with an
--    optional caption. The image is the sanitized copy src/server/deposit-image.ts rebuilt (no EXIF, GPS, XMP, ICC or trailing bytes);
--    the bytes and their provenance never change after insert. Replacing a photo inserts a new row with a new id, so a URL is never reused.
--  * service_media_audit_events: insert-only, one row per change: who, which service, which photo, what kind of change.
--
-- How it is protected
--  * The runtime role (zeus_app) gets SELECT on service_photos (the photos are public: the customer pages show them) and NOTHING on the audit
--    table. Every write is a SECURITY DEFINER function owned by the migration owner (search_path pg_catalog, public, pg_temp with pg_temp
--    LAST, every object schema-qualified), EXECUTE for zeus_app only; PUBLIC is revoked HERE, not only in runtime-role.sql. Each requires an
--    active ADMIN or MANAGER actor (admin_assert_actor) and locks the service row first, so two writers on one service run one after the other.
--
-- Error codes the service maps: ZT001 service or photo missing, ZT003 gallery full, ZT004 not an admin, ZT006 invalid input.
--
-- Down steps (documented only; Prisma does not run them). Photos and audit rows go with their tables.
--   DROP FUNCTION admin_service_photo_add(text, text, text, text, text, integer, integer, text, bytea), admin_service_photo_remove(text, text),
--     admin_service_photo_caption(text, text, text), admin_service_gallery_order(text, text, text[]), admin_service_set_long_description(text, text, text),
--     service_media_text_ok(text, integer, boolean), guard_service_photo_update(), guard_service_media_audit_insert(), reject_service_media_audit_change();
--   DROP TABLE service_media_audit_events, service_photos; ALTER TABLE services DROP COLUMN "longDescription";

-- 1. The long description. NULL = none. Paragraphs are kept: line breaks and tabs are allowed, no other control character.
ALTER TABLE "services" ADD COLUMN "longDescription" TEXT;

-- Text rule for the writers: trimmed, 1 to max characters, no control character except (when allowed) line breaks and tabs.
-- The column checks below spell the same rule out inline, so no role ever needs EXECUTE on this function to write a row.
CREATE FUNCTION service_media_text_ok(p_text text, p_max integer, p_multiline boolean) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,public,pg_temp AS $$
  SELECT p_text IS NULL OR (length(p_text) BETWEEN 1 AND p_max AND p_text = btrim(p_text, E' \t\r\n')
    AND (CASE WHEN p_multiline THEN pg_catalog.translate(p_text, E'\r\n\t', '') ELSE p_text END) !~ '[[:cntrl:]]')
$$;
ALTER TABLE "services" ADD CONSTRAINT "services_long_description" CHECK ("longDescription" IS NULL OR (length("longDescription") BETWEEN 1 AND 4000
  AND "longDescription" = btrim("longDescription", E' \t\r\n') AND translate("longDescription", E'\r\n\t', '') !~ '[[:cntrl:]]'));

-- 2. The photos.
CREATE TABLE "service_photos" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "serviceId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "caption" TEXT,
  "contentType" TEXT NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "width" INTEGER NOT NULL,
  "height" INTEGER NOT NULL,
  "contentHash" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdByStaffId" TEXT NOT NULL,
  CONSTRAINT "service_photos_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "service_photos_shape" CHECK (
    (("kind" = 'COVER' AND "position" = 0) OR ("kind" = 'GALLERY' AND "position" BETWEEN 1 AND 6))
    AND ("caption" IS NULL OR (length("caption") BETWEEN 1 AND 120 AND "caption" = btrim("caption", E' \t\r\n') AND "caption" !~ '[[:cntrl:]]'))
    AND "contentType" IN ('image/jpeg', 'image/png', 'image/webp')
    AND "byteSize" BETWEEN 1 AND 5242880 AND octet_length("data") = "byteSize"
    AND "width" BETWEEN 1 AND 10000 AND "height" BETWEEN 1 AND 10000
    AND "contentHash" ~ '^[a-f0-9]{64}$'),
  -- Deferred: a reorder or a removal renumbers the gallery inside one statement.
  CONSTRAINT "service_photos_slot" UNIQUE ("serviceId", "kind", "position") DEFERRABLE INITIALLY DEFERRED
);
-- Photos go with their service; a service is only ever deactivated, so this fires only if an owner deletes one by hand.
ALTER TABLE "service_photos" ADD CONSTRAINT "service_photos_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "service_photos" ADD CONSTRAINT "service_photos_createdByStaffId_fkey" FOREIGN KEY ("createdByStaffId") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The image and its provenance are immutable; only the caption and the gallery position move.
CREATE FUNCTION guard_service_photo_update() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF ROW(NEW.id, NEW."serviceId", NEW.kind, NEW."contentType", NEW."byteSize", NEW.width, NEW.height, NEW."contentHash", NEW.data, NEW."createdAt", NEW."createdByStaffId")
   IS DISTINCT FROM ROW(OLD.id, OLD."serviceId", OLD.kind, OLD."contentType", OLD."byteSize", OLD.width, OLD.height, OLD."contentHash", OLD.data, OLD."createdAt", OLD."createdByStaffId")
 THEN RAISE EXCEPTION 'Service photo images are immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER service_photo_update BEFORE UPDATE ON service_photos FOR EACH ROW EXECUTE FUNCTION guard_service_photo_update();

-- 3. The audit trail. Text columns, no foreign key on the service or photo: it outlives both. No image bytes, only ids and the caption text.
CREATE TABLE "service_media_audit_events" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "action" TEXT NOT NULL,
  "actorStaffId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "photoId" TEXT,
  "kind" TEXT,
  "newValue" TEXT,
  "txId" BIGINT NOT NULL DEFAULT txid_current(),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_media_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "service_media_audit_shape" CHECK (
    "action" IN ('PHOTO_ADDED', 'PHOTO_REMOVED', 'CAPTION_SET', 'GALLERY_ORDERED', 'LONG_DESCRIPTION_SET')
    AND ("kind" IS NULL OR "kind" IN ('COVER', 'GALLERY'))
    AND (("action" IN ('PHOTO_ADDED', 'PHOTO_REMOVED', 'CAPTION_SET')) = ("photoId" IS NOT NULL))
    AND ("newValue" IS NULL OR length("newValue") <= 120))
);
ALTER TABLE "service_media_audit_events" ADD CONSTRAINT "service_media_audit_events_actorStaffId_fkey" FOREIGN KEY ("actorStaffId") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "service_media_audit_events_serviceId_createdAt_idx" ON "service_media_audit_events"("serviceId", "createdAt");

CREATE FUNCTION guard_service_media_audit_insert() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF NEW."txId" IS DISTINCT FROM txid_current() THEN RAISE EXCEPTION 'Service media audit txId must be the inserting transaction'; END IF;
 NEW."createdAt" := CURRENT_TIMESTAMP;
 RETURN NEW;
END $$;
CREATE TRIGGER service_media_audit_insert BEFORE INSERT ON service_media_audit_events FOR EACH ROW EXECUTE FUNCTION guard_service_media_audit_insert();
CREATE FUNCTION reject_service_media_audit_change() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$ BEGIN RAISE EXCEPTION 'Service media audit is append-only'; END $$;
CREATE TRIGGER service_media_audit_immutable BEFORE UPDATE OR DELETE ON service_media_audit_events FOR EACH ROW EXECUTE FUNCTION reject_service_media_audit_change();
CREATE TRIGGER service_media_audit_no_truncate BEFORE TRUNCATE ON service_media_audit_events FOR EACH STATEMENT EXECUTE FUNCTION reject_service_media_audit_change();

-- 4. The writers.

-- Adds a photo. A new COVER replaces the old one (removed in the same transaction); a GALLERY photo goes last. Returns the new id.
CREATE FUNCTION admin_service_photo_add(p_actor text, p_service text, p_kind text, p_caption text, p_content_type text,
  p_width integer, p_height integer, p_content_hash text, p_data bytea) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE v_id text; v_old text; v_count integer;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_service IS NULL OR p_kind IS NULL OR p_kind NOT IN ('COVER', 'GALLERY') OR NOT public.service_media_text_ok(p_caption, 120, false)
    OR p_content_type IS NULL OR p_content_type NOT IN ('image/jpeg', 'image/png', 'image/webp')
    OR p_width IS NULL OR p_width NOT BETWEEN 1 AND 10000 OR p_height IS NULL OR p_height NOT BETWEEN 1 AND 10000
    OR p_content_hash IS NULL OR p_content_hash !~ '^[a-f0-9]{64}$' OR p_data IS NULL OR octet_length(p_data) NOT BETWEEN 1 AND 5242880 THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 PERFORM 1 FROM public.services WHERE id = p_service FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Service not found' USING ERRCODE = 'ZT001'; END IF;
 IF p_kind = 'COVER' THEN
  DELETE FROM public.service_photos WHERE "serviceId" = p_service AND kind = 'COVER' RETURNING id INTO v_old;
  IF v_old IS NOT NULL THEN
   INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId", "photoId", kind) VALUES ('PHOTO_REMOVED', p_actor, p_service, v_old, 'COVER');
  END IF;
  v_count := -1;
 ELSE
  SELECT count(*) INTO v_count FROM public.service_photos WHERE "serviceId" = p_service AND kind = 'GALLERY';
  IF v_count >= 6 THEN RAISE EXCEPTION 'At most 6 gallery photos' USING ERRCODE = 'ZT003'; END IF;
 END IF;
 INSERT INTO public.service_photos ("serviceId", kind, position, caption, "contentType", "byteSize", width, height, "contentHash", data, "createdByStaffId")
  VALUES (p_service, p_kind, v_count + 1, p_caption, p_content_type, octet_length(p_data), p_width, p_height, p_content_hash, p_data, p_actor)
  RETURNING id INTO v_id;
 INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId", "photoId", kind, "newValue") VALUES ('PHOTO_ADDED', p_actor, p_service, v_id, p_kind, p_caption);
 RETURN v_id;
END $$;

-- Removes a photo; the rest of the gallery closes the gap (positions stay 1..n).
CREATE FUNCTION admin_service_photo_remove(p_actor text, p_photo text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE p record;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_photo IS NULL THEN RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006'; END IF;
 SELECT "serviceId", kind INTO p FROM public.service_photos WHERE id = p_photo;
 IF NOT FOUND THEN RAISE EXCEPTION 'Photo not found' USING ERRCODE = 'ZT001'; END IF;
 PERFORM 1 FROM public.services WHERE id = p."serviceId" FOR UPDATE;
 DELETE FROM public.service_photos WHERE id = p_photo AND "serviceId" = p."serviceId";
 IF NOT FOUND THEN RAISE EXCEPTION 'Photo not found' USING ERRCODE = 'ZT001'; END IF;
 UPDATE public.service_photos sp SET position = r.n
   FROM (SELECT id, row_number() OVER (ORDER BY position, id)::integer AS n FROM public.service_photos WHERE "serviceId" = p."serviceId" AND kind = 'GALLERY') r
  WHERE sp.id = r.id AND sp.position <> r.n;
 INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId", "photoId", kind) VALUES ('PHOTO_REMOVED', p_actor, p."serviceId", p_photo, p.kind);
END $$;

-- Sets or clears (NULL) a caption. The same caption again changes nothing and writes no audit row.
CREATE FUNCTION admin_service_photo_caption(p_actor text, p_photo text, p_caption text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE p record;
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_photo IS NULL OR NOT public.service_media_text_ok(p_caption, 120, false) THEN RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006'; END IF;
 SELECT "serviceId", kind INTO p FROM public.service_photos WHERE id = p_photo;
 IF NOT FOUND THEN RAISE EXCEPTION 'Photo not found' USING ERRCODE = 'ZT001'; END IF;
 PERFORM 1 FROM public.services WHERE id = p."serviceId" FOR UPDATE;
 UPDATE public.service_photos SET caption = p_caption WHERE id = p_photo AND caption IS DISTINCT FROM p_caption;
 IF FOUND THEN
  INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId", "photoId", kind, "newValue") VALUES ('CAPTION_SET', p_actor, p."serviceId", p_photo, p.kind, p_caption);
 END IF;
END $$;

-- Puts the gallery in the given order. The list must be exactly the service's gallery photos, each once.
CREATE FUNCTION admin_service_gallery_order(p_actor text, p_service text, p_ids text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_service IS NULL OR p_ids IS NULL OR array_position(p_ids, NULL) IS NOT NULL THEN RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006'; END IF;
 PERFORM 1 FROM public.services WHERE id = p_service FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Service not found' USING ERRCODE = 'ZT001'; END IF;
 IF cardinality(p_ids) <> (SELECT count(DISTINCT x) FROM unnest(p_ids) x)
    OR ARRAY(SELECT x FROM unnest(p_ids) x ORDER BY x) IS DISTINCT FROM
       ARRAY(SELECT id FROM public.service_photos WHERE "serviceId" = p_service AND kind = 'GALLERY' ORDER BY id) THEN
  RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
 END IF;
 UPDATE public.service_photos sp SET position = o.n::integer
   FROM unnest(p_ids) WITH ORDINALITY AS o(id, n)
  WHERE sp.id = o.id AND sp."serviceId" = p_service AND sp.position <> o.n;
 IF FOUND THEN
  INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId", kind) VALUES ('GALLERY_ORDERED', p_actor, p_service, 'GALLERY');
 END IF;
END $$;

-- Sets or clears (NULL) the long description. Called by the service in the same transaction as admin_service_update.
CREATE FUNCTION admin_service_set_long_description(p_actor text, p_service text, p_text text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_service IS NULL OR NOT public.service_media_text_ok(p_text, 4000, true) THEN RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006'; END IF;
 PERFORM 1 FROM public.services WHERE id = p_service FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Service not found' USING ERRCODE = 'ZT001'; END IF;
 UPDATE public.services SET "longDescription" = p_text WHERE id = p_service AND "longDescription" IS DISTINCT FROM p_text;
 IF FOUND THEN
  INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId") VALUES ('LONG_DESCRIPTION_SET', p_actor, p_service);
 END IF;
END $$;

-- 5. Privileges. Closed to PUBLIC here (not only in runtime-role.sql): the migration runs first, with the old code live.
REVOKE ALL ON "service_photos", "service_media_audit_events" FROM PUBLIC;
REVOKE ALL ON FUNCTION admin_service_photo_add(text, text, text, text, text, integer, integer, text, bytea), admin_service_photo_remove(text, text),
  admin_service_photo_caption(text, text, text), admin_service_gallery_order(text, text, text[]), admin_service_set_long_description(text, text, text),
  service_media_text_ok(text, integer, boolean), guard_service_photo_update(), guard_service_media_audit_insert(), reject_service_media_audit_change() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname = 'zeus_app') THEN
 REVOKE ALL ON "service_photos", "service_media_audit_events" FROM zeus_app;
 GRANT SELECT ON "service_photos" TO zeus_app;
 GRANT EXECUTE ON FUNCTION admin_service_photo_add(text, text, text, text, text, integer, integer, text, bytea), admin_service_photo_remove(text, text),
  admin_service_photo_caption(text, text, text), admin_service_gallery_order(text, text, text[]), admin_service_set_long_description(text, text, text) TO zeus_app;
END IF; END $$;
COMMIT;
