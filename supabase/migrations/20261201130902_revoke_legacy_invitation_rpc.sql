-- The previous SECURITY DEFINER RPC returned the full invitation row,
-- including its bearer token, to authenticated callers. Invitation lifecycle
-- operations now run through the authorised send-invitation Edge Function.
REVOKE ALL ON FUNCTION public.admin_create_church_invitation(uuid, text, text, integer)
  FROM PUBLIC, anon, authenticated;
