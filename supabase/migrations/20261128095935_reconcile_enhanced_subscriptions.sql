-- Enhanced Subscription Management with Renewals and Suspensions
-- Lifecycle events, usage metering, payment methods, tier features and changes.

-- ---------------------------------------------------------------------------
-- Billing fields on churches
-- ---------------------------------------------------------------------------
ALTER TABLE public.churches
  ADD COLUMN IF NOT EXISTS billing_plan TEXT NOT NULL DEFAULT 'basic',
  ADD COLUMN IF NOT EXISTS billing_cycle_days INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS grace_period_days INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS payment_method_id UUID,
  ADD COLUMN IF NOT EXISTS billing_email TEXT,
  ADD COLUMN IF NOT EXISTS invoicing_preferences JSONB DEFAULT '{"email": true, "sms": false}'::jsonb,
  ADD COLUMN IF NOT EXISTS custom_tier_features JSONB DEFAULT '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- Lifecycle / metering / payments
-- ---------------------------------------------------------------------------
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
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (church_id, type, account_number)
);

CREATE TABLE IF NOT EXISTS public.payment_failures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  failure_reason TEXT NOT NULL,
  failure_details JSONB,
  retry_count INTEGER DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tier_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier TEXT NOT NULL CHECK (tier IN ('basic', 'pro', 'enterprise')),
  feature_name TEXT NOT NULL,
  feature_description TEXT,
  is_available BOOLEAN NOT NULL DEFAULT true,
  limits JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (tier, feature_name)
);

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

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_failures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_events_tenant_access ON public.subscription_events;
CREATE POLICY subscription_events_tenant_access ON public.subscription_events FOR ALL TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));

DROP POLICY IF EXISTS subscription_usage_tenant_access ON public.subscription_usage;
CREATE POLICY subscription_usage_tenant_access ON public.subscription_usage FOR ALL TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR', 'TREASURER']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));

DROP POLICY IF EXISTS payment_methods_tenant_access ON public.payment_methods;
CREATE POLICY payment_methods_tenant_access ON public.payment_methods FOR ALL TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'TREASURER']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN']));

DROP POLICY IF EXISTS payment_failures_tenant_access ON public.payment_failures;
CREATE POLICY payment_failures_tenant_access ON public.payment_failures FOR ALL TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'TREASURER']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN']));

DROP POLICY IF EXISTS tier_features_public_read ON public.tier_features;
CREATE POLICY tier_features_public_read ON public.tier_features FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS subscription_changes_tenant_access ON public.subscription_changes;
CREATE POLICY subscription_changes_tenant_access ON public.subscription_changes FOR ALL TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));

REVOKE ALL ON TABLE public.subscription_events, public.subscription_usage, public.payment_methods, public.payment_failures, public.tier_features, public.subscription_changes FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.subscription_events, public.subscription_usage, public.payment_methods, public.payment_failures, public.subscription_changes TO authenticated;
GRANT SELECT ON TABLE public.tier_features TO authenticated;

-- ---------------------------------------------------------------------------
-- Tier feature catalogue
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS subscription_events_church_idx ON public.subscription_events(church_id, created_at);
CREATE INDEX IF NOT EXISTS subscription_events_subscription_idx ON public.subscription_events(subscription_id, created_at);
CREATE INDEX IF NOT EXISTS subscription_usage_church_period_idx ON public.subscription_usage(church_id, period_start, period_end);
CREATE INDEX IF NOT EXISTS payment_methods_church_idx ON public.payment_methods(church_id, is_default);
CREATE INDEX IF NOT EXISTS payment_failures_church_retry_idx ON public.payment_failures(church_id, next_retry_at);
CREATE INDEX IF NOT EXISTS subscription_changes_church_effective_idx ON public.subscription_changes(church_id, effective_date);
CREATE INDEX IF NOT EXISTS tier_features_tier_idx ON public.tier_features(tier);
