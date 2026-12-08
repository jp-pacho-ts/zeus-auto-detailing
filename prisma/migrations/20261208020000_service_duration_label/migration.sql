BEGIN;
-- Service time label (CEO 2026-12-08): a short line such as "About 45 min" or "1–2 days" that the admin edits and the website shows
-- (the landing "View details" dialog and the service pages). EXPAND ONLY plus one widened check: the code live while this runs ignores
-- the new column and writer. Release order: this migration with the OLD code live, then prisma/sql/runtime-role.sql, then the code.
-- NEVER edit this file after it has been applied anywhere.
--
-- Like services."longDescription": live, not part of a catalog release, so it never changes a price, a quote or a booking. NULL = the
-- website works the time out from the catalog durations, as before.
--
-- Down steps (documented only; Prisma does not run them):
--   DROP FUNCTION admin_service_set_duration_label(text, text, text); ALTER TABLE services DROP CONSTRAINT services_duration_label,
--   DROP COLUMN "durationLabel"; restore service_media_audit_shape without 'DURATION_LABEL_SET' (after deleting those audit rows).

-- 1. The label: trimmed, 1 to 40 characters, one line, no control character.
ALTER TABLE "services" ADD COLUMN "durationLabel" TEXT;
ALTER TABLE "services" ADD CONSTRAINT "services_duration_label" CHECK ("durationLabel" IS NULL OR (length("durationLabel") BETWEEN 1 AND 40
  AND "durationLabel" = btrim("durationLabel", E' \t\r\n') AND "durationLabel" !~ '[[:cntrl:]]'));

-- 2. The audit trail takes one more action. Widening only: every existing row still passes.
ALTER TABLE "service_media_audit_events" DROP CONSTRAINT "service_media_audit_shape";
ALTER TABLE "service_media_audit_events" ADD CONSTRAINT "service_media_audit_shape" CHECK (
  "action" IN ('PHOTO_ADDED', 'PHOTO_REMOVED', 'CAPTION_SET', 'GALLERY_ORDERED', 'LONG_DESCRIPTION_SET', 'DURATION_LABEL_SET')
  AND ("kind" IS NULL OR "kind" IN ('COVER', 'GALLERY'))
  AND (("action" IN ('PHOTO_ADDED', 'PHOTO_REMOVED', 'CAPTION_SET')) = ("photoId" IS NOT NULL))
  AND ("newValue" IS NULL OR length("newValue") <= 120));

-- 3. The writer: sets or clears (NULL) the label. Same shape as admin_service_set_long_description; the same label again writes nothing.
CREATE FUNCTION admin_service_set_duration_label(p_actor text, p_service text, p_text text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 PERFORM public.admin_assert_actor(p_actor);
 IF p_service IS NULL OR NOT public.service_media_text_ok(p_text, 40, false) THEN RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006'; END IF;
 PERFORM 1 FROM public.services WHERE id = p_service FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Service not found' USING ERRCODE = 'ZT001'; END IF;
 UPDATE public.services SET "durationLabel" = p_text WHERE id = p_service AND "durationLabel" IS DISTINCT FROM p_text;
 IF FOUND THEN
  INSERT INTO public.service_media_audit_events (action, "actorStaffId", "serviceId", "newValue") VALUES ('DURATION_LABEL_SET', p_actor, p_service, p_text);
 END IF;
END $$;

-- 4. Privileges. Closed to PUBLIC here (not only in runtime-role.sql): the migration runs first, with the old code live.
REVOKE ALL ON FUNCTION admin_service_set_duration_label(text, text, text) FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname = 'zeus_app') THEN
 GRANT EXECUTE ON FUNCTION admin_service_set_duration_label(text, text, text) TO zeus_app;
END IF; END $$;

-- 5. The shop's times (CEO 2026-12-08), by slug; a service that is missing or already labelled is left alone. No audit row: no staff actor.
UPDATE "services" s SET "durationLabel" = v.label
  FROM (VALUES ('interior-detailing', '1 day'), ('exterior-detailing', '1 day'), ('full-detailing', '1–2 days'),
               ('arcane-graphene', '1 day'), ('eclipse-graphene', '1 day'), ('kenzo-graphene', '1 day'),
               ('nano-ceramic-tint', '2–3 hours'), ('nano-ceramic-tint-nexus-choco-black', '2–3 hours'),
               ('motorcycle-graphene', 'About 5–7 hours')) AS v(slug, label)
 WHERE s.slug = v.slug AND s."durationLabel" IS NULL;
COMMIT;
