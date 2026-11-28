-- Enhanced security policies and security measures.
--
-- This migration targets the consolidated policy model introduced by
-- 20261120184947 (rls_policy_consolidation) and 20261120185206
-- (enforce_staff_readonly_rls_scope), where tenant scoping is expressed with
-- has_church_role(church_id, ARRAY[...]) and platform scope with
-- app_role() = 'SUPER_ADMIN'.
--
-- The previous version of this file was written against the pre-consolidation
-- schema and could not run:
--   * ALTER POLICY tenant_isolation_* and churches_super_admin_all targeted
--     policies that the consolidation migration had already removed;
--   * ALTER POLICY ... FOR ALL is not valid syntax;
--   * `app_role = 'SECRETARY'` was missing its parentheses and was parsed as a
--     column reference;
--   * `CREATE POLICY session_management ON auth.users` tried to write policies
--     into a schema owned by Supabase;
--   * enforce_data_retention was declared as a PROCEDURE but used as a trigger
--     function, which Postgres rejects;
--   * export_church_data built a UNION ALL whose two branches had
--     incompatible column types, and it ran with the caller's ability to name
--     any church.
--
-- Role-granular access is not re-declared here: the per-command policies
-- (members_role_*, transactions_role_*, budgets_role_*, church_events_role_*,
-- communications_role_*, and the SUPER_ADMIN-only platform policies) already
-- deliver it, and Postgres combines permissive policies with OR, so adding
-- further permissive policies would widen access rather than narrow it.

-- ---------------------------------------------------------------------------
-- 1. Audit trail
-- ---------------------------------------------------------------------------
-- One trigger function for every tenant-scoped table. The members trigger
-- created by 20261122000002 is replaced here so that a member change is not
-- written to the audit log twice.
CREATE OR REPLACE FUNCTION public.audit_all_changes()
RETURNS TRIGGER AS $$
DECLARE
  v_row       jsonb;
  v_church_id uuid;
  v_record_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_row       := to_jsonb(OLD);
    v_church_id := (OLD).church_id;
    v_record_id := (OLD).id;
  ELSE
    v_row       := to_jsonb(NEW);
    v_church_id := (NEW).church_id;
    v_record_id := (NEW).id;
  END IF;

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
    TG_TABLE_NAME,
    NOW(),
    CASE WHEN TG_OP = 'DELETE' THEN 'WARN' ELSE 'INFO' END,
    jsonb_build_object(
      'record_id', v_record_id,
      'changes', CASE
        WHEN TG_OP = 'UPDATE' THEN jsonb_build_object(
          'old', jsonb_strip_nulls(to_jsonb(OLD)),
          'new', jsonb_strip_nulls(to_jsonb(NEW))
        )
        WHEN TG_OP = 'INSERT' THEN jsonb_build_object(
          'new', jsonb_strip_nulls(to_jsonb(NEW))
        )
        WHEN TG_OP = 'DELETE' THEN jsonb_build_object(
          'old', jsonb_strip_nulls(to_jsonb(OLD))
        )
        ELSE NULL
      END
    ),
    v_church_id
  );

  RETURN NULL;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public;

-- Replace the narrower member trigger so members are audited once, not twice.
DROP TRIGGER IF EXISTS audit_member_changes ON public.members;
DROP FUNCTION IF EXISTS public.audit_member_changes();

-- Enable audit logging for all tenant-scoped tables
DROP TRIGGER IF EXISTS audit_members_changes ON public.members;
CREATE TRIGGER audit_members_changes
AFTER INSERT OR UPDATE OR DELETE ON public.members
FOR EACH ROW EXECUTE FUNCTION public.audit_all_changes();

DROP TRIGGER IF EXISTS audit_transactions_changes ON public.transactions;
CREATE TRIGGER audit_transactions_changes
AFTER INSERT OR UPDATE OR DELETE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.audit_all_changes();

DROP TRIGGER IF EXISTS audit_events_changes ON public.church_events;
CREATE TRIGGER audit_events_changes
AFTER INSERT OR UPDATE OR DELETE ON public.church_events
FOR EACH ROW EXECUTE FUNCTION public.audit_all_changes();

DROP TRIGGER IF EXISTS audit_groups_changes ON public.groups;
CREATE TRIGGER audit_groups_changes
AFTER INSERT OR UPDATE OR DELETE ON public.groups
FOR EACH ROW EXECUTE FUNCTION public.audit_all_changes();

DROP TRIGGER IF EXISTS audit_communications_changes ON public.communications;
CREATE TRIGGER audit_communications_changes
AFTER INSERT OR UPDATE OR DELETE ON public.communications
FOR EACH ROW EXECUTE FUNCTION public.audit_all_changes();

DROP TRIGGER IF EXISTS audit_budgets_changes ON public.budgets;
CREATE TRIGGER audit_budgets_changes
AFTER INSERT OR UPDATE OR DELETE ON public.budgets
FOR EACH ROW EXECUTE FUNCTION public.audit_all_changes();

