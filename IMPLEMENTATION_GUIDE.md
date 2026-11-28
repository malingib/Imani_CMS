# Complete Implementation Guide for Enhanced Features

## Current Status
✅ Demo Church exists (ID: 00000000-0000-0000-0000-000000000001)
❌ Enhanced tables not created yet
❌ Demo data not populated

## Step 1: Create Enhanced Tables in Supabase SQL Editor

1. Go to your Supabase dashboard
2. Navigate to the SQL Editor
3. Copy and paste the following SQL to create the essential tables:

```sql
-- Create teams table
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create team_members table
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(church_id, team_id, user_id)
);

-- Create permissions table
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create subscription_events table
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

-- Create payment_methods table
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

-- Create tier_features table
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

-- Create subscription_changes table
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

-- Create subscription_usage table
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

-- Enable RLS for all tables
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_usage ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY teams_tenant_access ON public.teams FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY team_members_tenant_access ON public.team_members FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY permissions_public_read ON public.permissions FOR SELECT
  USING (true);

CREATE POLICY subscription_events_tenant_access ON public.subscription_events FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY payment_methods_tenant_access ON public.payment_methods FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY tier_features_public_read ON public.tier_features FOR SELECT
  USING (true);

CREATE POLICY subscription_changes_tenant_access ON public.subscription_changes FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());

CREATE POLICY subscription_usage_tenant_access ON public.subscription_usage FOR ALL
  USING (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id())
  WITH CHECK (app_role() = 'SUPER_ADMIN' OR church_id = app_church_id());
```

4. Click "Run" to execute the script

## Step 2: Insert Default Data

After creating the tables, run this SQL to insert default data:

```sql
-- Insert permissions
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

-- Insert tier features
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

-- Create demo teams
INSERT INTO public.teams (church_id, name, description, color, created_at, updated_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Leadership Team', 'Church leadership and pastoral staff', '#6366f1', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Finance Team', 'Church financial management and accounting', '#10b981', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Ministry Team', 'Ministry and outreach coordinators', '#f59e0b', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Technical Team', 'IT and technical support', '#8b5cf6', now(), now())
ON CONFLICT (church_id, name) DO NOTHING;

-- Create sample subscription events
INSERT INTO public.subscription_events (church_id, subscription_id, event_type, old_status, new_status, reason, metadata, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'created', null, 'active', 'Initial subscription setup', '{"tier": "pro", "monthly_fee": 3000}', now()),
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'activated', 'trialing', 'active', 'Trial period completed', '{"activation_date": "2026-07-01T09:53:00.757974+00:00"}', now())
ON CONFLICT DO NOTHING;

-- Create sample payment methods
INSERT INTO public.payment_methods (church_id, type, provider, account_number, is_default, metadata, created_at, updated_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'mpesa', 'M-PESA', '0722123456', true, '{"phone_verified": true}', now(), now()),
  ('00000000-0000-0000-0000-000000000001', 'bank', 'KCB Bank', '1234567890', false, '{"account_name": "Demo Church", "branch": "Nairobi"}', now(), now())
ON CONFLICT (church_id, type, account_number) DO NOTHING;

-- Create sample subscription changes
INSERT INTO public.subscription_changes (church_id, subscription_id, change_type, from_tier, to_tier, notes, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'upgrade', 'basic', 'pro', 'Upgraded to Pro tier for enhanced features', now())
ON CONFLICT DO NOTHING;

-- Create sample usage data
INSERT INTO public.subscription_usage (church_id, subscription_id, metric_name, metric_value, limit_value, period_start, period_end, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'members_count', 45, 1000, now() - interval '30 days', now(), now()),
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'events_count', 8, 100, now() - interval '30 days', now(), now()),
  ('00000000-0000-0000-0000-000000000001', '95ce2f9c-5e48-495b-84a0-c6e364c91264', 'transactions_count', 120, 1000, now() - interval '30 days', now(), now())
ON CONFLICT DO NOTHING;
```

## Step 3: Add Billing Fields to Churches Table

