-- Ensure referential integrity for every tenant-owned table.
--
-- Idempotent by design: a foreign key is only added when the referencing
-- column has no foreign key to the target table yet. Re-running this file is a
-- no-op, and a freshly created database converges on the same constraint set
-- that production already carries.
--
-- ON DELETE rules mirror the ones production already enforces, which are the
-- safer of the two candidates in every case:
--   * expenses.transaction_id        -> SET NULL   (never cascade financial rows)
--   * invoices.subscription_id       -> NO ACTION  (never cascade billing rows)
--   * mpesa/sms created_by           -> RESTRICT   (never orphan payment trails)
--   * audit_logs.church_id           -> CASCADE    (matches production)

DO $$
DECLARE
  r          record;
  v_col      smallint;
  v_exists   boolean;
  v_reftbl   text;
  v_refschema text;
  v_reftable  text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('members',                'church_id',      'churches',         'id', 'fk_members_church',                   'CASCADE'),
      ('transactions',           'church_id',      'churches',         'id', 'fk_transactions_church',              'CASCADE'),
      ('transactions',           'member_id',      'members',          'id', 'fk_transactions_member',              'SET NULL'),
      ('transactions',           'fund_id',        'funds',            'id', 'fk_transactions_fund',                'SET NULL'),
      ('transactions',           'project_id',     'church_projects',  'id', 'fk_transactions_project',             'SET NULL'),
      ('church_events',           'church_id',      'churches',         'id', 'fk_church_events_church',             'CASCADE'),
      ('event_attendance',        'event_id',       'church_events',    'id', 'fk_event_attendance_event',            'CASCADE'),
      ('event_attendance',        'member_id',      'members',          'id', 'fk_event_attendance_member',           'CASCADE'),
      ('event_attendance',        'church_id',      'churches',         'id', 'fk_event_attendance_church',           'CASCADE'),
      ('groups',                  'church_id',      'churches',         'id', 'fk_groups_church',                    'CASCADE'),
      ('group_members',           'group_id',       'groups',           'id', 'fk_group_members_group',              'CASCADE'),
      ('group_members',           'member_id',      'members',          'id', 'fk_group_members_member',             'CASCADE'),
      ('group_members',           'church_id',      'churches',         'id', 'fk_group_members_church',             'CASCADE'),
      ('households',              'church_id',      'churches',         'id', 'fk_households_church',                'CASCADE'),
      ('households',              'primary_member_id', 'members',      'id', 'fk_households_primary_member',        'SET NULL'),
      ('household_members',       'household_id',   'households',       'id', 'fk_household_members_household',       'CASCADE'),
      ('household_members',       'member_id',      'members',          'id', 'fk_household_members_member',         'CASCADE'),
      ('household_members',       'church_id',      'churches',         'id', 'fk_household_members_church',         'CASCADE'),
      ('budgets',                 'church_id',      'churches',         'id', 'fk_budgets_church',                    'CASCADE'),
      ('recurring_expenses',      'church_id',      'churches',         'id', 'fk_recurring_expenses_church',         'CASCADE'),
      ('expenses',                'church_id',      'churches',         'id', 'fk_expenses_church',                  'CASCADE'),
      ('expenses',                'transaction_id', 'transactions',     'id', 'fk_expenses_transaction',             'SET NULL'),
      ('communications',          'church_id',      'churches',         'id', 'fk_communications_church',             'CASCADE'),
      ('notifications',           'church_id',      'churches',         'id', 'fk_notifications_church',              'CASCADE'),
      ('notifications',           'user_id',        'auth.users',       'id', 'fk_notifications_user',                'CASCADE'),
      ('audit_logs',              'church_id',      'churches',         'id', 'fk_audit_logs_church',                 'CASCADE'),
      ('audit_logs',              'user_id',        'auth.users',       'id', 'fk_audit_logs_user',                   'SET NULL'),
      ('invitations',             'church_id',      'churches',         'id', 'fk_invitations_church',                'CASCADE'),
      ('subscriptions',           'church_id',      'churches',         'id', 'fk_subscriptions_church',              'CASCADE'),
      ('invoices',                'church_id',      'churches',         'id', 'fk_invoices_church',                   'CASCADE'),
      ('invoices',                'subscription_id','subscriptions',   'id', 'fk_invoices_subscription',             'NO ACTION'),
      ('sermons',                 'church_id',      'churches',         'id', 'fk_sermons_church',                   'CASCADE'),
      ('sermons',                 'event_id',       'church_events',    'id', 'fk_sermons_event',                    'SET NULL'),
      ('member_attendance_notes', 'church_id',      'churches',         'id', 'fk_attendance_notes_church',          'CASCADE'),
      ('member_attendance_notes', 'member_id',      'members',          'id', 'fk_attendance_notes_member',          'CASCADE'),
      ('member_attendance_notes', 'event_id',       'church_events',    'id', 'fk_attendance_notes_event',           'CASCADE'),
      ('member_change_log',       'church_id',      'churches',         'id', 'fk_change_log_church',                'CASCADE'),
      ('member_change_log',       'member_id',      'members',          'id', 'fk_change_log_member',                'CASCADE'),
      ('member_change_log',       'changed_by',     'auth.users',       'id', 'fk_change_log_changed_by',            'SET NULL'),
      ('member_status_history',   'church_id',      'churches',         'id', 'fk_status_history_church',             'CASCADE'),
      ('member_status_history',   'member_id',      'members',          'id', 'fk_status_history_member',             'CASCADE'),
      ('member_status_history',   'changed_by',     'auth.users',       'id', 'fk_status_history_changed_by',        'SET NULL'),
      ('member_follow_ups',       'church_id',      'churches',         'id', 'fk_follow_ups_church',                'CASCADE'),
      ('member_follow_ups',       'member_id',      'members',          'id', 'fk_follow_ups_member',                'CASCADE'),
      ('member_follow_ups',       'assigned_to',    'auth.users',       'id', 'fk_follow_ups_assigned_to',           'SET NULL'),
      ('member_follow_ups',       'created_by',     'auth.users',       'id', 'fk_follow_ups_created_by',            'SET NULL'),
      ('mpesa_payment_intents',   'church_id',      'churches',         'id', 'fk_mpesa_church',                     'RESTRICT'),
      ('mpesa_payment_intents',   'created_by',     'auth.users',       'id', 'fk_mpesa_created_by',                 'RESTRICT'),
      ('sms_dispatches',          'church_id',      'churches',         'id', 'fk_sms_church',                       'RESTRICT'),
      ('sms_dispatches',          'created_by',     'auth.users',       'id', 'fk_sms_created_by',                   'RESTRICT')
    ) AS v(tbl, col, reftbl, refcol, conname, ondelete)
  LOOP
    -- 'churches' means public.churches; 'auth.users' keeps its own schema.
    v_refschema := CASE WHEN position('.' IN r.reftbl) > 0
                         THEN split_part(r.reftbl, '.', 1)
                         ELSE 'public' END;
    v_reftable  := CASE WHEN position('.' IN r.reftbl) > 0
                         THEN split_part(r.reftbl, '.', 2)
                         ELSE r.reftbl END;
    v_reftbl    := v_refschema || '.' || v_reftable;

    EXECUTE format(
      'SELECT attnum::smallint FROM pg_attribute
        WHERE attrelid = %L::regclass AND attname = %L AND NOT attisdropped',
      'public.' || r.tbl, r.col
    ) INTO v_col;

    IF v_col IS NULL THEN
      RAISE NOTICE 'skipping %.%: column not present', r.tbl, r.col;
      CONTINUE;
    END IF;

    EXECUTE format(
      'SELECT EXISTS (
         SELECT 1 FROM pg_constraint c
          WHERE c.contype = ''f''
            AND c.conrelid = %L::regclass
            AND c.confrelid = %L::regclass
            AND c.conkey = ARRAY[%s]::smallint[])',
      'public.' || r.tbl, v_reftbl, v_col
    ) INTO v_exists;

    IF v_exists THEN
      CONTINUE;
    END IF;

    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I.%I(%I) ON DELETE %s',
      r.tbl, r.conname, r.col, v_refschema, v_reftable, r.refcol, r.ondelete
    );

    RAISE NOTICE 'added constraint %.% -> % (ON DELETE %)',
      r.conname, r.tbl, v_reftbl, r.ondelete;
  END LOOP;
END
$$;

-- No COMMENT ON CONSTRAINT block here: the loop above skips any referencing
-- column that already carries a foreign key to the target table, so production
-- constraint names (e.g. transactions_member_id_fkey) survive. Commenting the
-- alternate name below would therefore fail on an already-migrated database.
