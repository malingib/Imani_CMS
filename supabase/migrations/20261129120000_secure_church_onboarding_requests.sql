BEGIN;

CREATE TABLE IF NOT EXISTS public.registration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT,
  church_name TEXT,
  requested_role TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_registration_requests_status
  ON public.registration_requests(status);
CREATE INDEX IF NOT EXISTS idx_registration_requests_created_at
  ON public.registration_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_registration_requests_email
  ON public.registration_requests(lower(email));

ALTER TABLE public.registration_requests ENABLE ROW LEVEL SECURITY;

-- Remove the legacy policies that allowed anonymous users to read, update,
-- and delete every church onboarding request.
DROP POLICY IF EXISTS "View all registration requests" ON public.registration_requests;
DROP POLICY IF EXISTS "Insert registration request" ON public.registration_requests;
DROP POLICY IF EXISTS "Update registration request" ON public.registration_requests;
DROP POLICY IF EXISTS "Delete registration request" ON public.registration_requests;
DROP POLICY IF EXISTS registration_requests_public_insert ON public.registration_requests;
DROP POLICY IF EXISTS registration_requests_platform_select ON public.registration_requests;
DROP POLICY IF EXISTS registration_requests_platform_update ON public.registration_requests;
DROP POLICY IF EXISTS registration_requests_platform_delete ON public.registration_requests;

-- Public visitors may submit a church onboarding request only. They cannot
-- assign a review status, reviewer, review timestamp, or internal admin note.
CREATE POLICY registration_requests_public_insert
  ON public.registration_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
    AND admin_notes IS NULL
    AND length(btrim(email)) BETWEEN 5 AND 254
    AND length(btrim(first_name)) BETWEEN 1 AND 100
    AND length(btrim(last_name)) BETWEEN 1 AND 100
    AND length(btrim(COALESCE(church_name, ''))) BETWEEN 2 AND 200
    AND length(btrim(COALESCE(requested_role, ''))) BETWEEN 2 AND 80
    AND (phone IS NULL OR length(btrim(phone)) <= 32)
    AND (message IS NULL OR length(message) <= 2000)
  );

-- Requests are platform-wide onboarding records, not church-tenant data.
-- Only the platform owner may read or administer them.
CREATE POLICY registration_requests_platform_select
  ON public.registration_requests
  FOR SELECT
  TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN');

CREATE POLICY registration_requests_platform_update
  ON public.registration_requests
  FOR UPDATE
  TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN')
  WITH CHECK (public.app_role() = 'SUPER_ADMIN');

CREATE POLICY registration_requests_platform_delete
  ON public.registration_requests
  FOR DELETE
  TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN');

REVOKE ALL ON TABLE public.registration_requests FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.registration_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.registration_requests TO authenticated;

COMMIT;
