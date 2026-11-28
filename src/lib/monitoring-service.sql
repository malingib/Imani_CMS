-- Create system_metrics table
CREATE TABLE IF NOT EXISTS system_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  cpu_usage NUMERIC NOT NULL,
  memory_usage NUMERIC NOT NULL,
  disk_usage NUMERIC NOT NULL,
  active_sessions INTEGER NOT NULL,
  database_connections INTEGER NOT NULL,
  response_time NUMERIC NOT NULL,
  error_rate NUMERIC NOT NULL,
  metadata JSONB DEFAULT '{}'
);

-- Create health_checks table
CREATE TABLE IF NOT EXISTS health_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('healthy', 'warning', 'critical')),
  message TEXT NOT NULL,
  last_check TIMESTAMP WITH TIME ZONE DEFAULT now(),
  next_check TIMESTAMP WITH TIME ZONE,
  metadata JSONB DEFAULT '{}'
);

-- Create system_alerts table
CREATE TABLE IF NOT EXISTS system_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  details JSONB,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  resolved BOOLEAN DEFAULT false,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by TEXT
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_system_metrics_timestamp ON system_metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_system_metrics_cpu_usage ON system_metrics(cpu_usage);
CREATE INDEX IF NOT EXISTS idx_system_metrics_memory_usage ON system_metrics(memory_usage);
CREATE INDEX IF NOT EXISTS idx_system_metrics_error_rate ON system_metrics(error_rate);

CREATE INDEX IF NOT EXISTS idx_health_checks_service ON health_checks(service);
CREATE INDEX IF NOT EXISTS idx_health_checks_status ON health_checks(status);
CREATE INDEX IF NOT EXISTS idx_health_checks_last_check ON health_checks(last_check);

CREATE INDEX IF NOT EXISTS idx_system_alerts_type ON system_alerts(type);
CREATE INDEX IF NOT EXISTS idx_system_alerts_severity ON system_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_system_alerts_resolved ON system_alerts(resolved);
CREATE INDEX IF NOT EXISTS idx_system_alerts_timestamp ON system_alerts(timestamp);

-- Enable RLS
ALTER TABLE system_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_alerts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Allow authenticated users to view metrics
CREATE POLICY "View system metrics" ON system_metrics
  FOR SELECT USING (true);

-- Allow authenticated users to insert metrics
CREATE POLICY "Insert system metrics" ON system_metrics
  FOR INSERT WITH CHECK (true);

-- Allow authenticated users to view health checks
CREATE POLICY "View health checks" ON health_checks
  FOR SELECT USING (true);

-- Allow authenticated users to insert/update health checks
CREATE POLICY "Manage health checks" ON health_checks
  FOR ALL USING (true);

-- Allow authenticated users to view alerts
CREATE POLICY "View system alerts" ON system_alerts
  FOR SELECT USING (true);

-- Allow authenticated users to insert alerts
CREATE POLICY "Insert system alert" ON system_alerts
  FOR INSERT WITH CHECK (true);

-- Allow authenticated users to update alerts
CREATE POLICY "Update system alert" ON system_alerts
  FOR UPDATE USING (true);

