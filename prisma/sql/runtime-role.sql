-- P1-10 M1 (ADR-003 S-06; ARCHITECTURE "Audit immutability and database principals").
-- The least-privilege runtime role zeus_app. Owner-run and idempotent; no password in this file.
--
-- Run as the migration owner after every `prisma migrate deploy`, never from the app:
--   npx prisma db execute --file prisma/sql/runtime-role.sql --url "<owner URL>"
--   (or: psql "<owner URL>" -v ON_ERROR_STOP=1 -f prisma/sql/runtime-role.sql)
-- Then set the password interactively (psql: \password zeus_app). The application's
-- DATABASE_URL uses zeus_app; the owner URL never sits in the app's environment.
--
-- It may also run once on the empty database before the first migrate deploy (Codex F2): it then
-- creates the role and grants nothing, so the migrations' conditional grants see the role. The
-- run after migrate deploy is always required. Every zeus_app privilege in this database is
-- replaced by exactly the list below, so either order ends with the same privileges. On a
-- migrated database a listed object that is missing is an error. Changing what the services
-- touch means changing this list (and its test, src/server/admin/runtime-role.integration.test.ts).

BEGIN;

-- The role: LOGIN, not superuser, no BYPASSRLS, CREATEROLE, CREATEDB or REPLICATION, member of
-- no role (in particular not the owner), owns nothing: no object in public, not the public schema
-- and not the database (an owner keeps owner authority whatever its grants say; Codex F3).
DO $$
DECLARE m record;
BEGIN
  BEGIN
    CREATE ROLE zeus_app LOGIN;
  EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; -- created earlier; a concurrent create fails on the name index instead (P1-65)
  END;
  IF (SELECT rolsuper OR rolreplication OR rolbypassrls FROM pg_roles WHERE rolname = 'zeus_app') THEN
    ALTER ROLE zeus_app NOSUPERUSER NOREPLICATION NOBYPASSRLS; -- needs a superuser; fails loudly otherwise
  END IF;
  -- Only when something differs: this one row is shared by every database on the cluster, and two runs updating it at once abort with
  -- "tuple concurrently updated" (P1-65).
  IF (SELECT NOT rolcanlogin OR rolcreatedb OR rolcreaterole OR rolinherit FROM pg_roles WHERE rolname = 'zeus_app') THEN
    ALTER ROLE zeus_app LOGIN NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
  FOR m IN SELECT g.rolname FROM pg_auth_members a JOIN pg_roles g ON g.oid = a.roleid JOIN pg_roles u ON u.oid = a.member
    WHERE u.rolname = 'zeus_app' LOOP
    EXECUTE format('REVOKE %I FROM zeus_app', m.rolname);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_database d JOIN pg_roles r ON r.oid = d.datdba WHERE d.datname = current_database() AND r.rolname = 'zeus_app') THEN
    RAISE EXCEPTION 'zeus_app owns the database; reassign it to the owner first (ALTER DATABASE ... OWNER TO ...)';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_namespace n JOIN pg_roles r ON r.oid = n.nspowner WHERE n.nspname = 'public' AND r.rolname = 'zeus_app') THEN
    RAISE EXCEPTION 'zeus_app owns schema public; reassign it to the owner first (ALTER SCHEMA public OWNER TO ...)';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_roles r ON r.oid = c.relowner
    WHERE n.nspname = 'public' AND r.rolname = 'zeus_app') THEN
    RAISE EXCEPTION 'zeus_app owns objects in schema public; reassign them to the owner first';
  END IF;
END $$;

-- Schema: USAGE only. Nobody but the owner creates objects in public.
REVOKE ALL ON SCHEMA public FROM zeus_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO zeus_app;

-- Start from nothing (table revokes include column privileges).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM zeus_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM zeus_app;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM zeus_app;

-- The exact list, one table per line. Before the first migration (no _prisma_migrations) a
-- missing object is skipped; after it, a missing object stops the script.
DO $$
DECLARE
  migrated boolean := to_regclass('public._prisma_migrations') IS NOT NULL;
  g text[];
  fn text;
