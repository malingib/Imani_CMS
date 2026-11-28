-- Enhanced Migration Script for Supabase SQL Editor
-- Run this in your Supabase SQL Editor

-- 1. Create teams table
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create team_members table
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(church_id, team_id, user_id)
);

-- 3. Create permissions table
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Insert default permissions
INSERT INTO public.permissions (name, description, module, action, resource_type) VALUES
  ('members.read', 'View members list', 'MEMBERS', 'read', 'member'),
  ('members.create', 'Create new members', 'MEMBERS', 'create', 'member'),
  ('members.update', 'Update member information', 'MEMBERS', 'update', 'member'),
  ('members.delete', 'Delete members', 'MEMBERS', 'delete', 'member'),
  ('finance.read', 'View financial reports', 'FINANCE', 'read', 'transaction'),
  ('finance.create', 'Create transactions', 'FINANCE', 'create', 'transaction'),
  ('finance.update', 'Update transactions', 'FINANCE', 'update', 'transaction'),
  ('finance.delete', 'Delete transactions', 'FINANCE', 'delete', 'transaction'),
  ('events.read', 'View events', 'EVENTS', 'read', 'event'),
  ('events.create', 'Create events', 'EVENTS', 'create', 'event'),
  ('events.update', 'Update events', 'EVENTS', 'update', 'event'),
  ('events.delete', 'Delete events', 'EVENTS', 'delete', 'event'),
  ('groups.read', 'View groups', 'GROUPS', 'read', 'group'),
  ('groups.create', 'Create groups', 'GROUPS', 'create', 'group'),
  ('groups.update', 'Update groups', 'GROUPS', 'update', 'group'),
  ('groups.delete', 'Delete groups', 'GROUPS', 'delete', 'group'),
  ('communication.send', 'Send communications', 'COMMUNICATION', 'send', 'communication'),
  ('settings.read', 'View settings', 'SETTINGS', 'read', 'setting'),
  ('settings.update', 'Update settings', 'SETTINGS', 'update', 'setting'),
  ('billing.read', 'View billing information', 'BILLING', 'read', 'subscription'),
  ('billing.update', 'Update billing information', 'BILLING', 'update', 'subscription')
ON CONFLICT (name) DO NOTHING;

-- 5. Enable RLS for new tables
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;

-- 6. Create RLS policies
CREATE POLICY teams_tenant_access ON public.teams FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY team_members_tenant_access ON public.team_members FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY permissions_public_read ON public.permissions FOR SELECT
  USING (true);

-- 7. Create sample teams for demo church
INSERT INTO public.teams (church_id, name, description, color, created_at, updated_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Leadership Team', 'Church leadership and pastoral staff', '#6366f1', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Finance Team', 'Church financial management and accounting', '#10b981', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Ministry Team', 'Ministry and outreach coordinators', '#f59e0b', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Technical Team', 'IT and technical support', '#8b5cf6', now(), now())
ON CONFLICT (church_id, name) DO NOTHING;

-- 8. Create sample subscription events table
CREATE TABLE IF NOT EXISTS public.subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('created', 'activated', 'cancelled', 'suspended', 'resumed', 'upgraded', 'downgraded', 'renewed', 'expired', 'trial_started', 'trial_ended')),
  old_tier TEXT,
  new_tier TEXT,
  old_status TEXT,
  new_status TEXT,
  triggered_by UUID REFERENCES auth.users(id),
  reason TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Enable RLS for subscription_events
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;

-- 10. Create RLS policy for subscription_events
CREATE POLICY subscription_events_tenant_access ON public.subscription_events FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

-- 11. Create sample subscription events
INSERT INTO public.subscription_events (church_id, subscription_id, event_type, old_status, new_status, reason, metadata, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'created', null, 'active', 'Initial subscription setup', '{"tier": "pro", "monthly_fee": 3000}', now()),
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'activated', 'trialing', 'active', 'Trial period completed', '{"activation_date": "2026-07-01T09:53:00.757974+00:00"}', now())
ON CONFLICT DO NOTHING;

-- 12. Create sample payment methods table
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('mpesa', 'bank', 'card', 'cheque')),
  provider TEXT,
  account_number TEXT,
  expiry_date TIMESTAMPTZ,
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  last_used_at TIMESTAMPTZ,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 13. Enable RLS for payment_methods
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

-- 14. Create RLS policy for payment_methods
CREATE POLICY payment_methods_tenant_access ON public.payment_methods FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

-- 15. Create sample payment methods
INSERT INTO public.payment_methods (church_id, type, provider, account_number, is_default, metadata, created_at, updated_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'mpesa', 'M-PESA', '0722123456', true, '{"phone_verified": true}', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'bank', 'KCB Bank', '1234567890', false, '{"account_name": "Demo Church", "branch": "Nairobi"}', now(), now())
ON CONFLICT (church_id, type, account_number) DO NOTHING;

-- 16. Add billing fields to churches table if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'billing_plan') THEN
        ALTER TABLE public.churches ADD COLUMN billing_plan TEXT NOT NULL DEFAULT 'basic';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'billing_cycle_days') THEN
        ALTER TABLE public.churches ADD COLUMN billing_cycle_days INTEGER NOT NULL DEFAULT 30;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'trial_ends_at') THEN
        ALTER TABLE public.churches ADD COLUMN trial_ends_at TIMESTAMPTZ;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'grace_period_days') THEN
        ALTER TABLE public.churches ADD COLUMN grace_period_days INTEGER NOT NULL DEFAULT 7;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'auto_renew') THEN
        ALTER TABLE public.churches ADD COLUMN auto_renew BOOLEAN NOT NULL DEFAULT true;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'payment_method_id') THEN
        ALTER TABLE public.churches ADD COLUMN payment_method_id TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'billing_email') THEN
        ALTER TABLE public.churches ADD COLUMN billing_email TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'invoicing_preferences') THEN
        ALTER TABLE public.churches ADD COLUMN invoicing_preferences JSONB DEFAULT '{"email": true, "sms": false}'::jsonb;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'churches' AND column_name = 'custom_tier_features') THEN
        ALTER TABLE public.churches ADD COLUMN custom_tier_features JSONB DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- 17. Update demo church with billing information
