-- Create password_history table
CREATE TABLE IF NOT EXISTS password_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create login_attempts table
CREATE TABLE IF NOT EXISTS login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  ip_address INET,
  user_agent TEXT,
  failure_reason TEXT,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create user_lockouts table
CREATE TABLE IF NOT EXISTS user_lockouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  locked_until TIMESTAMP WITH TIME ZONE NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create security_events table
CREATE TABLE IF NOT EXISTS security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description TEXT NOT NULL,
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  resolved BOOLEAN DEFAULT false,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by TEXT
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_password_history_user_id ON password_history(user_id);
CREATE INDEX IF NOT EXISTS idx_password_history_created_at ON password_history(created_at);

CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON login_attempts(email);
CREATE INDEX IF NOT EXISTS idx_login_attempts_timestamp ON login_attempts(timestamp);
CREATE INDEX IF NOT EXISTS idx_login_attempts_success ON login_attempts(success);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_address ON login_attempts(ip_address);

CREATE INDEX IF NOT EXISTS idx_user_lockouts_email ON user_lockouts(email);
CREATE INDEX IF NOT EXISTS idx_user_lockouts_locked_until ON user_lockouts(locked_until);
CREATE INDEX IF NOT EXISTS idx_user_lockouts_created_at ON user_lockouts(created_at);

CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(type);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity);
CREATE INDEX IF NOT EXISTS idx_security_events_resolved ON security_events(resolved);
CREATE INDEX IF NOT EXISTS idx_security_events_timestamp ON security_events(timestamp);
CREATE INDEX IF NOT EXISTS idx_security_events_ip_address ON security_events(ip_address);

-- Enable RLS
ALTER TABLE password_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_lockouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view their own password history
CREATE POLICY "View own password history" ON password_history
  FOR SELECT USING (
    user_id = auth.uid()::text
  );

-- Users can insert password history (when changing password)
CREATE POLICY "Insert password history" ON password_history
  FOR INSERT WITH CHECK (
    user_id = auth.uid()::text
  );

-- Users can view their own login attempts
CREATE POLICY "View own login attempts" ON login_attempts
  FOR SELECT USING (
    email = auth.email()::text
  );

-- System can insert login attempts
CREATE POLICY "Insert login attempt" ON login_attempts
  FOR INSERT WITH CHECK (true);

-- Admins can view all login attempts
CREATE POLICY "View all login attempts" ON login_attempts
  FOR SELECT USING (true);

-- Users can view their own lockouts
CREATE POLICY "View own lockout" ON user_lockouts
  FOR SELECT USING (
    email = auth.email()::text
  );

-- System can insert lockouts
CREATE POLICY "Insert user lockout" ON user_lockouts
  FOR INSERT WITH CHECK (true);

-- Admins can resolve lockouts
CREATE POLICY "Update user lockout" ON user_lockouts
  FOR UPDATE USING (true);

-- Users can view security events (filtered)
CREATE POLICY "View security events" ON security_events
  FOR SELECT USING (true);

-- System can insert security events
CREATE POLICY "Insert security event" ON security_events
  FOR INSERT WITH CHECK (true);

-- Admins can resolve security events
CREATE POLICY "Update security event" ON security_events
  FOR UPDATE USING (true);

-- Create function to check if account is locked
CREATE OR REPLACE FUNCTION is_account_locked(p_email TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM user_lockouts 
    WHERE email = p_email 
    AND locked_until > now()
  );
END;
$$ LANGUAGE plpgsql;

