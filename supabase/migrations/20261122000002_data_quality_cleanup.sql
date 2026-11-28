-- Fix data quality issues.
--
-- Idempotent throughout: every constraint is added only when it is missing,
-- the trigger is recreated rather than duplicated, and the two views are owned
-- by 20261122000004_restore_security_invoker_views.sql so that the
-- security_invoker flag is never silently dropped by CREATE OR REPLACE VIEW.

-- Fix orphaned transactions (set member_id to NULL for consistency)
UPDATE transactions
SET member_id = NULL
WHERE member_id IS NOT NULL
AND NOT EXISTS (
  SELECT 1 FROM members m
  WHERE m.id = transactions.member_id
  AND m.church_id = transactions.church_id
);

-- members.join_date is declared as text in 00001_domain_tables.sql but is a
-- date in production. The conversion lives in
-- 20261121000000_reconcile_schema_drift.sql, which runs before this file.

-- Add check constraint for valid member status
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_member_status'
  ) THEN
    ALTER TABLE members
    ADD CONSTRAINT chk_member_status
    CHECK (status IN ('Active', 'Inactive', 'Visitor', 'Youth', 'Deceased', 'Archived'));
  END IF;
END
$$;

-- Add check constraint for valid transaction amounts.
-- The application already rejects negative amounts in TransactionFormSchema,
-- so this mirrors existing client-side behaviour.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_transaction_amount'
  ) THEN
    ALTER TABLE transactions
    ADD CONSTRAINT chk_transaction_amount
    CHECK (amount > 0);
  END IF;
END
$$;

-- Add check constraint for valid dates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_member_dates'
  ) THEN
    ALTER TABLE members
    ADD CONSTRAINT chk_member_dates
    CHECK (join_date IS NULL OR join_date <= CURRENT_DATE);
  END IF;
END
$$;

-- Add uniqueness constraint for email per church
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_members_church_email'
  ) THEN
    ALTER TABLE members
    ADD CONSTRAINT uq_members_church_email
    UNIQUE (church_id, email);
  END IF;
END
$$;

-- Add uniqueness constraint for phone per church
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_members_church_phone'
  ) THEN
    ALTER TABLE members
    ADD CONSTRAINT uq_members_church_phone
    UNIQUE (church_id, phone);
  END IF;
END
$$;

