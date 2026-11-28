-- Restore active_members / active_transactions to the canonical definitions
-- established by 001_schema_improvements.sql and 20260908195438
-- (alter view ... set (security_invoker = true)) and 20261120184937
-- (finance_precision_and_hot_path_indexes).
--
-- Migration 20261122000002 replaced these views with CREATE OR REPLACE VIEW
-- statements that omitted WITH (security_invoker = true). CREATE OR REPLACE
-- resets view reloptions, so the replacement silently dropped the
-- security_invoker flag: the views then executed with the view owner's
-- privileges, bypassing RLS on the underlying tables. It also introduced a
-- church_id = app_church_id() filter that authorises on the JWT app_metadata
-- claim rather than live church membership, and added a status = 'Active'
-- filter to active_members that never existed before.

CREATE OR REPLACE VIEW public.active_members
WITH (security_invoker = true)
AS
SELECT * FROM public.members WHERE deleted_at IS NULL;

DROP VIEW IF EXISTS public.active_transactions;

CREATE VIEW public.active_transactions
WITH (security_invoker = true)
AS
SELECT id, member_id, member_name, amount, type, payment_method, date,
       reference, category, notes, phone_number, source, created_at,
       updated_at, church_id, deleted_at
FROM public.transactions
WHERE deleted_at IS NULL;

GRANT ALL ON public.active_members TO anon, authenticated, service_role;
GRANT ALL ON public.active_transactions TO anon, authenticated, service_role;
