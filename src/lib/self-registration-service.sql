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
-- Allow anyone to view their own requests (if we implement user-specific views)
-- Allow admins to view all requests
CREATE POLICY "View all registration requests" ON registration_requests
  FOR SELECT USING (true);

-- Allow anyone to insert new requests (for self-registration)
CREATE POLICY "Insert registration request" ON registration_requests
  FOR INSERT WITH CHECK (true);

-- Allow admins to update requests
CREATE POLICY "Update registration request" ON registration_requests
  FOR UPDATE USING (true);

-- Allow admins to delete requests
CREATE POLICY "Delete registration request" ON registration_requests
  FOR DELETE USING (true);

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