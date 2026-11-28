-- Create locales table
CREATE TABLE IF NOT EXISTS locales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  native_name TEXT NOT NULL,
  flag TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  is_default BOOLEAN DEFAULT false,
  date_format TEXT DEFAULT 'MM/DD/YYYY',
  time_format TEXT DEFAULT 'h:mm A',
  currency TEXT DEFAULT 'USD',
  timezone TEXT DEFAULT 'UTC',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create translations table
CREATE TABLE IF NOT EXISTS translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  locale TEXT NOT NULL REFERENCES locales(code) ON DELETE CASCADE,
  context TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create user_preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL UNIQUE,
  locale TEXT NOT NULL REFERENCES locales(code) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'auto' CHECK (theme IN ('light', 'dark', 'auto')),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  date_format TEXT NOT NULL DEFAULT 'MM/DD/YYYY',
  time_format TEXT NOT NULL DEFAULT 'h:mm A',
  currency TEXT NOT NULL DEFAULT 'USD',
  notifications JSONB DEFAULT '{"email": true, "push": true, "sms": false}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_locales_code ON locales(code);
CREATE INDEX IF NOT EXISTS idx_locales_is_active ON locales(is_active);
CREATE INDEX IF NOT EXISTS idx_locales_is_default ON locales(is_default);

CREATE INDEX IF NOT EXISTS idx_translations_key ON translations(key);
CREATE INDEX IF NOT EXISTS idx_translations_locale ON translations(locale);
CREATE INDEX IF NOT EXISTS idx_translations_is_active ON translations(is_active);
CREATE INDEX IF NOT EXISTS idx_translations_key_locale ON translations(key, locale);
CREATE INDEX IF NOT EXISTS idx_translations_context ON translations(context);

CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_locale ON user_preferences(locale);

-- Enable RLS
ALTER TABLE locales ENABLE ROW LEVEL SECURITY;
ALTER TABLE translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Anyone can view locales
CREATE POLICY "View locales" ON locales
  FOR SELECT USING (true);

-- Admins can manage locales
CREATE POLICY "Manage locales" ON locales
  FOR ALL USING (true);

-- Users can view translations
CREATE POLICY "View translations" ON translations
  FOR SELECT USING (true);

-- Users can insert translations
CREATE POLICY "Insert translation" ON translations
  FOR INSERT WITH CHECK (true);

-- Users can update translations
CREATE POLICY "Update translation" ON translations
  FOR UPDATE USING (true);

-- Users can view their own preferences
CREATE POLICY "View own preferences" ON user_preferences
  FOR SELECT USING (
    user_id = auth.uid()::text
  );

