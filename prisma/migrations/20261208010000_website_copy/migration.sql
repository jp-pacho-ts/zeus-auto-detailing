BEGIN;

CREATE TABLE public.website_copy (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9-]+(\.[a-z0-9-]+){2}$' AND length(key) <= 160),
  value text NOT NULL CHECK (public.service_media_text_ok(value, 1200, false))
);

CREATE FUNCTION public.admin_set_website_copy(p_actor text, p_changes jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE entry record;
BEGIN
  PERFORM public.admin_assert_actor(p_actor);
  IF jsonb_typeof(p_changes) IS DISTINCT FROM 'object' OR
    (SELECT count(*) FROM jsonb_object_keys(p_changes)) NOT BETWEEN 1 AND 64 THEN
    RAISE EXCEPTION 'Invalid website copy' USING ERRCODE = 'ZT006';
  END IF;
  FOR entry IN SELECT key, value FROM jsonb_each(p_changes) ORDER BY key LOOP
    IF entry.key !~ '^[a-z0-9-]+(\.[a-z0-9-]+){2}$' OR length(entry.key) > 160 THEN
      RAISE EXCEPTION 'Invalid website copy field' USING ERRCODE = 'ZT006';
    END IF;
    IF entry.value = 'null'::jsonb THEN
      DELETE FROM public.website_copy WHERE key = entry.key;
    ELSIF jsonb_typeof(entry.value) = 'string' AND public.service_media_text_ok(entry.value #>> '{}', 1200, false) THEN
      INSERT INTO public.website_copy (key, value) VALUES (entry.key, entry.value #>> '{}')
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
    ELSE
      RAISE EXCEPTION 'Invalid website text' USING ERRCODE = 'ZT006';
    END IF;
  END LOOP;
END $$;

REVOKE ALL ON public.website_copy FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_website_copy(text, jsonb) FROM PUBLIC;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zeus_app') THEN
  GRANT SELECT ON public.website_copy TO zeus_app;
  GRANT EXECUTE ON FUNCTION public.admin_set_website_copy(text, jsonb) TO zeus_app;
END IF; END $$;
COMMIT;
