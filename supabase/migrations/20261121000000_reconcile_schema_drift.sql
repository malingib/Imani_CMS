-- Reconcile the replayed schema with the live production schema.
--
-- A database rebuilt from this migration chain does not match production:
--
--   * date and timestamp columns are declared as text in 00001_domain_tables.sql
--     but are date / timestamptz in production, so date comparisons, range
--     filters and the CHECK constraints added in 20261122000002 would all be
--     operating on text;
--   * the legacy tenant_id column introduced by 00002_multi_tenant.sql is
--     still present on every tenant table, while production dropped it;
--   * members.age is present in the chain but not in production, which stores
--     birthday and join_date instead;
--   * audit_logs.created_at is missing from the chain;
--   * platform_settings.created_at is present in the chain but not in
--     production.
--
-- Every statement below is guarded, so this migration is a no-op against a
-- database that is already reconciled.

-- The active_members and active_transactions views select * from their base
-- tables, which blocks a type change on those tables. Drop them first; they
-- are recreated with their canonical definitions further down this file and
-- again by 20261122000004_restore_security_invoker_views.sql.
DROP VIEW IF EXISTS public.active_members;
DROP VIEW IF EXISTS public.active_transactions;
-- member_attendance_summary reads church_events.date, so it also blocks the
-- text -> date conversion.
DROP VIEW IF EXISTS public.member_attendance_summary;

-- ---------------------------------------------------------------------------
-- 1. date and timestamp columns declared as text
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  r         record;
  v_type    text;
  v_invalid integer;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('audit_logs',           'timestamp'),
      ('activities',           'timestamp'),
      ('church_events',        'date'),
      ('church_events',        'rsvp_deadline'),
      ('communications',       'date'),
      ('communications',       'scheduled_for'),
      ('members',              'join_date'),
      ('members',              'birthday'),
      ('recurring_expenses',   'next_date'),
      ('sermons',              'date'),
      ('transactions',         'date')
    ) AS v(tbl, col)
  LOOP
    EXECUTE format(
      'SELECT format_type(atttypid, atttypmod) FROM pg_attribute
        WHERE attrelid = %L::regclass AND attname = %L AND NOT attisdropped',
      'public.' || r.tbl, r.col
    ) INTO v_type;

    CONTINUE WHEN v_type IS DISTINCT FROM 'text';

    -- Refuse to convert a column that holds values that are not dates.
    EXECUTE format(
      'SELECT count(*) FROM public.%I
        WHERE %I IS NOT NULL AND btrim(%I) <> %L
          AND btrim(%I) !~ %L',
      r.tbl, r.col, r.col, '', r.col,
      '^[0-9]{4}-[0-9]{2}-[0-9]{2}([ T][0-9]{2}:[0-9]{2}(:[0-9]{2})?)?$'
    ) INTO v_invalid;

    IF v_invalid > 0 THEN
      RAISE EXCEPTION 'public.%.% holds %s value(s) that are not ISO dates; remediate before applying this migration',
        r.tbl, r.col, v_invalid;
    END IF;

    EXECUTE format(
      'ALTER TABLE public.%I ALTER COLUMN %I TYPE %s USING NULLIF(btrim(%I), %L)::%s',
      r.tbl, r.col,
      CASE WHEN r.col IN ('timestamp', 'rsvp_deadline', 'scheduled_for')
           THEN 'timestamptz' ELSE 'date' END,
      r.col, '',
      CASE WHEN r.col IN ('timestamp', 'rsvp_deadline', 'scheduled_for')
           THEN 'timestamptz' ELSE 'date' END
    );

    RAISE NOTICE 'converted public.%.% from text to %', r.tbl, r.col,
      CASE WHEN r.col IN ('timestamp', 'rsvp_deadline', 'scheduled_for')
           THEN 'timestamptz' ELSE 'date' END;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 2. legacy tenant_id column
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT table_name FROM information_schema.columns
     WHERE table_schema = 'public' AND column_name = 'tenant_id'
  LOOP
    EXECUTE format('ALTER TABLE public.%I DROP COLUMN tenant_id', r.table_name);
    RAISE NOTICE 'dropped legacy column public.%.tenant_id', r.table_name;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 3. columns that production does not carry
-- ---------------------------------------------------------------------------
ALTER TABLE public.members DROP COLUMN IF EXISTS age;
ALTER TABLE public.platform_settings DROP COLUMN IF EXISTS created_at;

-- ---------------------------------------------------------------------------
-- 4. columns that production carries but the chain does not
-- ---------------------------------------------------------------------------
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

-- ---------------------------------------------------------------------------
-- 5. restore the canonical views
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.active_members
WITH (security_invoker = true)
AS
SELECT * FROM public.members WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW public.active_transactions
WITH (security_invoker = true)
AS
SELECT id, member_id, member_name, amount, type, payment_method, date,
       reference, category, notes, phone_number, source, created_at,
       updated_at, church_id, deleted_at
FROM public.transactions
WHERE deleted_at IS NULL;

GRANT ALL ON public.active_members TO anon, authenticated, service_role;
GRANT ALL ON public.active_transactions TO anon, authenticated, service_role;

CREATE OR REPLACE VIEW public.member_attendance_summary
WITH (security_invoker = true)
AS
SELECT m.church_id,
       m.id AS member_id,
       count(ea.event_id)::integer AS attended_events,
       count(DISTINCT ce.id)::integer AS tracked_events,
       CASE
         WHEN count(DISTINCT ce.id) = 0 THEN 0::numeric
         ELSE round(count(ea.event_id)::numeric / count(DISTINCT ce.id)::numeric * 100::numeric, 1)
       END AS attendance_rate,
       max(ce.date) AS last_attendance_date
FROM public.members m
LEFT JOIN public.church_events ce ON ce.church_id = m.church_id
LEFT JOIN public.event_attendance ea
       ON ea.church_id = m.church_id AND ea.member_id = m.id AND ea.event_id = ce.id
GROUP BY m.church_id, m.id;

GRANT SELECT ON public.member_attendance_summary TO authenticated, service_role;
