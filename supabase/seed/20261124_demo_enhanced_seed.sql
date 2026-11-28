-- Demo data for enhanced team + subscription features.
-- Idempotent: safe to run repeatedly.

-- ---------------------------------------------------------------------------
-- Keep exactly one subscription per demo church (oldest attempt rows removed)
-- ---------------------------------------------------------------------------
DELETE FROM public.subscriptions s
USING public.subscriptions keep
WHERE s.church_id = '00000000-0000-0000-0000-000000000001'
  AND keep.church_id = s.church_id
  AND keep.created_at > s.created_at;

-- ---------------------------------------------------------------------------
-- Demo church billing profile
-- ---------------------------------------------------------------------------
UPDATE public.churches
SET
  tier = 'pro',
  billing_plan = 'pro',
  billing_status = 'active',
  billing_cycle_days = 30,
  auto_renew = true,
  monthly_fee = 3000,
  billing_currency = 'KES',
  billing_period_end = now() + interval '30 days',
  billing_email = 'billing@demochurch.com',
  invoicing_preferences = '{"email": true, "sms": false}'::jsonb,
  custom_tier_features = '{}'::jsonb,
  status = 'active',
  suspended_at = NULL,
  suspension_reason = NULL,
  updated_at = now()
WHERE id = '00000000-0000-0000-0000-000000000001';

-- ---------------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------------
INSERT INTO public.teams (church_id, name, description, color) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Leadership Team', 'Church leadership and pastoral staff', '#6366f1'),
  ('00000000-0000-0000-0000-000000000001', 'Finance Team', 'Church financial management and accounting', '#10b981'),
  ('00000000-0000-0000-0000-000000000001', 'Ministry Team', 'Ministry and outreach coordinators', '#f59e0b'),
  ('00000000-0000-0000-0000-000000000001', 'Technical Team', 'IT and technical support', '#8b5cf6')
