-- get_member_counts_v2 is part of the production API surface but was never
-- created by the migration chain; later migrations reference it
-- (20260908195438_phase2_people_management_foundation.sql pins its
-- search_path). Define it here, before those references, with the exact
-- production signature so a replayed database matches production.

CREATE OR REPLACE FUNCTION public.get_member_counts_v2(church_ids uuid[])
RETURNS TABLE(church_id uuid, member_count bigint)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT m.church_id, COUNT(*)::BIGINT
  FROM members m
  WHERE m.church_id = ANY(church_ids)
  GROUP BY m.church_id
$function$;

REVOKE EXECUTE ON FUNCTION public.get_member_counts_v2(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_member_counts_v2(uuid[]) TO authenticated, service_role;

-- provision_tenant_church is likewise defined in production but absent from
-- the chain, and 20260908195438 pins its search_path. Keep the production
-- signature and body so tenant provisioning behaves identically on a replay.
CREATE OR REPLACE FUNCTION public.provision_tenant_church(
  p_name text,
  p_slug text,
  p_tier text,
  p_admin_email text DEFAULT NULL,
  p_onboarding_step text DEFAULT 'welcome'
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_church_id UUID;
  v_trial_end TIMESTAMPTZ;
BEGIN
  IF EXISTS (SELECT 1 FROM churches WHERE slug = p_slug) THEN
    RAISE EXCEPTION 'A church with slug "%" already exists', p_slug;
  END IF;

  v_trial_end := NOW() + INTERVAL '14 days';

  INSERT INTO churches (name, slug, tier, status, trial_end_date, onboarding_step)
  VALUES (p_name, p_slug, p_tier, 'trialing', v_trial_end, p_onboarding_step)
  RETURNING id INTO v_church_id;

  INSERT INTO subscriptions (church_id, tier, status, start_date, end_date)
  VALUES (v_church_id, p_tier, 'trialing', NOW(), v_trial_end);

  IF p_admin_email IS NOT NULL AND p_admin_email <> '' THEN
    INSERT INTO invitations (church_id, email, role, token, expires_at)
    VALUES (v_church_id, p_admin_email, 'ADMIN', gen_random_uuid()::TEXT, NOW() + INTERVAL '7 days');
  END IF;

  RETURN v_church_id;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.provision_tenant_church(text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.provision_tenant_church(text, text, text, text, text) TO authenticated, service_role;

-- member_age is production's birthday -> age helper and is pinned by
-- 20260908195438 as well. It tolerates non-ISO input instead of raising.
CREATE OR REPLACE FUNCTION public.member_age(birthday text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT EXTRACT(YEAR FROM age(CURRENT_DATE, birthday::date))::integer
  WHERE birthday ~ '^\d{4}-\d{2}-\d{2}$'
$function$;

REVOKE EXECUTE ON FUNCTION public.member_age(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_age(text) TO authenticated, service_role;