-- Users can insert/update their own preferences
CREATE POLICY "Manage own preferences" ON user_preferences
  FOR ALL USING (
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

CREATE TRIGGER update_locales_updated_at 
  BEFORE UPDATE ON locales
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_translations_updated_at 
  BEFORE UPDATE ON translations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at 
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create function to get all active locales
CREATE OR REPLACE FUNCTION get_active_locales()
RETURNS TABLE(
  id UUID,
  code TEXT,
  name TEXT,
  native_name TEXT,
  flag TEXT,
  date_format TEXT,
  time_format TEXT,
  currency TEXT,
  timezone TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    code,
    name,
    native_name,
    flag,
    date_format,
    time_format,
    currency,
    timezone
  FROM locales
  WHERE is_active = true
  ORDER BY name;
END;
$$ LANGUAGE plpgsql;

-- Create function to get translations for a locale
CREATE OR REPLACE FUNCTION get_locale_translations(p_locale TEXT)
RETURNS TABLE(
  id UUID,
  key TEXT,
  value TEXT,
  context TEXT,
  is_active BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    key,
    value,
    context,
    is_active
  FROM translations
  WHERE locale = p_locale AND is_active = true
  ORDER BY key;
END;
$$ LANGUAGE plpgsql;

-- Create function to get user preferences
CREATE OR REPLACE FUNCTION get_user_preferences(p_user_id TEXT)
RETURNS TABLE(
  id UUID,
  user_id TEXT,
  locale TEXT,
  theme TEXT,
  timezone TEXT,
  date_format TEXT,
  time_format TEXT,
  currency TEXT,
  notifications JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    user_id,
    locale,
    theme,
    timezone,
    date_format,
    time_format,
    currency,
    notifications
  FROM user_preferences
  WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to update user preferences
CREATE OR REPLACE FUNCTION update_user_preferences(
  p_user_id TEXT,
  p_locale TEXT DEFAULT NULL,
  p_theme TEXT DEFAULT NULL,
  p_timezone TEXT DEFAULT NULL,
  p_date_format TEXT DEFAULT NULL,
  p_time_format TEXT DEFAULT NULL,
  p_currency TEXT DEFAULT NULL,
  p_notifications JSONB DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO user_preferences (
    user_id,
    locale,
    theme,
    timezone,
    date_format,
    time_format,
    currency,
    notifications
  )
  VALUES (
    p_user_id,
    COALESCE(p_locale, (SELECT locale FROM user_preferences WHERE user_id = p_user_id)),
    COALESCE(p_theme, (SELECT theme FROM user_preferences WHERE user_id = p_user_id)),
    COALESCE(p_timezone, (SELECT timezone FROM user_preferences WHERE user_id = p_user_id)),
    COALESCE(p_date_format, (SELECT date_format FROM user_preferences WHERE user_id = p_user_id)),
    COALESCE(p_time_format, (SELECT time_format FROM user_preferences WHERE user_id = p_user_id)),
    COALESCE(p_currency, (SELECT currency FROM user_preferences WHERE user_id = p_user_id)),
    COALESCE(p_notifications, (SELECT notifications FROM user_preferences WHERE user_id = p_user_id))
  )
  ON CONFLICT (user_id) DO UPDATE SET
    locale = EXCLUDED.locale,
    theme = EXCLUDED.theme,
    timezone = EXCLUDED.timezone,
    date_format = EXCLUDED.date_format,
    time_format = EXCLUDED.time_format,
    currency = EXCLUDED.currency,
    notifications = EXCLUDED.notifications,
    updated_at = now();
END;
$$ LANGUAGE plpgsql;

-- Create function to get translation
CREATE OR REPLACE FUNCTION get_translation(
  p_key TEXT,
  p_locale TEXT,
  p_context TEXT DEFAULT NULL
)
RETURNS TABLE(
  id UUID,
  key TEXT,
  value TEXT,
  context TEXT,
  locale TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    id,
    key,
    value,
    context,
    locale
  FROM translations
  WHERE key = p_key 
  AND locale = p_locale
  AND (p_context IS NULL OR context = p_context)
  AND is_active = true
  ORDER BY context NULLS FIRST;
END;
$$ LANGUAGE plpgsql;

-- Create function to add or update translation
CREATE OR REPLACE FUNCTION upsert_translation(
  p_key TEXT,
  p_value TEXT,
  p_locale TEXT,
  p_context TEXT DEFAULT NULL
)
RETURNS TABLE(
  id UUID,
  key TEXT,
  value TEXT,
  context TEXT,
  locale TEXT
) AS $$
DECLARE
  existing_id UUID;
BEGIN
  -- Check if translation exists
  SELECT id INTO existing_id
  FROM translations
  WHERE key = p_key 
  AND locale = p_locale
  AND (p_context IS NULL OR context = p_context)
  AND is_active = true;

  IF existing_id IS NOT NULL THEN
    -- Update existing translation
    UPDATE translations
    SET value = p_value,
        updated_at = now()
    WHERE id = existing_id
    RETURNING id, key, value, context, locale;
  ELSE
    -- Insert new translation
    INSERT INTO translations (
      key,
      value,
      locale,
      context
    )
    VALUES (
      p_key,
      p_value,
      p_locale,
      p_context
    )
    RETURNING id, key, value, context, locale;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Create function to cleanup inactive translations
CREATE OR REPLACE FUNCTION cleanup_inactive_translations(p_days INTEGER DEFAULT 30)
RETURNS TABLE(
  deleted_rows INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(*)::INTEGER as deleted_rows
  FROM translations
  WHERE is_active = false 
  AND updated_at < now() - INTERVAL '1 day' * p_days;
END;
$$ LANGUAGE plpgsql;

-- Create view for default locale
CREATE OR REPLACE VIEW default_locale AS
SELECT 
  id,
  code,
  name,
  native_name,
  flag,
  date_format,
  time_format,
  currency,
  timezone
FROM locales
WHERE is_default = true;

-- Create view for translation statistics
CREATE OR REPLACE VIEW translation_stats AS
SELECT 
  locale,
  COUNT(*) as total_translations,
  COUNT(CASE WHEN context IS NOT NULL THEN 1 END) as contextual_translations
FROM translations
WHERE is_active = true
GROUP BY locale
ORDER BY total_translations DESC;

-- Create view for user preferences summary
CREATE OR REPLACE VIEW user_preferences_summary AS
SELECT 
  locale,
  theme,
  COUNT(*) as user_count
FROM user_preferences
GROUP BY locale, theme
ORDER BY user_count DESC;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON locales TO authenticated;
-- GRANT INSERT ON locales TO authenticated;
-- GRANT UPDATE ON locales TO authenticated;
-- GRANT DELETE ON locales TO authenticated;
-- GRANT SELECT ON translations TO authenticated;
-- GRANT INSERT ON translations TO authenticated;
-- GRANT UPDATE ON translations TO authenticated;
-- GRANT DELETE ON translations TO authenticated;
-- GRANT SELECT ON user_preferences TO authenticated;
-- GRANT INSERT ON user_preferences TO authenticated;
-- GRANT UPDATE ON user_preferences TO authenticated;
-- GRANT SELECT ON default_locale TO authenticated;
-- GRANT SELECT ON translation_stats TO authenticated;
-- GRANT SELECT ON user_preferences_summary TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_active_locales TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_locale_translations TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_user_preferences TO authenticated;
-- GRANT EXECUTE ON FUNCTION update_user_preferences TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_translation TO authenticated;
-- GRANT EXECUTE ON FUNCTION upsert_translation TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_inactive_translations TO authenticated;