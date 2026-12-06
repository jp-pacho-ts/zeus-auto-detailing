BEGIN;

CREATE TABLE public.site_reviews (
  slot text PRIMARY KEY CHECK (slot IN ('landing.review-1', 'landing.review-2', 'landing.review-3', 'landing.review-4')),
  service text NOT NULL CHECK (length(service) BETWEEN 1 AND 48 AND public.service_media_text_ok(service, 48, false)),
  quote text NOT NULL CHECK (length(quote) BETWEEN 1 AND 220 AND public.service_media_text_ok(quote, 220, false))
);

CREATE FUNCTION public.admin_set_site_review(p_actor text, p_slot text, p_service text, p_quote text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  PERFORM public.admin_assert_actor(p_actor);
  IF p_slot IS NULL OR p_slot NOT IN ('landing.review-1', 'landing.review-2', 'landing.review-3', 'landing.review-4')
    OR coalesce(length(p_service), 0) NOT BETWEEN 1 AND 48
    OR coalesce(length(p_quote), 0) NOT BETWEEN 1 AND 220
    OR NOT public.service_media_text_ok(p_service, 48, false)
    OR NOT public.service_media_text_ok(p_quote, 220, false) THEN
    RAISE EXCEPTION 'Missing or invalid input' USING ERRCODE = 'ZT006';
  END IF;

  INSERT INTO public.site_reviews (slot, service, quote)
  VALUES (p_slot, p_service, p_quote)
  ON CONFLICT (slot) DO UPDATE SET service = EXCLUDED.service, quote = EXCLUDED.quote;
END $$;

REVOKE ALL ON public.site_reviews FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_site_review(text, text, text, text) FROM PUBLIC;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zeus_app') THEN
  GRANT SELECT ON public.site_reviews TO zeus_app;
  GRANT EXECUTE ON FUNCTION public.admin_set_site_review(text, text, text, text) TO zeus_app;
END IF; END $$;

COMMIT;