-- Add audit trigger for member changes.
-- SECURITY DEFINER with a pinned search_path so the audit write cannot be
-- blocked by row level security on audit_logs and cannot be hijacked through
-- an unqualified object name.
CREATE OR REPLACE FUNCTION public.audit_member_changes()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.audit_logs (
    user_id,
    user_name,
    action,
    module,
    timestamp,
    severity,
    metadata,
    church_id
  ) VALUES (
    auth.uid(),
    auth.jwt() ->> 'email',
    TG_OP,
    'members',
    NOW(),
    'INFO',
    jsonb_build_object(
      'record_id', NEW.id,
      'changes', jsonb_build_object(
        'old', CASE WHEN TG_OP = 'UPDATE' THEN jsonb_build_object(
          'first_name', OLD.first_name,
          'last_name', OLD.last_name,
          'email', OLD.email,
          'phone', OLD.phone,
          'status', OLD.status
        ) ELSE NULL END,
        'new', CASE WHEN TG_OP = 'UPDATE' THEN jsonb_build_object(
          'first_name', NEW.first_name,
          'last_name', NEW.last_name,
          'email', NEW.email,
          'phone', NEW.phone,
          'status', NEW.status
        ) WHEN TG_OP = 'INSERT' THEN jsonb_build_object(
          'first_name', NEW.first_name,
          'last_name', NEW.last_name,
          'email', NEW.email,
          'phone', NEW.phone,
          'status', NEW.status
        ) ELSE NULL END
      )
    ),
    NEW.church_id
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public;

-- Enable audit trigger for members
DROP TRIGGER IF EXISTS audit_member_changes ON public.members;
CREATE TRIGGER audit_member_changes
AFTER INSERT OR UPDATE ON public.members
FOR EACH ROW EXECUTE FUNCTION public.audit_member_changes();

-- Add cleanup procedure for old data.
-- SECURITY DEFINER because it hard deletes rows, with an explicit
-- authorisation check so it can never target another tenant.
CREATE OR REPLACE PROCEDURE public.cleanup_old_data(
  church_id_param UUID,
  retention_days INT DEFAULT 365
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF public.app_role() <> 'SUPER_ADMIN'
     AND NOT (SELECT public.has_church_role(church_id_param, ARRAY['ADMIN']::text[])) THEN
    RAISE EXCEPTION 'not authorised to clean up data for this church';
  END IF;

  -- Delete old soft-deleted records
  DELETE FROM public.members
  WHERE church_id = church_id_param
  AND deleted_at < NOW() - INTERVAL '1 day' * retention_days;

  -- Delete old audit logs (keep last 2 years)
  DELETE FROM public.audit_logs
  WHERE church_id = church_id_param
  AND timestamp < NOW() - INTERVAL '1 day' * 730;

  -- Delete old transactions (keep last 5 years)
  DELETE FROM public.transactions
  WHERE church_id = church_id_param
  AND date < NOW() - INTERVAL '1 day' * 1825;

  RAISE NOTICE 'Cleanup completed for church %', church_id_param;
END;
$$;

-- Add function to get financial summary.
-- SECURITY INVOKER so row level security keeps the result tenant scoped.
-- to_char() returns text, so the OUT column must be text (varchar made the
-- runtime fail with "structure of query does not match function result type").
-- A return-type change cannot be done with CREATE OR REPLACE, so drop first.
DROP FUNCTION IF EXISTS public.get_church_financial_summary(uuid);
CREATE OR REPLACE FUNCTION public.get_church_financial_summary(
  church_id_param UUID
)
RETURNS TABLE (
  total_income NUMERIC,
  total_expenses NUMERIC,
  net_position NUMERIC,
  month TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN t.category = 'Income' THEN t.amount ELSE 0 END), 0)::numeric,
    COALESCE(SUM(CASE WHEN t.category = 'Expense' THEN t.amount ELSE 0 END), 0)::numeric,
    COALESCE(SUM(CASE WHEN t.category = 'Income' THEN t.amount
                      WHEN t.category = 'Expense' THEN -t.amount
                      ELSE 0 END), 0)::numeric,
    to_char(t.date, 'YYYY-MM')::text
  FROM public.transactions t
  WHERE t.church_id = church_id_param
    AND t.date >= now() - interval '1 year'
  GROUP BY to_char(t.date, 'YYYY-MM')
  ORDER BY to_char(t.date, 'YYYY-MM');
END;
$$ LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public;

-- Member statistics. Aggregate the groupings in subqueries: nesting
-- count(*) inside jsonb_object_agg() is invalid SQL and made the previous
-- definition fail at first call.
CREATE OR REPLACE FUNCTION public.get_church_member_stats(
  church_id_param UUID
)
RETURNS TABLE (
  total_members INTEGER,
  active_members INTEGER,
  new_this_month INTEGER,
  by_status JSONB,
  by_gender JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    (SELECT count(*)::int FROM public.members m WHERE m.church_id = church_id_param),
    (SELECT count(*)::int FROM public.members m
      WHERE m.church_id = church_id_param AND m.status = 'Active'),
    (SELECT count(*)::int FROM public.members m
      WHERE m.church_id = church_id_param AND m.created_at >= now() - interval '1 month'),
    (SELECT coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
       FROM (SELECT m.status::text AS status, count(*) AS n
               FROM public.members m
              WHERE m.church_id = church_id_param
              GROUP BY m.status) s),
    (SELECT coalesce(jsonb_object_agg(g.gender, g.n), '{}'::jsonb)
       FROM (SELECT coalesce(m.gender, 'Unknown') AS gender, count(*) AS n
               FROM public.members m
              WHERE m.church_id = church_id_param
              GROUP BY 1) g);
END;
$$ LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public;