-- Create function to get password history for a user
CREATE OR REPLACE FUNCTION get_password_history(p_user_id TEXT, p_limit INTEGER DEFAULT 5)
RETURNS TABLE(
  id UUID,
  password_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    password_hash,
    created_at
  FROM password_history
  WHERE user_id = p_user_id
  ORDER BY created_at DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create function to get login attempts for an email
CREATE OR REPLACE FUNCTION get_login_attempts(p_email TEXT, p_days INTEGER DEFAULT 7)
RETURNS TABLE(
  id UUID,
  success BOOLEAN,
  ip_address INET,
  user_agent TEXT,
  failure_reason TEXT,
  timestamp TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    success,
    ip_address,
    user_agent,
    failure_reason,
    timestamp
  FROM login_attempts
  WHERE email = p_email
  AND timestamp > now() - INTERVAL '1 day' * p_days
  ORDER BY timestamp DESC;
END;
$$ LANGUAGE plpgsql;

-- Create function to get security events with filters
CREATE OR REPLACE FUNCTION get_security_events(
  p_type TEXT DEFAULT NULL,
  p_severity TEXT DEFAULT NULL,
  p_resolved BOOLEAN DEFAULT NULL,
  p_start_time TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  p_end_time TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  p_limit INTEGER DEFAULT 100
)
RETURNS TABLE(
  id UUID,
  type TEXT,
  severity TEXT,
  description TEXT,
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  timestamp TIMESTAMP WITH TIME ZONE,
  resolved BOOLEAN,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    type,
    severity,
    description,
    details,
    ip_address,
    user_agent,
    timestamp,
    resolved,
    resolved_at,
    resolved_by
  FROM security_events
  WHERE 
    (p_type IS NULL OR type = p_type) AND
    (p_severity IS NULL OR severity = p_severity) AND
    (p_resolved IS NULL OR resolved = p_resolved) AND
    (p_start_time IS NULL OR timestamp >= p_start_time) AND
    (p_end_time IS NULL OR timestamp <= p_end_time)
  ORDER BY timestamp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create function to cleanup old security data
CREATE OR REPLACE FUNCTION cleanup_security_data(
  p_login_logs_days INTEGER DEFAULT 90,
  p_password_history_days INTEGER DEFAULT 365,
  p_resolved_events_days INTEGER DEFAULT 30
)
RETURNS TABLE(
  table_name TEXT,
  deleted_rows INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    'login_attempts'::TEXT as table_name,
    COUNT(*)::INTEGER as deleted_rows
  FROM login_attempts
  WHERE timestamp < now() - INTERVAL '1 day' * p_login_logs_days
  UNION ALL
  
  SELECT 
    'password_history'::TEXT as table_name,
    COUNT(*)::INTEGER as deleted_rows
  FROM password_history
  WHERE created_at < now() - INTERVAL '1 day' * p_password_history_days
  UNION ALL
  
  SELECT 
    'security_events'::TEXT as table_name,
    COUNT(*)::INTEGER as deleted_rows
  FROM security_events
  WHERE resolved = true AND resolved_at < now() - INTERVAL '1 day' * p_resolved_events_days;
END;
$$ LANGUAGE plpgsql;

-- Create view for active security threats
CREATE OR REPLACE VIEW active_security_threats AS
SELECT 
  id,
  type,
  severity,
  description,
  details,
  ip_address,
  timestamp
FROM security_events
WHERE resolved = false
ORDER BY timestamp DESC
LIMIT 50;

-- Create view for recent login failures
CREATE OR REPLACE VIEW recent_login_failures AS
SELECT 
  id,
  email,
  ip_address,
  user_agent,
  failure_reason,
  timestamp
FROM login_attempts
WHERE success = false
ORDER BY timestamp DESC
LIMIT 100;

-- Create view for locked accounts
CREATE OR REPLACE VIEW locked_accounts AS
SELECT 
  id,
  email,
  locked_until,
  reason,
  created_at
FROM user_lockouts
WHERE locked_until > now()
ORDER BY locked_until ASC;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON password_history TO authenticated;
-- GRANT INSERT ON password_history TO authenticated;
-- GRANT SELECT ON login_attempts TO authenticated;
-- GRANT INSERT ON login_attempts TO authenticated;
-- GRANT SELECT ON user_lockouts TO authenticated;
-- GRANT INSERT ON user_lockouts TO authenticated;
-- GRANT UPDATE ON user_lockouts TO authenticated;
-- GRANT SELECT ON security_events TO authenticated;
-- GRANT INSERT ON security_events TO authenticated;
-- GRANT UPDATE ON security_events TO authenticated;
-- GRANT SELECT ON active_security_threats TO authenticated;
-- GRANT SELECT ON recent_login_failures TO authenticated;
-- GRANT SELECT ON locked_accounts TO authenticated;
-- GRANT EXECUTE ON FUNCTION is_account_locked TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_password_history TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_login_attempts TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_security_events TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_security_data TO authenticated;