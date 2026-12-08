BEGIN;

ALTER TABLE public.site_reviews
  ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN reviewer text CHECK (public.service_media_text_ok(reviewer, 80, false)),
  ADD COLUMN created_at timestamptz(3) NOT NULL DEFAULT now(),
  DROP CONSTRAINT site_reviews_pkey,
  ADD PRIMARY KEY (id),
  ADD CONSTRAINT site_reviews_slot_key UNIQUE (slot),
  ALTER COLUMN slot DROP NOT NULL,
  ALTER COLUMN service DROP NOT NULL;

CREATE FUNCTION public.admin_change_site_review(
  p_actor text, p_action text, p_id uuid, p_reviewer text, p_service text, p_quote text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE changed uuid;
BEGIN
  PERFORM public.admin_assert_actor(p_actor);
  IF p_action = 'delete' AND p_id IS NOT NULL THEN
    DELETE FROM public.site_reviews WHERE id = p_id RETURNING id INTO changed;
  ELSIF ((p_action = 'add' AND p_id IS NULL) OR (p_action = 'edit' AND p_id IS NOT NULL))
      AND p_reviewer IS NOT NULL AND p_quote IS NOT NULL
      AND public.service_media_text_ok(p_reviewer, 80, false)
      AND public.service_media_text_ok(p_service, 48, false)
      AND public.service_media_text_ok(p_quote, 220, false) THEN
    IF p_action = 'add' THEN
      INSERT INTO public.site_reviews (reviewer, service, quote)
      VALUES (p_reviewer, p_service, p_quote) RETURNING id INTO changed;
    ELSE
      UPDATE public.site_reviews SET reviewer = p_reviewer, service = p_service, quote = p_quote
      WHERE id = p_id RETURNING id INTO changed;
    END IF;
  ELSE
    RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
  END IF;
  IF changed IS NULL THEN
    RAISE EXCEPTION 'Review not found' USING ERRCODE = 'ZT001';
  END IF;
  RETURN changed;
END $$;

REVOKE ALL ON FUNCTION public.admin_change_site_review(text, text, uuid, text, text, text) FROM PUBLIC;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zeus_app') THEN
  GRANT EXECUTE ON FUNCTION public.admin_change_site_review(text, text, uuid, text, text, text) TO zeus_app;
END IF; END $$;

COMMIT;
