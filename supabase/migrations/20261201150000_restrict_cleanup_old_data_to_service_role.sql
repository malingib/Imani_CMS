-- The cleanup routine deletes tenant data and must never be exposed as a browser RPC.
-- Retention cleanup is an operator/service task only.
REVOKE ALL ON PROCEDURE public.cleanup_old_data(uuid, integer) FROM PUBLIC;
REVOKE ALL ON PROCEDURE public.cleanup_old_data(uuid, integer) FROM anon;
REVOKE ALL ON PROCEDURE public.cleanup_old_data(uuid, integer) FROM authenticated;
GRANT EXECUTE ON PROCEDURE public.cleanup_old_data(uuid, integer) TO service_role;
