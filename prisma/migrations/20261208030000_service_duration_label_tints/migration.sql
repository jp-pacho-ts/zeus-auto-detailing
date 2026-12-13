BEGIN;
-- Service times for tint and repaint (CEO 2026-12-08), data only: no schema change. Same rule as the seed in
-- 20261208020000_service_duration_label: by slug, and a service that already has a time (the admin's or the seed's) is left alone.
-- No audit row: no staff actor. NEVER edit this file after it has been applied anywhere.
-- Down step (documented only): set "durationLabel" back to NULL for these slugs.
UPDATE "services" SET "durationLabel" = CASE
    WHEN slug LIKE 'sunroof-tint%' THEN 'About 45 min'
    WHEN slug = 'washover-repaint' THEN 'Depends on the job'
    ELSE '2–3 hours' END
 WHERE "durationLabel" IS NULL
   AND (slug LIKE 'sunroof-tint%' OR slug IN ('nano-ceramic-tint', 'nano-ceramic-tint-nexus-choco-black', 'sputtered-tint', 'regular-tint', 'washover-repaint'));
COMMIT;
