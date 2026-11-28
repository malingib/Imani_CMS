-- Add covering indexes for the remaining unindexed foreign keys.
CREATE INDEX IF NOT EXISTS idx_custom_role_permissions_permission_id
  ON public.custom_role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_member_change_log_changed_by
  ON public.member_change_log(changed_by);
CREATE INDEX IF NOT EXISTS idx_payment_failures_invoice_id
  ON public.payment_failures(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payment_failures_subscription_id
  ON public.payment_failures(subscription_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id
  ON public.role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_subscription_changes_approved_by
  ON public.subscription_changes(approved_by);
CREATE INDEX IF NOT EXISTS idx_subscription_changes_requested_by
  ON public.subscription_changes(requested_by);
CREATE INDEX IF NOT EXISTS idx_subscription_changes_subscription_id
  ON public.subscription_changes(subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_triggered_by
  ON public.subscription_events(triggered_by);
CREATE INDEX IF NOT EXISTS idx_subscription_usage_subscription_id
  ON public.subscription_usage(subscription_id);
CREATE INDEX IF NOT EXISTS idx_team_members_team_id
  ON public.team_members(team_id);