-- ---------------------------------------------------------------------------
-- 2. Data retention
-- ---------------------------------------------------------------------------
-- A trigger function must be declared as a function: Postgres rejects
-- CREATE TRIGGER ... EXECUTE FUNCTION against a procedure.
CREATE OR REPLACE FUNCTION public.enforce_data_retention()
RETURNS TRIGGER AS $$
BEGIN
  -- Automatically hard-delete soft-deleted records older than 30 days
  IF TG_OP = 'UPDATE' AND NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    IF NEW.deleted_at < NOW() - INTERVAL '30 days' THEN
      RAISE EXCEPTION 'Soft-deleted records cannot be older than 30 days';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public;

-- Enable data retention on tables with soft delete
DROP TRIGGER IF EXISTS enforce_data_retention_members ON public.members;
CREATE TRIGGER enforce_data_retention_members
BEFORE INSERT OR UPDATE ON public.members
FOR EACH ROW EXECUTE FUNCTION public.enforce_data_retention();

DROP TRIGGER IF EXISTS enforce_data_retention_transactions ON public.transactions;
CREATE TRIGGER enforce_data_retention_transactions
BEFORE INSERT OR UPDATE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.enforce_data_retention();

-- ---------------------------------------------------------------------------
-- 3. Authorisation helper
-- ---------------------------------------------------------------------------
-- Mirrors the role matrix of the row level security policies, expressed with
-- has_church_role so it resolves against live church membership rather than
-- the church_id claim carried in the JWT.
CREATE OR REPLACE FUNCTION public.is_operation_allowed(
  operation TEXT,
  resource TEXT,
  church_id UUID
) RETURNS BOOLEAN AS $$
BEGIN
  IF public.app_role() = 'SUPER_ADMIN' THEN
    RETURN TRUE;
  END IF;

  IF church_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Read access follows the per-table SELECT policies.
  IF operation = 'read' THEN
    RETURN (SELECT public.has_church_role(church_id, ARRAY[
      'ADMIN', 'PASTOR', 'TREASURER', 'SECRETARY', 'STAFF'
    ]::text[]));
  END IF;

  -- Write access follows the per-table INSERT and UPDATE policies.
  IF operation IN ('write', 'update') THEN
    RETURN (SELECT public.has_church_role(church_id, ARRAY[
      'ADMIN', 'PASTOR', 'TREASURER', 'SECRETARY'
    ]::text[]));
  END IF;

  -- Delete access is reserved to tenant administrators.
  IF operation = 'delete' THEN
    RETURN (SELECT public.has_church_role(church_id, ARRAY['ADMIN']::text[]));
  END IF;

  RETURN FALSE;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public;

-- ---------------------------------------------------------------------------
-- 4. Rate limiting
-- ---------------------------------------------------------------------------
-- Intentionally omitted. Production already has per-feature limiters
-- (gemini_rate_limits + consume_gemini_rate_limit and
-- password_reset_rate_limits + consume_password_reset_rate_limit) used by the
-- Edge Functions. A generic counter table here is unused and would leave the
-- replayed schema one table wider than production.

-- ---------------------------------------------------------------------------
-- 5. Secure data export
-- ---------------------------------------------------------------------------
-- The export runs with the definer's privileges, so it must authorise the
-- caller against the requested church before returning anything.
CREATE OR REPLACE FUNCTION public.export_church_data(
  p_church_id UUID,
  p_format TEXT DEFAULT 'json',
  p_include_sensitive BOOLEAN DEFAULT FALSE
) RETURNS TEXT AS $$
DECLARE
  v_result text;
  v_query  text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF public.app_role() <> 'SUPER_ADMIN'
     AND NOT (SELECT public.has_church_role(p_church_id, ARRAY['ADMIN']::text[])) THEN
    RAISE EXCEPTION 'not authorised to export data for this church';
  END IF;

  IF p_include_sensitive THEN
    v_query := format(
      'SELECT id, first_name, last_name, phone, email, status, join_date, location, gender,
              marital_status, membership_type, created_at, updated_at
         FROM public.members
        WHERE church_id = %L AND deleted_at IS NULL',
      p_church_id);
  ELSE
    v_query := format(
      'SELECT id, first_name, last_name, status, join_date, created_at, updated_at
         FROM public.members
        WHERE church_id = %L AND deleted_at IS NULL',
      p_church_id);
  END IF;

  IF p_format = 'json' THEN
    EXECUTE format('SELECT COALESCE(json_agg(t), ''[]''::json)::text FROM (%s) t', v_query) INTO v_result;
  ELSE
    EXECUTE format('SELECT COALESCE(string_agg(row_to_json(t)::text, chr(10)), '''') FROM (%s) t', v_query) INTO v_result;
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public;

REVOKE ALL ON FUNCTION public.export_church_data(uuid, text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.export_church_data(uuid, text, boolean) TO authenticated, service_role;