ON CONFLICT (church_id, name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Staff accounts: app metadata + membership + team assignment
-- ---------------------------------------------------------------------------
UPDATE auth.users u
SET
  raw_app_meta_data = COALESCE(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
    'provider', 'email',
    'providers', jsonb_build_array('email'),
    'role', CASE u.email
      WHEN 'pastor@demochurch.com' THEN 'PASTOR'
      WHEN 'admin@demochurch.com' THEN 'ADMIN'
      WHEN 'treasurer@demochurch.com' THEN 'TREASURER'
      WHEN 'secretary@demochurch.com' THEN 'SECRETARY'
      ELSE 'STAFF'
    END,
    'church_id', '00000000-0000-0000-0000-000000000001'
  ),
  raw_user_meta_data = COALESCE(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
    'name', CASE u.email
      WHEN 'pastor@demochurch.com' THEN 'Pastor John'
      WHEN 'admin@demochurch.com' THEN 'Sarah Admin'
      WHEN 'treasurer@demochurch.com' THEN 'David Treasurer'
      WHEN 'secretary@demochurch.com' THEN 'Mary Secretary'
      WHEN 'staff1@demochurch.com' THEN 'Peter Staff'
      ELSE 'Emma Staff'
    END
  ),
  updated_at = now()
WHERE u.email IN (
  'pastor@demochurch.com', 'admin@demochurch.com', 'treasurer@demochurch.com',
  'secretary@demochurch.com', 'staff1@demochurch.com', 'staff2@demochurch.com'
);

INSERT INTO public.church_memberships (user_id, church_id, role, status)
SELECT
  u.id,
  '00000000-0000-0000-0000-000000000001',
  CASE u.email
    WHEN 'pastor@demochurch.com' THEN 'PASTOR'
    WHEN 'admin@demochurch.com' THEN 'ADMIN'
    WHEN 'treasurer@demochurch.com' THEN 'TREASURER'
    WHEN 'secretary@demochurch.com' THEN 'SECRETARY'
    ELSE 'STAFF'
  END,
  'active'
FROM auth.users u
WHERE u.email IN (
  'pastor@demochurch.com', 'admin@demochurch.com', 'treasurer@demochurch.com',
  'secretary@demochurch.com', 'staff1@demochurch.com', 'staff2@demochurch.com'
)
ON CONFLICT (user_id, church_id) DO UPDATE
SET role = EXCLUDED.role, status = 'active', updated_at = now();

INSERT INTO public.team_members (church_id, team_id, user_id, role)
SELECT
  '00000000-0000-0000-0000-000000000001',
  t.id,
  u.id,
  CASE WHEN u.email IN ('pastor@demochurch.com', 'admin@demochurch.com') THEN 'leader' ELSE 'member' END
FROM auth.users u
JOIN public.teams t
  ON t.church_id = '00000000-0000-0000-0000-000000000001'
 AND t.name = CASE u.email
      WHEN 'pastor@demochurch.com' THEN 'Leadership Team'
      WHEN 'admin@demochurch.com' THEN 'Leadership Team'
      WHEN 'secretary@demochurch.com' THEN 'Leadership Team'
      WHEN 'treasurer@demochurch.com' THEN 'Finance Team'
      WHEN 'staff1@demochurch.com' THEN 'Ministry Team'
      ELSE 'Technical Team'
    END
WHERE u.email IN (
  'pastor@demochurch.com', 'admin@demochurch.com', 'treasurer@demochurch.com',
  'secretary@demochurch.com', 'staff1@demochurch.com', 'staff2@demochurch.com'
)
ON CONFLICT (church_id, team_id, user_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Subscription lifecycle, payments, usage
-- ---------------------------------------------------------------------------
INSERT INTO public.subscription_events (church_id, subscription_id, event_type, old_tier, new_tier, old_status, new_status, reason, metadata, created_at)
SELECT
  '00000000-0000-0000-0000-000000000001',
  s.id,
  v.event_type,
  v.old_tier,
  v.new_tier,
  v.old_status,
  v.new_status,
  v.reason,
  v.metadata,
  v.created_at
FROM (SELECT id FROM public.subscriptions
      WHERE church_id = '00000000-0000-0000-0000-000000000001'
      ORDER BY created_at DESC LIMIT 1) s
CROSS JOIN (VALUES
  ('created',   NULL::text, 'pro', NULL::text, 'active',  'Initial subscription setup', '{"tier": "pro", "monthly_fee": 3000}'::jsonb, now() - interval '60 days'),
  ('upgraded',  'basic',    'pro', 'active',    'active',  'Upgraded to Pro tier',       '{"prorated_amount": 2000}'::jsonb,           now() - interval '45 days'),
  ('renewed',   'pro',      'pro', 'active',    'active',  'Monthly renewal processed',  '{"amount": 3000}'::jsonb,                    now() - interval '30 days')
) AS v(event_type, old_tier, new_tier, old_status, new_status, reason, metadata, created_at)
WHERE NOT EXISTS (
  SELECT 1 FROM public.subscription_events e
  WHERE e.church_id = '00000000-0000-0000-0000-000000000001'
    AND e.subscription_id = s.id
    AND e.event_type = v.event_type
);

INSERT INTO public.payment_methods (church_id, type, provider, account_number, is_default, is_active, metadata) VALUES
  ('00000000-0000-0000-0000-000000000001', 'mpesa', 'M-PESA', '0722123456', true,  true, '{"phone_verified": true}'::jsonb),
  ('00000000-0000-0000-0000-000000000001', 'bank',  'KCB Bank', '1234567890', false, true, '{"account_name": "Demo Church", "branch": "Nairobi"}'::jsonb)
ON CONFLICT (church_id, type, account_number) DO NOTHING;

INSERT INTO public.subscription_changes (church_id, subscription_id, change_type, from_tier, to_tier, effective_date, prorated_amount, notes)
SELECT
  '00000000-0000-0000-0000-000000000001',
  s.id,
  'upgrade',
  'basic',
  'pro',
  now() - interval '45 days',
  2000,
  'Upgraded to Pro tier for enhanced features'
FROM (SELECT id FROM public.subscriptions
      WHERE church_id = '00000000-0000-0000-0000-000000000001'
      ORDER BY created_at DESC LIMIT 1) s
WHERE NOT EXISTS (
  SELECT 1 FROM public.subscription_changes c
  WHERE c.church_id = '00000000-0000-0000-0000-000000000001'
    AND c.subscription_id = s.id
    AND c.change_type = 'upgrade'
);

INSERT INTO public.subscription_usage (church_id, subscription_id, metric_name, metric_value, limit_value, period_start, period_end)
SELECT
  '00000000-0000-0000-0000-000000000001',
  s.id,
  v.metric_name,
  v.metric_value,
  v.limit_value,
  date_trunc('month', now()),
  date_trunc('month', now()) + interval '1 month'
FROM (SELECT id FROM public.subscriptions
      WHERE church_id = '00000000-0000-0000-0000-000000000001'
      ORDER BY created_at DESC LIMIT 1) s
CROSS JOIN (VALUES
  ('members_count', 6, 1000),
  ('events_count', 8, 100),
  ('transactions_count', 120, 1000)
) AS v(metric_name, metric_value, limit_value)
WHERE NOT EXISTS (
  SELECT 1 FROM public.subscription_usage u
  WHERE u.church_id = '00000000-0000-0000-0000-000000000001'
    AND u.subscription_id = s.id
    AND u.metric_name = v.metric_name
    AND u.period_start = date_trunc('month', now())
);
