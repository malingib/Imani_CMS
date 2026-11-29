-- Create registration_requests table
CREATE TABLE IF NOT EXISTS registration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT,
  church_name TEXT,
  requested_role TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by TEXT
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_registration_requests_status ON registration_requests(status);
CREATE INDEX IF NOT EXISTS idx_registration_requests_created_at ON registration_requests(created_at);
CREATE INDEX IF NOT EXISTS idx_registration_requests_email ON registration_requests(email);

-- Enable RLS
ALTER TABLE registration_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Public visitors may submit a pending church onboarding request only.
-- Only a platform owner may review, read, update, or delete requests.
DROP POLICY IF EXISTS "View all registration requests" ON registration_requests;
DROP POLICY IF EXISTS "Insert registration request" ON registration_requests;
DROP POLICY IF EXISTS "Update registration request" ON registration_requests;
DROP POLICY IF EXISTS "Delete registration request" ON registration_requests;
DROP POLICY IF EXISTS registration_requests_public_insert ON registration_requests;
DROP POLICY IF EXISTS registration_requests_platform_select ON registration_requests;
DROP POLICY IF EXISTS registration_requests_platform_update ON registration_requests;
DROP POLICY IF EXISTS registration_requests_platform_delete ON registration_requests;

CREATE POLICY registration_requests_public_insert ON registration_requests
  FOR INSERT TO anon, authenticated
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

CREATE POLICY registration_requests_platform_select ON registration_requests
  FOR SELECT TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN');

CREATE POLICY registration_requests_platform_update ON registration_requests
  FOR UPDATE TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN')
  WITH CHECK (public.app_role() = 'SUPER_ADMIN');

CREATE POLICY registration_requests_platform_delete ON registration_requests
  FOR DELETE TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN');

REVOKE ALL ON TABLE registration_requests FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE registration_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE registration_requests TO authenticated;

-- Create function to auto-delete old rejected requests (older than 30 days)
CREATE OR REPLACE FUNCTION cleanup_old_registration_requests()
RETURNS VOID AS $$
BEGIN
  DELETE FROM registration_requests 
  WHERE status = 'rejected' AND created_at < now() - INTERVAL '30 days';
END;
$$ LANGUAGE plpgsql;

-- Create scheduled job for cleanup (this would be set up in the database)
-- SELECT cron.schedule('0 2 * * *', 'cleanup_old_registration_requests()');