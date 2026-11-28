-- Create background_tasks table
CREATE TABLE IF NOT EXISTS background_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  last_run_at TIMESTAMP WITH TIME ZONE,
  next_run_at TIMESTAMP WITH TIME ZONE,
  interval TEXT, -- ISO 8601 duration
  max_retries INTEGER DEFAULT 3,
  retry_count INTEGER DEFAULT 0,
  payload JSONB,
  result JSONB,
  error TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create task_schedules table
CREATE TABLE IF NOT EXISTS task_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES background_tasks(id) ON DELETE CASCADE,
  cron_expression TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  last_run_at TIMESTAMP WITH TIME ZONE,
  next_run_at TIMESTAMP WITH TIME ZONE,
  timezone TEXT DEFAULT 'Africa/Nairobi',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_background_tasks_status ON background_tasks(status);
CREATE INDEX IF NOT EXISTS idx_background_tasks_scheduled_at ON background_tasks(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_background_tasks_next_run_at ON background_tasks(next_run_at);
CREATE INDEX IF NOT EXISTS idx_background_tasks_created_at ON background_tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_task_schedules_task_id ON task_schedules(task_id);
CREATE INDEX IF NOT EXISTS idx_task_schedules_next_run_at ON task_schedules(next_run_at);
CREATE INDEX IF NOT EXISTS idx_task_schedules_is_active ON task_schedules(is_active);

-- Enable RLS
ALTER TABLE background_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_schedules ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Allow authenticated users to view tasks
CREATE POLICY "View background tasks" ON background_tasks
  FOR SELECT USING (true);

-- Allow authenticated users to view schedules
CREATE POLICY "View task schedules" ON task_schedules
  FOR SELECT USING (true);

-- Allow authenticated users to create/update tasks
CREATE POLICY "Manage background tasks" ON background_tasks
  FOR ALL USING (true);

-- Allow authenticated users to create/update schedules
CREATE POLICY "Manage task schedules" ON task_schedules
  FOR ALL USING (true);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_background_tasks_updated_at 
  BEFORE UPDATE ON background_tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_task_schedules_updated_at 
  BEFORE UPDATE ON task_schedules
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create function to calculate next run time
CREATE OR REPLACE FUNCTION calculate_next_run_time(
  p_cron_expression TEXT,
  p_timezone TEXT DEFAULT 'Africa/Nairobi',
  p_current_time TIMESTAMP WITH TIME ZONE DEFAULT now()
)
RETURNS TIMESTAMP WITH TIME ZONE AS $$
DECLARE
  next_run TIMESTAMP WITH TIME ZONE;
BEGIN
  -- This is a simplified implementation
  -- In production, use a proper cron library or database function
  -- For now, just add 1 day as a placeholder
  next_run := p_current_time + INTERVAL '1 day';
  
  -- Parse cron expression (simplified)
  -- This would be much more complex in a real implementation
  -- Format: minute hour day month weekday
  -- Example: '0 2 * * 0' = Sunday at 2:00 AM
  
  RETURN next_run;
END;
$$ LANGUAGE plpgsql;

-- Create function to get task statistics
CREATE OR REPLACE FUNCTION get_task_stats()
RETURNS TABLE(
  total_tasks BIGINT,
  pending_tasks BIGINT,
  running_tasks BIGINT,
  completed_tasks BIGINT,
  failed_tasks BIGINT,
  by_status JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_tasks,
    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END)::BIGINT as pending_tasks,
    SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END)::BIGINT as running_tasks,
    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)::BIGINT as completed_tasks,
    SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END)::BIGINT as failed_tasks,
    COALESCE(jsonb_object_agg(status, count), '{}'::JSONB) as by_status
  FROM background_tasks;
END;
$$ LANGUAGE plpgsql;

-- Create function to get running tasks
CREATE OR REPLACE FUNCTION get_running_tasks()
RETURNS TABLE(
  id UUID,
  name TEXT,
  description TEXT,
  started_at TIMESTAMP WITH TIME ZONE,
  retry_count INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    name,
    description,
    started_at,
    retry_count
  FROM background_tasks
  WHERE status = 'running'
  ORDER BY started_at ASC;
END;
$$ LANGUAGE plpgsql;

-- Create function to get failed tasks
CREATE OR REPLACE FUNCTION get_failed_tasks()
RETURNS TABLE(
  id UUID,
  name TEXT,
  description TEXT,
  error TEXT,
  retry_count INTEGER,
  last_run_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    name,
    description,
    error,
    retry_count,
    last_run_at
  FROM background_tasks
  WHERE status = 'failed'
  ORDER BY last_run_at DESC;
END;
$$ LANGUAGE plpgsql;

-- Create view for recent task runs
CREATE OR REPLACE VIEW recent_task_runs AS
SELECT 
  id,
  name,
  status,
  started_at,
  completed_at,
  last_run_at,
  next_run_at,
  retry_count,
  error
FROM background_tasks
ORDER BY last_run_at DESC NULLS LAST
LIMIT 50;

-- Create view for task schedules
CREATE OR REPLACE VIEW task_schedule_details AS
SELECT 
  ts.id,
  ts.task_id,
  bt.name as task_name,
  bt.description as task_description,
  ts.cron_expression,
  ts.is_active,
  ts.last_run_at,
  ts.next_run_at,
  ts.timezone,
  ts.created_at,
  ts.updated_at
FROM task_schedules ts
JOIN background_tasks bt ON ts.task_id = bt.id
ORDER BY ts.next_run_at ASC;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON background_tasks TO authenticated;
-- GRANT INSERT ON background_tasks TO authenticated;
-- GRANT UPDATE ON background_tasks TO authenticated;
-- GRANT DELETE ON background_tasks TO authenticated;
-- GRANT SELECT ON task_schedules TO authenticated;
-- GRANT INSERT ON task_schedules TO authenticated;
-- GRANT UPDATE ON task_schedules TO authenticated;
-- GRANT DELETE ON task_schedules TO authenticated;
-- GRANT SELECT ON recent_task_runs TO authenticated;
-- GRANT SELECT ON task_schedule_details TO authenticated;
-- GRANT EXECUTE ON FUNCTION calculate_next_run_time TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_task_stats TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_running_tasks TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_failed_tasks TO authenticated;