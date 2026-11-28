-- Helper RPCs used by the enhanced team UI.
-- PostgREST cannot join auth.users, so expose narrow, tenant-guarded reads.

CREATE OR REPLACE FUNCTION public.team_members_directory(p_team_id uuid)
RETURNS TABLE (
  id uuid,
  team_id uuid,
  user_id uuid,
  member_role text,
  joined_at timestamptz,
  full_name text,
  email text,
  app_role text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_catalog
AS $$
  SELECT
    tm.id,
    tm.team_id,
    tm.user_id,
    tm.role,
    tm.joined_at,
    COALESCE(NULLIF(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
    u.email,
    COALESCE(NULLIF(u.raw_app_meta_data ->> 'role', ''), 'STAFF')
  FROM public.team_members tm
  JOIN auth.users u ON u.id = tm.user_id
  WHERE tm.team_id = p_team_id
    AND public.has_church_role(tm.church_id, ARRAY['ADMIN', 'PASTOR', 'TREASURER', 'SECRETARY', 'STAFF'])
$$;

CREATE OR REPLACE FUNCTION public.find_church_staff_id(p_church_id uuid, p_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_catalog
AS $$
  SELECT u.id
  FROM auth.users u
  JOIN public.church_memberships m
    ON m.user_id = u.id
   AND m.church_id = p_church_id
   AND m.status = 'active'
  WHERE lower(u.email) = lower(trim(p_email))
    AND public.has_church_role(p_church_id, ARRAY['ADMIN', 'PASTOR'])
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.team_members_directory(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.find_church_staff_id(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_members_directory(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.find_church_staff_id(uuid, text) TO authenticated, service_role;
