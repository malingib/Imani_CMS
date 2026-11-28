-- REPAIR THE PRODUCTION MIGRATION LEDGER (review before running)
--
-- Problem: 10 migrations were applied to production with ledger versions that
-- do not match the versions in the repo filenames. Supabase CLI decides what
-- is pending by version, so `supabase db push` would replay those 10 (plus the
-- 7 genuinely new ones) against production.
--
-- This script only rewrites ledger version numbers. It does not create, alter,
-- or drop any application object. Run it in a transaction-capable SQL console
-- against the production project. The 7 new migrations are deliberately left
-- unrecorded so the next `db push` applies exactly those.

BEGIN;

-- 0. Snapshot for rollback.
CREATE TABLE IF NOT EXISTS public._migration_ledger_backup_20261123 AS
SELECT * FROM supabase_migrations.schema_migrations;

-- 1. Align the 10 renamed migrations with their repo filenames.
UPDATE supabase_migrations.schema_migrations
SET version = '20261114000000'
WHERE version = '20261114013430' AND name = 'church_settings_persistence';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120183000'
WHERE version = '20261120184818' AND name = 'gemini_authenticated_rate_limits';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120183500'
WHERE version = '20261120184937' AND name = 'finance_precision_and_hot_path_indexes';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120184000'
WHERE version = '20261120184939' AND name = 'password_reset_rate_limits';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120184500'
WHERE version = '20261120184941' AND name = 'fk_indexes_and_rls_policy_initplans';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120185000'
WHERE version = '20261120184943' AND name = 'staff_readonly_module_access';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120185500'
WHERE version = '20261120184945' AND name = 'current_role_authorization_and_session_revocation';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120190000'
WHERE version = '20261120184947' AND name = 'rls_policy_consolidation';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120190500'
WHERE version = '20261120185105' AND name = 'complete_remaining_fk_indexes';

UPDATE supabase_migrations.schema_migrations
SET version = '20261120191000'
WHERE version = '20261120185206' AND name = 'enforce_staff_readonly_rls_scope';

-- 2. Guard: no duplicate versions, no version left behind, count unchanged.
DO $$
DECLARE
  v_dupes   integer;
  v_count   integer;
BEGIN
  SELECT count(*) INTO v_dupes
  FROM (SELECT version FROM supabase_migrations.schema_migrations GROUP BY version HAVING count(*) > 1) d;

  IF v_dupes > 0 THEN
    RAISE EXCEPTION 'ledger has % duplicate version(s); aborting', v_dupes;
  END IF;

  SELECT count(*) INTO v_count FROM supabase_migrations.schema_migrations;
  IF v_count <> 48 THEN
    RAISE EXCEPTION 'expected 48 ledger rows, found %; aborting', v_count;
  END IF;
END
$$;

COMMIT;

-- 3. Verification (read-only). Must return exactly these 7 rows:
--    20260908190000_member_counts_helper
--    20261121000000_reconcile_schema_drift
--    20261122000000_add_missing_indexes
--    20261122000001_add_foreign_key_constraints
--    20261122000002_data_quality_cleanup
--    20261122000003_enhanced_security_policies
--    20261122000004_restore_security_invoker_views
-- SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 10;

-- ROLLBACK (only if the push has not happened):
-- BEGIN;
-- TRUNCATE supabase_migrations.schema_migrations;
-- INSERT INTO supabase_migrations.schema_migrations SELECT * FROM public._migration_ledger_backup_20261123;
-- COMMIT;
