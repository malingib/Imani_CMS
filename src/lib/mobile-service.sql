-- Create device_registrations table
CREATE TABLE IF NOT EXISTS device_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  device_token TEXT NOT NULL,
  device_info JSONB DEFAULT '{}',
  last_active TIMESTAMP WITH TIME ZONE DEFAULT now(),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create push_notifications table
CREATE TABLE IF NOT EXISTS push_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  type TEXT NOT NULL CHECK (type IN ('info', 'warning', 'error', 'success')),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high')),
  scheduled_at TIMESTAMP WITH TIME ZONE,
  sent_at TIMESTAMP WITH TIME ZONE,
  read_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'read', 'failed')),
  device_token TEXT,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create offline_syncs table
CREATE TABLE IF NOT EXISTS offline_syncs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  sync_type TEXT NOT NULL CHECK (sync_type IN ('upload', 'download')),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  data JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  synced_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_device_registrations_user_id ON device_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_device_registrations_device_id ON device_registrations(device_id);
CREATE INDEX IF NOT EXISTS idx_device_registrations_platform ON device_registrations(platform);
CREATE INDEX IF NOT EXISTS idx_device_registrations_is_active ON device_registrations(is_active);
CREATE INDEX IF NOT EXISTS idx_device_registrations_last_active ON device_registrations(last_active);

