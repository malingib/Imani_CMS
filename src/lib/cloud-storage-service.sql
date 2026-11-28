-- Create file_metadata table
CREATE TABLE IF NOT EXISTS file_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  size BIGINT NOT NULL,
  type TEXT NOT NULL,
  url TEXT NOT NULL,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  uploaded_by TEXT NOT NULL,
  church_id UUID NOT NULL REFERENCES churches(id) ON DELETE CASCADE,
  description TEXT,
  tags TEXT[] DEFAULT '{}',
  metadata JSONB DEFAULT '{}'
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_file_metadata_church_id ON file_metadata(church_id);
CREATE INDEX IF NOT EXISTS idx_file_metadata_type ON file_metadata(type);
CREATE INDEX IF NOT EXISTS idx_file_metadata_uploaded_at ON file_metadata(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_file_metadata_uploaded_by ON file_metadata(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_file_metadata_tags ON file_metadata USING gin(tags);
CREATE INDEX IF NOT EXISTS idx_file_metadata_metadata ON file_metadata USING gin(metadata);

-- Enable RLS
ALTER TABLE file_metadata ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view files from their own church
CREATE POLICY "View church files" ON file_metadata
  FOR SELECT USING (
    church_id = app_church_id()::uuid
  );

-- Users can upload files to their church
CREATE POLICY "Upload church file" ON file_metadata
  FOR INSERT WITH CHECK (
    church_id = app_church_id()::uuid
  );

-- Users can update files they uploaded (or admins can update any)
CREATE POLICY "Update church file" ON file_metadata
  FOR UPDATE USING (
    church_id = app_church_id()::uuid OR
    uploaded_by = auth.uid()::text
  );

-- Users can delete files they uploaded (or admins can delete any)
CREATE POLICY "Delete church file" ON file_metadata
  FOR DELETE USING (
    church_id = app_church_id()::uuid OR
    uploaded_by = auth.uid()::text
  );

-- Create function to get file storage statistics
CREATE OR REPLACE FUNCTION get_file_stats(p_church_id UUID DEFAULT NULL)
RETURNS TABLE(
  total_files BIGINT,
  total_size BIGINT,
  by_type JSONB,
  by_folder JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH file_stats AS (
    SELECT 
      church_id,
      type,
      name,
      size,
      church_id as church
    FROM file_metadata
    WHERE p_church_id IS NULL OR church_id = p_church_id
  )
  SELECT 
    COUNT(*)::BIGINT as total_files,
    COALESCE(SUM(size), 0)::BIGINT as total_size,
    COALESCE(jsonb_object_agg(type, count), '{}'::JSONB) as by_type,
    COALESCE(jsonb_object_agg(folder, count), '{}'::JSONB) as by_folder
  FROM (
    SELECT 
      type,
      (split_part(name, '/', 1)) as folder,
      COUNT(*) as count
    FROM file_stats
    GROUP BY type, folder
  ) subq;
END;
$$ LANGUAGE plpgsql;

-- Create function to search files
CREATE OR REPLACE FUNCTION search_files(
  p_query TEXT DEFAULT '',
  p_church_id UUID DEFAULT NULL,
  p_limit INTEGER DEFAULT 50
)
RETURNS TABLE(
  id UUID,
  name TEXT,
  size BIGINT,
  type TEXT,
  url TEXT,
  uploaded_at TIMESTAMP WITH TIME ZONE,
  uploaded_by TEXT,
  description TEXT,
  tags TEXT[],
  metadata JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    fm.id,
    fm.name,
    fm.size,
    fm.type,
    fm.url,
    fm.uploaded_at,
    fm.uploaded_by,
    fm.description,
    fm.tags,
    fm.metadata
  FROM file_metadata fm
  WHERE 
    (p_church_id IS NULL OR fm.church_id = p_church_id) AND
    (
      fm.name ILIKE '%' || p_query || '%' OR
      fm.description ILIKE '%' || p_query || '%' OR
      fm.tags::text ILIKE '%' || p_query || '%'
    )
  ORDER BY fm.uploaded_at DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create function to clean up old files (older than 1 year)
CREATE OR REPLACE FUNCTION cleanup_old_files(p_days INTEGER DEFAULT 365)
RETURNS TABLE(
  file_id UUID,
  file_name TEXT,
  deleted_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  WITH files_to_delete AS (
    SELECT id, name
    FROM file_metadata
    WHERE uploaded_at < now() - INTERVAL '1 day' * p_days
  )
  DELETE FROM file_metadata
  WHERE id IN (SELECT id FROM files_to_delete)
  RETURNING id, name, now() as deleted_at;
END;
$$ LANGUAGE plpgsql;

-- Create view for recent files
CREATE OR REPLACE VIEW recent_files AS
SELECT 
  id,
  name,
  size,
  type,
  url,
  uploaded_at,
  uploaded_by,
  church_id,
  description,
  tags
FROM file_metadata
ORDER BY uploaded_at DESC
LIMIT 100;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON file_metadata TO authenticated;
-- GRANT INSERT ON file_metadata TO authenticated;
-- GRANT UPDATE ON file_metadata TO authenticated;
-- GRANT DELETE ON file_metadata TO authenticated;
-- GRANT SELECT ON recent_files TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_file_stats TO authenticated;
-- GRANT EXECUTE ON FUNCTION search_files TO authenticated;
-- GRANT EXECUTE ON FUNCTION cleanup_old_files TO authenticated;