UPDATE public.churches 
SET 
  billing_plan = 'pro',
  billing_cycle_days = 30,
  auto_renew = true,
  billing_email = 'billing@demochurch.com',
  invoicing_preferences = '{"email": true, "sms": false}'::jsonb,
  custom_tier_features = '{}'::jsonb,
  updated_at = now()
WHERE id = '00000000-0000-0000-0000-000000000001';

-- 18. Create sample subscription changes table
CREATE TABLE IF NOT EXISTS public.subscription_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL CHECK (change_type IN ('upgrade', 'downgrade', 'extension', 'cancellation')),
  from_tier TEXT,
  to_tier TEXT,
  requested_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  effective_date TIMESTAMPTZ,
  prorated_amount NUMERIC(10,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 19. Enable RLS for subscription_changes
ALTER TABLE public.subscription_changes ENABLE ROW LEVEL SECURITY;

-- 20. Create RLS policy for subscription_changes
CREATE POLICY subscription_changes_tenant_access ON public.subscription_changes FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

-- 21. Create sample subscription changes
INSERT INTO public.subscription_changes (church_id, subscription_id, change_type, from_tier, to_tier, notes, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'upgrade', 'basic', 'pro', 'Upgraded to Pro tier for enhanced features', now())
ON CONFLICT DO NOTHING;

-- 22. Create indexes for better performance
CREATE INDEX IF NOT EXISTS teams_church_idx ON public.teams(church_id, created_at);
CREATE INDEX IF NOT EXISTS team_members_church_idx ON public.team_members(church_id, team_id);
CREATE INDEX IF NOT EXISTS subscription_events_church_idx ON public.subscription_events(church_id, created_at);
CREATE INDEX IF NOT EXISTS payment_methods_church_idx ON public.payment_methods(church_id, is_default);
CREATE INDEX IF NOT EXISTS subscription_changes_church_idx ON public.subscription_changes(church_id, created_at);

-- 23. Create tier features table
CREATE TABLE IF NOT EXISTS public.tier_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier TEXT NOT NULL CHECK (tier IN ('basic', 'pro', 'enterprise')),
  feature_name TEXT NOT NULL,
  feature_description TEXT,
  is_available BOOLEAN NOT NULL DEFAULT true,
  limits JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tier, feature_name)
);

-- 24. Insert tier features
INSERT INTO public.tier_features (tier, feature_name, feature_description, limits) VALUES
  ('basic', 'members_management', 'Manage church members', '{"max_members": 100, "storage_mb": 100}'::jsonb),
  ('basic', 'events_management', 'Create and manage church events', '{"max_events": 10}'::jsonb),
  ('basic', 'basic_reports', 'Access basic church reports', '{"report_types": ["basic"]}'::jsonb),
  ('pro', 'advanced_members', 'Advanced member management with groups', '{"max_members": 1000, "max_groups": 50}'::jsonb),
  ('pro', 'finance_management', 'Manage church finances and transactions', '{"max_transactions": 1000}'::jsonb),
  ('pro', 'communication', 'Send bulk communications via SMS/Email', '{"monthly_sms": 1000, "monthly_emails": 500}'::jsonb),
  ('pro', 'advanced_reports', 'Advanced analytics and reporting', '{"report_types": ["financial", "attendance", "growth"]}'::jsonb),
  ('enterprise', 'unlimited_members', 'Unlimited member management', '{"max_members": null}'::jsonb),
  ('enterprise', 'unlimited_finance', 'Unlimited financial management', '{"max_transactions": null}'::jsonb),
  ('enterprise', 'priority_support', 'Priority customer support', '{"response_time": "24h"}'::jsonb),
  ('enterprise', 'custom_integrations', 'Custom API integrations', '{"api_calls": "unlimited"}'::jsonb)
ON CONFLICT (tier, feature_name) DO NOTHING;

-- 25. Enable RLS for tier_features
ALTER TABLE public.tier_features ENABLE ROW LEVEL SECURITY;

-- 26. Create RLS policy for tier_features
CREATE POLICY tier_features_public_read ON public.tier_features FOR SELECT
  USING (true);

-- 27. Create sample usage tracking table
CREATE TABLE IF NOT EXISTS public.subscription_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  metric_name TEXT NOT NULL,
  metric_value INTEGER NOT NULL,
  limit_value INTEGER,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 28. Enable RLS for subscription_usage
ALTER TABLE public.subscription_usage ENABLE ROW LEVEL SECURITY;

-- 29. Create RLS policy for subscription_usage
CREATE POLICY subscription_usage_tenant_access ON public.subscription_usage FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

-- 30. Create sample usage data
INSERT INTO public.subscription_usage (church_id, subscription_id, metric_name, metric_value, limit_value, period_start, period_end, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'members_count', 45, 1000, now() - interval '30 days', now(), now()),
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'events_count', 8, 100, now() - interval '30 days', now(), now()),
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'transactions_count', 120, 1000, now() - interval '30 days', now(), now())
ON CONFLICT DO NOTHING;

-- 31. Create indexes for usage tracking
CREATE INDEX IF NOT EXISTS subscription_usage_church_period_idx ON public.subscription_usage(church_id, period_start, period_end);

-- Final confirmation
SELECT 'Enhanced migrations completed successfully!' as message;