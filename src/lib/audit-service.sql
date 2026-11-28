-- Create audit_logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT,
  user_name TEXT,
  user_email TEXT,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  old_values JSONB,
  new_values JSONB,
  metadata JSONB,
  ip_address INET,
  user_agent TEXT,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'error', 'critical'))
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs(module);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_type ON audit_logs(entity_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_id ON audit_logs(entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_severity ON audit_logs(severity);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id_timestamp ON audit_logs(user_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module_timestamp ON audit_logs(module, timestamp);

-- Enable RLS
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Allow anyone to view audit logs (in production, this should be more restricted)
CREATE POLICY "View audit logs" ON audit_logs
  FOR SELECT USING (true);

-- Allow system to insert audit logs
CREATE POLICY "Insert audit log" ON audit_logs
  FOR INSERT WITH CHECK (true);

-- Allow admins to update audit logs (rarely needed)
CREATE POLICY "Update audit log" ON audit_logs
  FOR UPDATE USING (true);

-- Allow admins to delete old audit logs (with proper filtering)
CREATE POLICY "Delete old audit logs" ON audit_logs
  FOR DELETE USING (
    timestamp < now() - INTERVAL '1 year' OR
    (severity = 'info' AND timestamp < now() - INTERVAL '30 days')
  );

-- Create function to automatically clean up old audit logs
CREATE OR REPLACE FUNCTION cleanup_old_audit_logs()
RETURNS VOID AS $$
BEGIN
  DELETE FROM audit_logs 
  WHERE 
    (severity = 'info' AND timestamp < now() - INTERVAL '30 days') OR
    (severity = 'warning' AND timestamp < now() - INTERVAL '90 days') OR
    (severity = 'error' AND timestamp < now() - INTERVAL '180 days') OR
    (severity = 'critical' AND timestamp < now() - INTERVAL '365 days');
END;
$$ LANGUAGE plpgsql;

-- Create function to get audit statistics
CREATE OR REPLACE FUNCTION get_audit_stats(
  p_start_time TIMESTAMP WITH TIME ZONE DEFAULT now() - INTERVAL '7 days',
  p_end_time TIMESTAMP WITH TIME ZONE DEFAULT now()
)
RETURNS TABLE(
  total_events BIGINT,
  info_events BIGINT,
  warning_events BIGINT,
  error_events BIGINT,
  critical_events BIGINT,
  top_actions JSONB,
  top_modules JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH action_stats AS (
    SELECT 
      action,
      COUNT(*) as count
    FROM audit_logs
    WHERE timestamp BETWEEN p_start_time AND p_end_time
    GROUP BY action
    ORDER BY count DESC
    LIMIT 10
  ),
  module_stats AS (
    SELECT 
      module,
      COUNT(*) as count
    FROM audit_logs
    WHERE timestamp BETWEEN p_start_time AND p_end_time
    GROUP BY module
    ORDER BY count DESC
    LIMIT 10
  )
  SELECT 
    COUNT(*)::BIGINT as total_events,
    SUM(CASE WHEN severity = 'info' THEN 1 ELSE 0 END)::BIGINT as info_events,
    SUM(CASE WHEN severity = 'warning' THEN 1 ELSE 0 END)::BIGINT as warning_events,
    SUM(CASE WHEN severity = 'error' THEN 1 ELSE 0 END)::BIGINT as error_events,
    SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END)::BIGINT as critical_events,
    COALESCE(jsonb_agg(jsonb_build_object('action', action, 'count', count)) FILTER (WHERE count > 0), '[]')::JSONB as top_actions,
    COALESCE(jsonb_agg(jsonb_build_object('module', module, 'count', count)) FILTER (WHERE count > 0), '[]')::JSONB as top_modules
  FROM audit_logs
  WHERE timestamp BETWEEN p_start_time AND p_end_time;
END;
$$ LANGUAGE plpgsql;

-- Create view for recent audit events
CREATE OR REPLACE VIEW recent_audit_events AS
SELECT 
  id,
  user_name,
  user_email,
  action,
  module,
  entity_type,
  entity_id,
  timestamp,
  severity
FROM audit_logs
ORDER BY timestamp DESC
LIMIT 100;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON audit_logs TO authenticated;
-- GRANT SELECT ON recent_audit_events TO authenticated;
-- GRANT INSERT ON audit_logs TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_old_audit_logs() TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_audit_stats TO authenticated;