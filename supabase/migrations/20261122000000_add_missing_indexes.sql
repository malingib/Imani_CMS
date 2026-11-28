-- Add performance indexes for frequently queried columns

-- High priority indexes for member management
CREATE INDEX IF NOT EXISTS idx_members_church_status ON members(church_id, status);
CREATE INDEX IF NOT EXISTS idx_members_church_created ON members(church_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_email_church ON members(email, church_id);
CREATE INDEX IF NOT EXISTS idx_members_phone_church ON members(phone, church_id);

-- High priority indexes for financial data
CREATE INDEX IF NOT EXISTS idx_transactions_church_date ON transactions(church_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_member_id ON transactions(member_id);
CREATE INDEX IF NOT EXISTS idx_transactions_church_category ON transactions(church_id, category);
CREATE INDEX IF NOT EXISTS idx_transactions_church_source ON transactions(church_id, source);

-- High priority indexes for events
CREATE INDEX IF NOT EXISTS idx_events_church_date ON church_events(church_id, date);
CREATE INDEX IF NOT EXISTS idx_events_church_type ON church_events(church_id, type);

-- Indexes for groups and relationships
CREATE INDEX IF NOT EXISTS idx_groups_church_created ON groups(church_id, created_at DESC);
-- (removed: duplicates an existing index from an earlier migration)
-- (removed: duplicates an existing index from an earlier migration)
CREATE INDEX IF NOT EXISTS idx_households_church_created ON households(church_id, created_at DESC);

-- Financial indexes
-- (removed: duplicates an existing index from an earlier migration)
-- (removed: duplicates an existing index from an earlier migration)
CREATE INDEX IF NOT EXISTS idx_expenses_church_date ON expenses(church_id, expense_date);

-- Communication indexes
CREATE INDEX IF NOT EXISTS idx_communications_church_date ON communications(church_id, date);
CREATE INDEX IF NOT EXISTS idx_communications_church_status ON communications(church_id, status);

-- Notification indexes
CREATE INDEX IF NOT EXISTS idx_notifications_church_user ON notifications(church_id, user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_church_read ON notifications(church_id, read);

-- Audit log indexes
-- (removed: duplicates an existing index from an earlier migration)
CREATE INDEX IF NOT EXISTS idx_audit_logs_church_severity ON audit_logs(church_id, severity);

-- Foreign key indexes (for referential integrity)
CREATE INDEX IF NOT EXISTS idx_transactions_fund_id ON transactions(fund_id);
CREATE INDEX IF NOT EXISTS idx_transactions_project_id ON transactions(project_id);
-- (removed: duplicates an existing index from an earlier migration)
-- (removed: duplicates an existing index from an earlier migration)
CREATE INDEX IF NOT EXISTS idx_sermons_event_id ON sermons(event_id);
CREATE INDEX IF NOT EXISTS idx_households_primary_member ON households(primary_member_id);

-- Composite indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_members_church_status_created ON members(church_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_church_date_category ON transactions(church_id, date, category);
CREATE INDEX IF NOT EXISTS idx_communications_church_type_date ON communications(church_id, type, date);

-- Add comments for documentation
COMMENT ON INDEX idx_members_church_status IS 'Optimized for filtering members by church and status';
COMMENT ON INDEX idx_transactions_church_date IS 'Optimized for financial reports by date';