Run this SQL to add billing fields to the churches table:

```sql
-- Add billing fields to churches table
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

-- Update demo church with billing information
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
```

## Step 4: Create Demo Users

Run this script to create demo users:

```javascript
// Save this as create-demo-users.mjs and run it
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function createDemoUsers() {
  const demoUsers = [
    { email: 'pastor@demochurch.com', role: 'PASTOR', name: 'Pastor John', team: 'Leadership Team' },
    { email: 'admin@demochurch.com', role: 'ADMIN', name: 'Sarah Admin', team: 'Leadership Team' },
    { email: 'treasurer@demochurch.com', role: 'TREASURER', name: 'David Treasurer', team: 'Finance Team' },
    { email: 'secretary@demochurch.com', role: 'SECRETARY', name: 'Mary Secretary', team: 'Leadership Team' },
    { email: 'staff1@demochurch.com', role: 'STAFF', name: 'Peter Staff', team: 'Ministry Team' },
    { email: 'staff2@demochurch.com', role: 'STAFF', name: 'Emma Staff', team: 'Technical Team' }
  ];
  
  for (const user of demoUsers) {
    try {
      // Create user in auth
      const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
        email: user.email,
        email_confirm: true,
        user_metadata: {
          name: user.name,
          role: user.role
        }
      });
      
      if (authError && authError.code !== '23505') {
        console.log(`⚠️ Could not create auth user ${user.email}:`, authError.message);
        continue;
      }
      
      if (authUser && authUser.user) {
        // Get team
        const { data: team } = await supabase
          .from('teams')
          .select('id')
          .eq('church_id', '00000000-0000-0000-0000-000000000001')
          .eq('name', user.team)
          .single();
        
        if (team) {
          // Add to team
          const { error: memberError } = await supabase
            .from('team_members')
            .insert({
              church_id: '00000000-0000-0000-0000-000000000001',
              team_id: team.id,
              user_id: authUser.user.id,
              role: user.email === 'pastor@demochurch.com' || user.email === 'admin@demochurch.com' ? 'leader' : 'member',
              joined_at: new Date().toISOString()
            });
          
          if (memberError) {
            console.log(`⚠️ Could not add ${user.name} to team:`, memberError.message);
          } else {
            console.log(`✅ ${user.name} added to ${user.team}`);
          }
        }
      }
    } catch (error) {
      console.log(`⚠️ Error creating user ${user.email}:`, error.message);
    }
  }
}

createDemoUsers();
```

## Step 5: Verify Implementation

Run the verification script to ensure everything is working:

```bash
cd /home/malingi/Projects/First/imani-cms
node check-database-state.mjs
```

## Step 6: Test the Enhanced Features

### Teams Management
- Navigate to `/teams`
- You should see the 4 demo teams
- Each team should have demo members assigned

### Subscription Management
- Navigate to `/subscriptions`
- You should see the active Pro subscription
- Payment methods should be displayed
- Subscription history should show events

### Platform Dashboard
- Navigate to `/platform-dashboard`
- Enhanced analytics should be visible
- Team metrics should be displayed
- Subscription status should be shown

## Troubleshooting

If you encounter any issues:

1. **Tables not found**: Ensure you ran the SQL scripts in the correct order
2. **Permission errors**: Check RLS policies are properly set up
3. **User creation issues**: Verify the service role key is correct
4. **Demo church issues**: Ensure the demo church exists with the correct ID

## Next Steps

1. **Customize Features**: Modify team structures, subscription tiers, and permissions
2. **Add Integrations**: Connect payment gateways, email notifications, SMS alerts
3. **Extend Analytics**: Add custom metrics, advanced reports, automated alerts
4. **Security Hardening**: Implement additional RLS policies, audit logging, rate limiting

## Conclusion

After completing these steps, you will have a fully functional multitenant system with:
- Enhanced team management
- Comprehensive subscription management
- Granular permission system
- Advanced analytics
- Robust data isolation

The system is ready for production use and can be scaled to support multiple churches with proper team separation and subscription management.