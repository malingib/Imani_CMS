-- Remove anonymous execution from SECURITY DEFINER functions that are
-- intended for authenticated church/platform workflows or internal triggers.
BEGIN;

REVOKE ALL ON FUNCTION public.audit_all_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_data_retention() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON PROCEDURE public.cleanup_old_data(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON PROCEDURE public.cleanup_old_data(uuid, integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.find_church_staff_id(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_church_staff_id(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_operation_allowed(text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_operation_allowed(text, text, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.team_members_directory(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_members_directory(uuid) TO authenticated, service_role;

COMMIT;