CREATE INDEX IF NOT EXISTS idx_push_notifications_user_id ON push_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_push_notifications_status ON push_notifications(status);
CREATE INDEX IF NOT EXISTS idx_push_notifications_type ON push_notifications(type);
CREATE INDEX IF NOT EXISTS idx_push_notifications_read_at ON push_notifications(read_at);
CREATE INDEX IF NOT EXISTS idx_push_notifications_sent_at ON push_notifications(sent_at);
CREATE INDEX IF NOT EXISTS idx_push_notifications_scheduled_at ON push_notifications(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_offline_syncs_user_id ON offline_syncs(user_id);
CREATE INDEX IF NOT EXISTS idx_offline_syncs_device_id ON offline_syncs(device_id);
CREATE INDEX IF NOT EXISTS idx_offline_syncs_status ON offline_syncs(status);
CREATE INDEX IF NOT EXISTS idx_offline_syncs_sync_type ON offline_syncs(sync_type);
CREATE INDEX IF NOT EXISTS idx_offline_syncs_entity_type ON offline_syncs(entity_type);
CREATE INDEX IF NOT EXISTS idx_offline_syncs_created_at ON offline_syncs(created_at);

-- Enable RLS
ALTER TABLE device_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE offline_syncs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view their own device registrations
CREATE POLICY "View own device registrations" ON device_registrations
  FOR SELECT USING (
    user_id = auth.uid()::text
  );

-- Users can register their own devices
CREATE POLICY "Register own device" ON device_registrations
  FOR INSERT WITH CHECK (
    user_id = auth.uid()::text
  );

-- Users can update their own device registrations
CREATE POLICY "Update own device registration" ON device_registrations
  FOR UPDATE USING (
    user_id = auth.uid()::text
  );

-- Users can view their own notifications
CREATE POLICY "View own notifications" ON push_notifications
  FOR SELECT USING (
    user_id = auth.uid()::text
  );

-- System can insert notifications
CREATE POLICY "Insert push notification" ON push_notifications
  FOR INSERT WITH CHECK (true);

-- Users can mark their notifications as read
CREATE POLICY "Update own notification" ON push_notifications
  FOR UPDATE USING (
    user_id = auth.uid()::text
  );

-- Users can view their own offline syncs
CREATE POLICY "View own offline syncs" ON offline_syncs
  FOR SELECT USING (
    user_id = auth.uid()::text
  );

-- Users can insert their own offline syncs
CREATE POLICY "Insert own offline sync" ON offline_syncs
  FOR INSERT WITH CHECK (
    user_id = auth.uid()::text
  );

-- Users can update their own offline syncs
CREATE POLICY "Update own offline sync" ON offline_syncs
  FOR UPDATE USING (
    user_id = auth.uid()::text
  );

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_device_registrations_updated_at 
  BEFORE UPDATE ON device_registrations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create function to get user's devices
CREATE OR REPLACE FUNCTION get_user_devices(p_user_id TEXT)
RETURNS TABLE(
  id UUID,
  device_id TEXT,
  platform TEXT,
  device_token TEXT,
  device_info JSONB,
  last_active TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    device_id,
    platform,
    device_token,
    device_info,
    last_active,
    is_active,
    created_at,
    updated_at
  FROM device_registrations
  WHERE user_id = p_user_id AND is_active = true
  ORDER BY last_active DESC;
END;
$$ LANGUAGE plpgsql;

-- Create function to get user's notifications
CREATE OR REPLACE FUNCTION get_user_notifications(
  p_user_id TEXT,
  p_status TEXT DEFAULT NULL,
  p_read BOOLEAN DEFAULT NULL,
  p_limit INTEGER DEFAULT 50
)
RETURNS TABLE(
  id UUID,
  title TEXT,
  message TEXT,
  data JSONB,
  type TEXT,
  priority TEXT,
  scheduled_at TIMESTAMP WITH TIME ZONE,
  sent_at TIMESTAMP WITH TIME ZONE,
  read_at TIMESTAMP WITH TIME ZONE,
  status TEXT,
  platform TEXT,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    title,
    message,
    data,
    type,
    priority,
    scheduled_at,
    sent_at,
    read_at,
    status,
    platform,
    created_at
  FROM push_notifications
  WHERE user_id = p_user_id
  AND (p_status IS NULL OR status = p_status)
  AND (p_read IS NULL OR (p_read = true AND read_at IS NOT NULL) OR (p_read = false AND read_at IS NULL))
  ORDER BY created_at DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create function to get pending offline syncs
CREATE OR REPLACE FUNCTION get_pending_offline_syncs(p_device_id TEXT)
RETURNS TABLE(
  id UUID,
  user_id TEXT,
  sync_type TEXT,
  entity_type TEXT,
  entity_id TEXT,
  action TEXT,
  data JSONB,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    user_id,
    sync_type,
    entity_type,
    entity_id,
    action,
    data,
    created_at
  FROM offline_syncs
  WHERE device_id = p_device_id AND status = 'pending'
  ORDER BY created_at ASC;
END;
$$ LANGUAGE plpgsql;

-- Create function to mark notification as read
CREATE OR REPLACE FUNCTION mark_notification_as_read(p_notification_id UUID, p_user_id TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE push_notifications
  SET read_at = now(),
      status = 'read'
  WHERE id = p_notification_id AND user_id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to cleanup old notifications
CREATE OR REPLACE FUNCTION cleanup_old_notifications(p_days INTEGER DEFAULT 30)
RETURNS TABLE(
  deleted_rows INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(*)::INTEGER as deleted_rows
  FROM push_notifications
  WHERE created_at < now() - INTERVAL '1 day' * p_days
  AND status IN ('read', 'sent');
END;
$$ LANGUAGE plpgsql;

-- Create function to cleanup old offline syncs
CREATE OR REPLACE FUNCTION cleanup_old_offline_syncs(p_days INTEGER DEFAULT 7)
RETURNS TABLE(
  deleted_rows INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(*)::INTEGER as deleted_rows
  FROM offline_syncs
  WHERE created_at < now() - INTERVAL '1 day' * p_days
  AND status IN ('synced', 'failed');
END;
$$ LANGUAGE plpgsql;

-- Create view for active devices
CREATE OR REPLACE VIEW active_devices AS
SELECT 
  id,
  user_id,
  device_id,
  platform,
  last_active,
  device_info
FROM device_registrations
WHERE is_active = true
ORDER BY last_active DESC;

-- Create view for unread notifications
CREATE OR REPLACE VIEW unread_notifications AS
SELECT 
  id,
  user_id,
  title,
  message,
  type,
  priority,
  created_at
FROM push_notifications
WHERE read_at IS NULL
ORDER BY created_at DESC;

-- Create view for sync status
CREATE OR REPLACE VIEW sync_status AS
SELECT 
  device_id,
  COUNT(*) as total_syncs,
  COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_syncs,
  COUNT(CASE WHEN status = 'synced' THEN 1 END) as synced_syncs,
  COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_syncs,
  MAX(created_at) as last_sync
FROM offline_syncs
GROUP BY device_id
ORDER BY last_sync DESC;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON device_registrations TO authenticated;
-- GRANT INSERT ON device_registrations TO authenticated;
-- GRANT UPDATE ON device_registrations TO authenticated;
-- GRANT SELECT ON push_notifications TO authenticated;
-- GRANT INSERT ON push_notifications TO authenticated;
-- GRANT UPDATE ON push_notifications TO authenticated;
-- GRANT SELECT ON offline_syncs TO authenticated;
-- GRANT INSERT ON offline_syncs TO authenticated;
-- GRANT UPDATE ON offline_syncs TO authenticated;
-- GRANT SELECT ON active_devices TO authenticated;
-- GRANT SELECT ON unread_notifications TO authenticated;
-- GRANT SELECT ON sync_status TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_user_devices TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_user_notifications TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_pending_offline_syncs TO authenticated;
-- GRANT EXECUTE ON FUNCTION mark_notification_as_read TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_old_notifications TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_old_offline_syncs TO authenticated;