BEGIN
  IF to_regprocedure('public.publish_catalog(text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION publish_catalog(text, text, text, text) FROM PUBLIC;
  ELSIF migrated THEN
    RAISE EXCEPTION 'publish_catalog(text, text, text, text) is missing: run this after prisma migrate deploy completes';
  END IF;
  -- P1-29: the one audited path that deletes a booking (SECURITY DEFINER; zeus_app has no DELETE).
  IF to_regprocedure('public.delete_booking(text, text, integer, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION delete_booking(text, text, integer, text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION delete_booking(text, text, integer, text) TO zeus_app;
  ELSIF migrated THEN
    RAISE EXCEPTION 'delete_booking(text, text, integer, text) is missing: run this after prisma migrate deploy completes';
  END IF;
  -- User Management delete (20261125010000_user_delete). A database migrated only to an older release skips it;
  -- once that migration is recorded, a missing function stops the script like every other entry.
  IF to_regprocedure('public.admin_user_delete(text, text, integer, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION admin_user_delete(text, text, integer, text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION admin_user_delete(text, text, integer, text) TO zeus_app;
  ELSIF migrated THEN
    IF EXISTS(SELECT 1 FROM public._prisma_migrations WHERE migration_name = '20261125010000_user_delete' AND rolled_back_at IS NULL) THEN
      RAISE EXCEPTION 'admin_user_delete(text, text, integer, text) is missing: run this after prisma migrate deploy completes';
    END IF;
  END IF;
  -- P1-37: the ADMIN writes of the Team and Commissions screens. Each is SECURITY DEFINER, re-checks an active
  -- ADMIN or MANAGER actor and writes its audit row itself; zeus_app has no write privilege on staff or on the
  -- commission tables. The internal functions (accrual, consistency check, trigger functions, commission_split,
  -- admin_assert_actor) are executable by nobody but their owner.
  FOREACH fn IN ARRAY ARRAY[
    'admin_team_list(text)', 'admin_staff_create(text, text, text, text, integer)',
    'admin_staff_update(text, text, text, text, text, text, integer, integer)', 'admin_staff_set_active(text, text, boolean, integer)',
    'admin_staff_remove(text, text, integer)', 'admin_commission_default_set(text, integer, integer)',
    'admin_commission_paid_set(text, text[], boolean)', 'admin_commission_repair(text)',
    'admin_commission_adjust(text, text, text, bigint, text)', 'commission_earns_on(public."ServiceKind")',
    -- P1-38 Supplies: the five ADMIN writers. The history check and the trigger functions are executable by nobody but their owner.
    'admin_supply_create(text, text, text, text, text, integer, integer, bigint)', 'admin_supply_update(text, text, integer, text, text, boolean, text, integer, integer)',
    'admin_supply_stock(text, text, text, integer, text, bigint, integer, text)', 'admin_supply_remove(text, text, integer)', 'admin_supply_restore(text, text, integer)',
    -- P1-62 bay containers: the four ADMIN writers. The helpers and trigger functions are executable by nobody but their owner.
    'admin_container_create(text, text, text, text[])', 'admin_container_update(text, text, timestamptz, text, text[], boolean)',
    'admin_container_remove(text, text, timestamptz)', 'admin_bay_move(text, text, text, timestamptz)',
    -- P1-64 Staff profiles: staff_profiles itself gets nothing at all, every read and write is one of these. guard_removed_staff() is executable by nobody but its owner.
    'admin_team_list_v2(text)', 'admin_staff_create_v2(text, text, text, text, text, integer)', 'admin_staff_profile_get(text, text)',
    'admin_staff_profile_set(text, text, integer, text, text, text, text, date, date, text, text, text)', 'admin_staff_remove_v2(text, text, integer)',
    -- P1-39 Expenses: the six ADMIN writers. The trigger functions are executable by nobody but their owner.
    'admin_expense_create(text, text, date, text, bigint, text, text)', 'admin_expense_update(text, text, integer, date, text, bigint, text, text)',
    'admin_expense_void(text, text, integer, text)', 'admin_expense_restore(text, text, integer)', 'admin_category_create(text, text, text)', 'admin_category_update(text, text, integer, text, boolean)',
    -- P1-42 Settings: the one ADMIN writer. The trigger functions are executable by nobody but their owner.
    'admin_shop_settings_set(text, integer, boolean, text, boolean)', 'admin_shop_email_set(text, integer, text, boolean)',
    -- P1-41 User Management: the writers/readers.
    'admin_user_list(text)', 'admin_user_get(text, text)', 'admin_user_create(text, text, text, text, text, text, text)',
    'admin_user_update(text, text, text, text, text, boolean, integer)',
    'admin_user_reset_password(text, text, text)', 'auth_user_change_password(text, text, text)',
    -- P1-41b: Edit booking details
    'admin_booking_update_details(text, text, text, text, text, text, text, text, integer)',
    'admin_booking_update_details(text, text, text, text, text, text, text, text, bigint)',
    -- P1-41e: Service catalog management
    'admin_user_update(text, text, text, text, text, boolean, bigint)',
    'admin_service_list(text)', 'admin_service_update(text, text, text, text, text, jsonb)',
    'admin_service_create(text, text, text, text, text, text, jsonb)', 'admin_service_toggle_active(text, text, boolean)',
    -- Pick-up prices (20261114000000) and the per-booking commission recalculation (20261115000000).
    'admin_service_set_pickup_prices(text, text, jsonb)', 'admin_commission_recalculate(text, text)',
    -- The service writers with the commission argument (20261112090000), which replaced the forms above.
    'admin_service_update(text, text, text, text, text, jsonb, integer)', 'admin_service_create(text, text, text, text, text, text, jsonb, integer)',
    -- Commission per car size (20261118000000).
    'admin_service_set_size_commissions(text, text, text, jsonb)', 'commission_line_eligible(text, text)',
    -- Weekly payroll (20261112080000; P1-71): the two ADMIN writers. staff_payroll_adjustments is read only (below).
    'admin_payroll_save_adjustment(text, text, date, integer, bigint, text)', 'admin_payroll_set_paid(text, text, date, boolean)'
  ] LOOP
    IF to_regprocedure('public.' || fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO zeus_app', fn);
    ELSIF migrated THEN
      RAISE EXCEPTION '% is missing: run this after prisma migrate deploy completes', fn;
    END IF;
  END LOOP;
  -- Optional during staged upgrades: the service-delete migration may not have run yet.
  -- The migration grants this too when zeus_app already exists.
  IF to_regprocedure('public.admin_service_delete(text,text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.admin_service_delete(text,text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.admin_service_delete(text,text) TO zeus_app;
  END IF;
  -- Service photos and long descriptions (20261130000000_service_photos): read on the photos (the customer pages show them) and the
  -- five ADMIN writers. service_media_audit_events, the text rule and the trigger functions get nothing. A database migrated only to an
  -- older release skips this; once that migration is recorded, anything missing stops the script like every other entry.
  IF to_regclass('public.service_photos') IS NOT NULL THEN
    GRANT SELECT ON public.service_photos TO zeus_app;
    FOREACH fn IN ARRAY ARRAY[
      'admin_service_photo_add(text, text, text, text, text, integer, integer, text, bytea)', 'admin_service_photo_remove(text, text)',
      'admin_service_photo_caption(text, text, text)', 'admin_service_gallery_order(text, text, text[])', 'admin_service_set_long_description(text, text, text)'
    ] LOOP
      IF to_regprocedure('public.' || fn) IS NULL THEN RAISE EXCEPTION '% is missing: run this after prisma migrate deploy completes', fn; END IF;
      EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO zeus_app', fn);
    END LOOP;
  ELSIF migrated THEN
    -- Nested: on an empty database _prisma_migrations does not exist, so it must not be read.
    IF EXISTS(SELECT 1 FROM public._prisma_migrations WHERE migration_name = '20261130000000_service_photos' AND rolled_back_at IS NULL) THEN
      RAISE EXCEPTION 'table service_photos is missing: run this after prisma migrate deploy completes';
    END IF;
  END IF;
  -- Service time label (20261208020000_service_duration_label): one ADMIN writer.
  IF to_regprocedure('public.admin_service_set_duration_label(text,text,text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.admin_service_set_duration_label(text, text, text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.admin_service_set_duration_label(text, text, text) TO zeus_app;
  END IF;
  IF to_regclass('public.site_reviews') IS NOT NULL THEN
    GRANT SELECT ON public.site_reviews TO zeus_app;
    GRANT EXECUTE ON FUNCTION public.admin_set_site_review(text, text, text, text) TO zeus_app;
  END IF;

  IF to_regprocedure('public.admin_change_site_review(text,text,uuid,text,text,text)') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION public.admin_change_site_review(text, text, uuid, text, text, text) TO zeus_app;
  END IF;

  IF to_regclass('public.website_copy') IS NOT NULL THEN
    GRANT SELECT ON public.website_copy TO zeus_app;
    GRANT EXECUTE ON FUNCTION public.admin_set_website_copy(text, jsonb) TO zeus_app;
  END IF;

  -- Website media (20261205000000_site_media): read on the uploads and their bytes (the public pages show them) and the seven ADMIN
  -- writers. site_media_audit_events, the parts check and the trigger functions get nothing. Same staged-upgrade rule as above.
  IF to_regclass('public.site_media') IS NOT NULL THEN
    GRANT SELECT ON public.site_media, public.site_media_parts TO zeus_app;
    FOREACH fn IN ARRAY ARRAY[
      'admin_site_media_begin(text, text, text, text, integer, integer, integer, integer, text, text, text, jsonb)',
      'admin_site_media_put_part(text, text, text, integer, bytea)', 'admin_site_media_copy_original(text, text, text)',
      'admin_site_media_publish(text, text)', 'admin_site_media_remove(text, text)', 'admin_site_media_meta(text, text, text, text)',
      'admin_site_media_order(text, text, text[])'
    ] LOOP
      IF to_regprocedure('public.' || fn) IS NULL THEN RAISE EXCEPTION '% is missing: run this after prisma migrate deploy completes', fn; END IF;
      EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO zeus_app', fn);
    END LOOP;
  ELSIF migrated THEN
    IF EXISTS(SELECT 1 FROM public._prisma_migrations WHERE migration_name = '20261205000000_site_media' AND rolled_back_at IS NULL) THEN
      RAISE EXCEPTION 'table site_media is missing: run this after prisma migrate deploy completes';
    END IF;
  END IF;
  FOREACH g SLICE 1 IN ARRAY ARRAY[
    -- Catalog and schedule: read (schedule writes follow).
    ['catalog_releases', 'SELECT'], ['catalog_head', 'SELECT'], ['catalog_service_versions', 'SELECT'],
    ['service_size_offers', 'SELECT'], ['service_work_plans', 'SELECT'], ['add_on_compatibility', 'SELECT'],
    ['vehicle_categories', 'SELECT'], ['services', 'SELECT'], ['schedule_configs', 'SELECT'], ['time_slots', 'SELECT'],
    ['blocked_dates', 'SELECT'], ['bay_type_queues', 'SELECT'],

    -- Opening hours and closed days (P1-20, ADMIN): slots are never deleted, closed dates are
    -- added and removed, the schedule start is only inserted. Live delta: p1-20-schedule-grants.sql.
    ['time_slots', 'INSERT'], ['time_slots', 'UPDATE ("startTime", "endTime", "isActive")'],
    ['blocked_dates', 'INSERT, DELETE'], ['schedule_configs', 'INSERT'],

    -- Queues, caps and bays (ADMIN settings).
    ['booking_queues', 'SELECT'],
    ['booking_queues', 'UPDATE ("dailyCap", revision, "updatedAt", "updatedByStaffId")'],
    ['queue_cap_overrides', 'SELECT, INSERT, DELETE'],
    ['queue_cap_overrides', 'UPDATE ("dailyCap", revision, "updatedAt", "updatedByStaffId")'],
    ['bays', 'SELECT, INSERT'],
    ['bays', 'UPDATE (name, "nameKey", "sortOrder", "isActive", "updatedAt", "bayType")'],

    -- Bookings: customer create inserts; staff mutations change only status, day, queue and
    -- position. The receipt, customer fields and snapshots are never updated.
    ['bookings', 'SELECT, INSERT'],
    ['bookings', 'UPDATE (status, "terminalAt", "cancellationKind", "bookingDate", "startsAt", "endsAt", "queueCode", "queuePosition", revision, "updatedAt", "depositStatus")'],
    ['booking_line_items', 'SELECT, INSERT'],
    ['booking_line_items', 'UPDATE ("workStatus", "workStatusChangedAt", "staffPriceCentavos", "staffPriceSetAt", "staffPriceSetByStaffId", "removedAt", "removedByStaffId")'],

    -- Bay board: assignments, occupancy and assigned workers.
    ['booking_bay_assignments', 'SELECT, INSERT, DELETE'],
    ['booking_bay_assignments', 'UPDATE ("bayId", "assignedAt", "assignedByStaffId")'],
    ['bay_occupancies', 'SELECT, INSERT, DELETE'], ['booking_worker_assignments', 'SELECT, INSERT, DELETE'],

    -- Audit trail: SELECT and INSERT only (S-06). The owner-owned triggers reject UPDATE, DELETE
    -- and TRUNCATE as well.
    ['booking_audit_events', 'SELECT, INSERT'],

    -- Customer create ledger and its single-use challenge record: append only.
    ['booking_operations', 'SELECT, INSERT'], ['booking_turnstile_uses', 'SELECT, INSERT'],
    ['booking_management_grants', 'SELECT, INSERT'], ['booking_management_sessions', 'SELECT, INSERT'],
    ['booking_notification_outbox', 'SELECT, INSERT'],
    ['booking_management_grants', 'UPDATE ("revokedAt")'], ['booking_management_sessions', 'UPDATE ("revokedAt")'],
    ['booking_notification_outbox', 'UPDATE (state, attempts, "nextAttemptAt", "sentAt")'],

    -- Deposit proofs (P1-18): customers insert, staff read, the shop-email drain moves only the
    -- delivery state. The image is never updated or deleted by the app.
    ['booking_deposit_proofs', 'SELECT, INSERT'],
    ['booking_deposit_proofs', 'UPDATE ("notifyState", "notifyAttempts", "notifyNextAttemptAt", "notifySentAt")'],

    -- Commissions (P1-37): read only. Every write is an owner-run function or the accrual trigger.
    ['commission_settings', 'SELECT'], ['commission_accruals', 'SELECT'], ['commission_entries', 'SELECT'], ['commission_adjustments', 'SELECT'],
    -- Supplies (P1-38): read only. Every write is an owner-run function; supply_audit_events gets nothing at all.
    ['supply_items', 'SELECT'], ['supply_movements', 'SELECT'],
    -- Bay containers (P1-62): read only. bay_container_audit_events gets nothing at all, and bays gains no column privilege (a bay moves only through admin_bay_move).
    ['bay_containers', 'SELECT'],
    -- Expenses (P1-39): read only. Every write is an owner-run function.
    ['expense_categories', 'SELECT'], ['expenses', 'SELECT'], ['expense_events', 'SELECT'], ['expense_category_events', 'SELECT'],
    -- Settings (P1-42): read only. The one write is an owner-run function; shop_settings_audit_events gets nothing at all.
    ['shop_settings', 'SELECT'],
    -- Weekly payroll (P1-71): read only. Every write is admin_payroll_save_adjustment or admin_payroll_set_paid.
    ['staff_payroll_adjustments', 'SELECT'],

    -- Staff sign-in and sessions. Staff rows and passwords are set by the operator CLI with the
    -- owner URL, never by the app; the app reads no staff phone numbers (ADR-003). User management
    -- reads phone, revision and the dates through its SECURITY DEFINER functions (P1-71).
    ['staff', 'SELECT (id, email, name, role, "isActive")'],
    ['staff_credentials', 'SELECT'],
    ['staff_credentials', 'UPDATE ("passwordHash", "failedLoginCount", "lockedUntil", "updatedAt")'],
    ['staff_sessions', 'SELECT, INSERT'],
    ['staff_sessions', 'UPDATE ("revokedAt", "revokedReason", "lastSeenAt", "idleExpiresAt")']
  ] LOOP
    IF to_regclass(format('public.%I', g[1])) IS NOT NULL THEN
      EXECUTE format('GRANT %s ON public.%I TO zeus_app', g[2], g[1]);
    ELSIF migrated THEN
      RAISE EXCEPTION 'table % is missing: run this after prisma migrate deploy completes', g[1];
    END IF;
  END LOOP;
END $$;

-- Service costs are optional on historical schemas used by migration repair tooling.
DO $$ BEGIN
  IF to_regclass('public.service_cost_snapshots') IS NOT NULL THEN
    GRANT SELECT ON public.expense_rows TO zeus_app;
    GRANT EXECUTE ON FUNCTION public.admin_service_set_expense_deduction(text,text,integer) TO zeus_app;
  END IF;
END $$;

DO $$ BEGIN
  IF to_regprocedure('public.admin_service_set_size_deductions(text,text,jsonb)') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION public.admin_service_set_size_deductions(text,text,jsonb) TO zeus_app;
  END IF;
END $$;

DO $$ BEGIN
  IF to_regprocedure('public.admin_booking_deduction_correct(text,text,text,integer,text)') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION public.admin_booking_deduction_correct(text,text,text,integer,text) TO zeus_app;
  END IF;
END $$;

-- No privileges at all: _prisma_migrations, catalog_publishers, catalog_publication_events,
-- catalog_hold_segments, booking_assignments, slot_capacity_overrides, commission_payouts,
-- inventory_items, inventory_transactions, service_recipes, booking_delete_tokens (P1-29, written only
-- by delete_booking()), admin_audit_events (P1-37, written only by the admin functions and the accrual
-- trigger), user_audit_events (P1-41, written only by user management functions), staff_profiles (P1-64, read and written only by the admin functions), service_media_audit_events (written only by the
-- service photo functions), site_media_audit_events (written only by the site media functions), and EXECUTE on publish_catalog.

-- Owner default privileges for future tables (S-06). Each migration that adds a table revokes
-- these and grants its exact list; this script, run after it, is the final word.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO zeus_app;

COMMIT;