-- Create function to get system metrics for a time range
CREATE OR REPLACE FUNCTION get_system_metrics(
  p_start_time TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  p_end_time TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  p_limit INTEGER DEFAULT 1000
)
RETURNS TABLE(
  id UUID,
  timestamp TIMESTAMP WITH TIME ZONE,
  cpu_usage NUMERIC,
  memory_usage NUMERIC,
  disk_usage NUMERIC,
  active_sessions INTEGER,
  database_connections INTEGER,
  response_time NUMERIC,
  error_rate NUMERIC,
  metadata JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    timestamp,
    cpu_usage,
    memory_usage,
    disk_usage,
    active_sessions,
    database_connections,
    response_time,
    error_rate,
    metadata
  FROM system_metrics
  WHERE 
    (p_start_time IS NULL OR timestamp >= p_start_time) AND
    (p_end_time IS NULL OR timestamp <= p_end_time)
  ORDER BY timestamp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create function to get health check status
CREATE OR REPLACE FUNCTION get_health_check_status()
RETURNS TABLE(
  id UUID,
  service TEXT,
  status TEXT,
  message TEXT,
  last_check TIMESTAMP WITH TIME ZONE,
  next_check TIMESTAMP WITH TIME ZONE,
  metadata JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    service,
    status,
    message,
    last_check,
    next_check,
    metadata
  FROM health_checks
  ORDER BY service;
END;
$$ LANGUAGE plpgsql;

-- Create function to get system alerts
CREATE OR REPLACE FUNCTION get_system_alerts(
  p_severity TEXT DEFAULT NULL,
  p_resolved BOOLEAN DEFAULT NULL,
  p_type TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 100
)
RETURNS TABLE(
  id UUID,
  type TEXT,
  severity TEXT,
  title TEXT,
  message TEXT,
  details JSONB,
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
    title,
    message,
    details,
    timestamp,
    resolved,
    resolved_at,
    resolved_by
  FROM system_alerts
  WHERE 
    (p_severity IS NULL OR severity = p_severity) AND
    (p_resolved IS NULL OR resolved = p_resolved) AND
    (p_type IS NULL OR type = p_type)
  ORDER BY timestamp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create function to get system overview
CREATE OR REPLACE FUNCTION get_system_overview()
RETURNS TABLE(
  uptime_days INTEGER,
  uptime_hours INTEGER,
  total_alerts INTEGER,
  active_alerts INTEGER,
  critical_alerts INTEGER,
  healthy_services INTEGER,
  warning_services INTEGER,
  critical_services INTEGER,
  latest_cpu_usage NUMERIC,
  latest_memory_usage NUMERIC,
  latest_error_rate NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    EXTRACT(DAY FROM now() - (SELECT MIN(timestamp) FROM system_metrics))::INTEGER as uptime_days,
    EXTRACT(HOUR FROM (now() - (SELECT MIN(timestamp) FROM system_metrics)) % INTERVAL '1 day')::INTEGER as uptime_hours,
    COUNT(*)::INTEGER as total_alerts,
    SUM(CASE WHEN resolved = false THEN 1 ELSE 0 END)::INTEGER as active_alerts,
    SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END)::INTEGER as critical_alerts,
    SUM(CASE WHEN status = 'healthy' THEN 1 ELSE 0 END)::INTEGER as healthy_services,
    SUM(CASE WHEN status = 'warning' THEN 1 ELSE 0 END)::INTEGER as warning_services,
    SUM(CASE WHEN status = 'critical' THEN 1 ELSE 0 END)::INTEGER as critical_services,
    (SELECT cpu_usage FROM system_metrics ORDER BY timestamp DESC LIMIT 1) as latest_cpu_usage,
    (SELECT memory_usage FROM system_metrics ORDER BY timestamp DESC LIMIT 1) as latest_memory_usage,
    (SELECT error_rate FROM system_metrics ORDER BY timestamp DESC LIMIT 1) as latest_error_rate
  FROM system_alerts
  CROSS JOIN health_checks;
END;
$$ LANGUAGE plpgsql;

-- Create function to cleanup old metrics
CREATE OR REPLACE FUNCTION cleanup_old_metrics(p_days INTEGER DEFAULT 30)
RETURNS TABLE(
  deleted_rows INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(*)::INTEGER as deleted_rows
  FROM system_metrics
  WHERE timestamp < now() - INTERVAL '1 day' * p_days;
END;
$$ LANGUAGE plpgsql;

-- Create view for recent alerts
CREATE OR REPLACE VIEW recent_alerts AS
SELECT 
  id,
  type,
  severity,
  title,
  message,
  timestamp,
  resolved
FROM system_alerts
ORDER BY timestamp DESC
LIMIT 50;

-- Create view for system health summary
CREATE OR REPLACE VIEW system_health_summary AS
SELECT 
  (SELECT COUNT(*) FROM health_checks WHERE status = 'healthy') as healthy_services,
  (SELECT COUNT(*) FROM health_checks WHERE status = 'warning') as warning_services,
  (SELECT COUNT(*) FROM health_checks WHERE status = 'critical') as critical_services,
  (SELECT COUNT(*) FROM system_alerts WHERE resolved = false) as active_alerts,
  (SELECT COUNT(*) FROM system_alerts WHERE severity = 'critical' AND resolved = false) as critical_alerts,
  (SELECT cpu_usage FROM system_metrics ORDER BY timestamp DESC LIMIT 1) as latest_cpu_usage,
  (SELECT memory_usage FROM system_metrics ORDER BY timestamp DESC LIMIT 1) as latest_memory_usage,
  (SELECT error_rate FROM system_metrics ORDER BY timestamp DESC LIMIT 1) as latest_error_rate,
  now() as timestamp;

-- Create view for metrics trends
CREATE OR REPLACE VIEW metrics_trends AS
SELECT 
  DATE_TRUNC('hour', timestamp) as hour,
  AVG(cpu_usage) as avg_cpu,
  AVG(memory_usage) as avg_memory,
  AVG(error_rate) as avg_error_rate,
  COUNT(*) as data_points
FROM system_metrics
WHERE timestamp > now() - INTERVAL '24 hours'
GROUP BY DATE_TRUNC('hour', timestamp)
ORDER BY hour DESC;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON system_metrics TO authenticated;
-- GRANT INSERT ON system_metrics TO authenticated;
-- GRANT SELECT ON health_checks TO authenticated;
-- GRANT INSERT ON health_checks TO authenticated;
-- GRANT UPDATE ON health_checks TO authenticated;
-- GRANT SELECT ON system_alerts TO authenticated;
-- GRANT INSERT ON system_alerts TO authenticated;
-- GRANT UPDATE ON system_alerts TO authenticated;
-- GRANT SELECT ON recent_alerts TO authenticated;
-- GRANT SELECT ON system_health_summary TO authenticated;
-- GRANT SELECT ON metrics_trends TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_system_metrics TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_health_check_status TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_system_alerts TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_system_overview TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_old_metrics TO authenticated;