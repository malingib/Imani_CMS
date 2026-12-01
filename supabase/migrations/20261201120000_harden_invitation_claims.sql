BEGIN;

ALTER TABLE public.invitations
  ADD COLUMN IF NOT EXISTS claim_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS claim_request_id uuid,
  ADD COLUMN IF NOT EXISTS accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Invitation bearer tokens and claim locks must never be readable or writable from browsers.
-- Authenticated administrators receive read access only to non-secret invitation fields;
-- all lifecycle mutations are performed by the authorising Edge Function.
REVOKE ALL ON TABLE public.invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, church_id, email, role, expires_at, accepted_at, created_at)
  ON TABLE public.invitations TO authenticated;

CREATE INDEX IF NOT EXISTS invitations_pending_claim_idx
  ON public.invitations (expires_at, claim_started_at)
  WHERE accepted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.invitation_claim_rate_limits (
  key_hash text PRIMARY KEY CHECK (length(key_hash) = 64),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.invitation_claim_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.invitation_claim_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.invitation_claim_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_invitation_claim_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_count integer;
BEGIN
  IF p_key_hash IS NULL OR length(p_key_hash) <> 64
     OR p_limit < 1 OR p_window_seconds < 1 THEN
    RETURN false;
  END IF;

  DELETE FROM public.invitation_claim_rate_limits
  WHERE updated_at < pg_catalog.now() - interval '1 day';

  INSERT INTO public.invitation_claim_rate_limits
    (key_hash, window_started_at, request_count, updated_at)
  VALUES (p_key_hash, pg_catalog.now(), 1, pg_catalog.now())
  ON CONFLICT (key_hash) DO UPDATE
    SET window_started_at = CASE
          WHEN public.invitation_claim_rate_limits.window_started_at
               <= pg_catalog.now() - make_interval(secs => p_window_seconds)
            THEN pg_catalog.now()
          ELSE public.invitation_claim_rate_limits.window_started_at
        END,
        request_count = CASE
          WHEN public.invitation_claim_rate_limits.window_started_at
               <= pg_catalog.now() - make_interval(secs => p_window_seconds)
            THEN 1
          ELSE public.invitation_claim_rate_limits.request_count + 1
        END,
        updated_at = pg_catalog.now()
  RETURNING request_count INTO v_count;

  RETURN v_count <= p_limit;
END;
$function$;

CREATE OR REPLACE FUNCTION public.claim_invitation(
  p_token text,
  p_claim_id uuid
)
RETURNS TABLE (
  invitation_id uuid,
  church_id uuid,
  invite_email text,
  invite_role text,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF p_token IS NULL OR length(p_token) < 32 OR length(p_token) > 128
     OR p_claim_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.invitations AS i
  SET claim_started_at = pg_catalog.now(),
      claim_request_id = p_claim_id
  WHERE i.token = p_token
    AND i.accepted_at IS NULL
    AND i.expires_at > pg_catalog.now()
    AND (
      i.claim_started_at IS NULL
      OR i.claim_started_at < pg_catalog.now() - interval '10 minutes'
    )
  RETURNING i.id, i.church_id, lower(i.email), i.role, i.expires_at;
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_invitation_claim(
  p_invitation_id uuid,
  p_claim_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_updated integer;
BEGIN
  IF p_invitation_id IS NULL OR p_claim_id IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.invitations
  SET accepted_at = pg_catalog.now(),
      accepted_by = p_user_id,
      claim_started_at = NULL,
      claim_request_id = NULL
  WHERE id = p_invitation_id
    AND claim_request_id = p_claim_id
    AND accepted_at IS NULL
    AND expires_at > pg_catalog.now();

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_invitation_claim(
  p_invitation_id uuid,
  p_claim_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_updated integer;
BEGIN
  IF p_invitation_id IS NULL OR p_claim_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.invitations
  SET claim_started_at = NULL,
      claim_request_id = NULL
  WHERE id = p_invitation_id
    AND claim_request_id = p_claim_id
    AND accepted_at IS NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_invitation_claim_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_invitation(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_invitation_claim(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_invitation_claim(uuid, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_invitation_claim_rate_limit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_invitation(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_invitation_claim(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_invitation_claim(uuid, uuid) TO service_role;

COMMIT;
