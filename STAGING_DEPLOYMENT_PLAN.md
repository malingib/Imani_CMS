# Production ledger repair & migration push plan

**Status:** ✅ **EXECUTED 2026-11-23** — ledger repaired, 7 migrations applied, all verification checks passed.  
**Date:** 2026-11-23

### Execution record

- Ledger repair SQL run via the authenticated Supabase SQL endpoint: 48 rows,
  10 versions realigned, snapshot kept in
  `public._migration_ledger_backup_20261123`.
- The 7 new migration files were applied in filename order through the same
  endpoint (no DB password was available for `supabase db push`), then recorded
  in `supabase_migrations.schema_migrations` with their file names.
- `20261122000002` needed one in-flight edit: changing an OUT parameter from
  `varchar` to `text` requires `DROP FUNCTION` before `CREATE OR REPLACE`. The
  migration now does that; the local replay was re-run and stayed green.
- Final state: ledger **55 rows, 0 duplicate versions, 0 pending repo files**;
  schema parity 391/391 columns; both previously broken functions return rows;
  exactly one audit trigger per audited table; `anon` EXECUTE revoked on the
  three hardened functions; all three views still `security_invoker=true`.

---

## Why this exists

There is no staging Supabase project. The only configured ref is production
(`rmwqkqkhdkslezoskiol`). Before pushing anything there, the migration ledger
must be repaired: Supabase CLI decides which migrations are pending by the
**version prefix** of each file, and 10 production ledger rows carry versions
that no longer match the repo filenames.

Without repair, `supabase db push` would replay **17** migrations (10 false
positives + 7 new ones) against production.

### Ledger mismatch (10 rows)

| Ledger version | Repo file version | Name |
|---|---|---|
| 20261114013430 | 20261114000000 | church_settings_persistence |
| 20261120184818 | 20261120183000 | gemini_authenticated_rate_limits |
| 20261120184937 | 20261120183500 | finance_precision_and_hot_path_indexes |
| 20261120184939 | 20261120184000 | password_reset_rate_limits |
| 20261120184941 | 20261120184500 | fk_indexes_and_rls_policy_initplans |
| 20261120184943 | 20261120185000 | staff_readonly_module_access |
| 20261120184945 | 20261120185500 | current_role_authorization_and_session_revocation |
| 20261120184947 | 20261120190000 | rls_policy_consolidation |
| 20261120185105 | 20261120190500 | complete_remaining_fk_indexes |
| 20261120185206 | 20261120191000 | enforce_staff_readonly_rls_scope |

### Genuinely new (7 files)

```
20260908190000_member_counts_helper.sql
20261121000000_reconcile_schema_drift.sql
20261122000000_add_missing_indexes.sql
20261122000001_add_foreign_key_constraints.sql
20261122000002_data_quality_cleanup.sql
20261122000003_enhanced_security_policies.sql
20261122000004_restore_security_invoker_views.sql
```

---

## Read-only checks already done

- Full chain replay against local Postgres: **55 files, 0 failures**.
- Replayed schema vs production: **391 columns on both sides, 0 missing, 0 extra, 0 type mismatches**.
- Production already carries (applied out-of-band, unrecorded):
  `audit_member_changes` trigger, `chk_member_status`, `chk_transaction_amount`,
  `chk_member_dates`, `uq_members_church_email`, `uq_members_church_phone`,
  `cleanup_old_data()`, `get_church_financial_summary()`, `get_church_member_stats()`.
- Production does **not** carry: `rate_limit_counters`, `audit_all_changes`,
  `is_operation_allowed`, `export_church_data`, audit triggers on the other
  five tenant tables.
- Orphaned transactions with a non-null `member_id`: **0** (the cleanup UPDATE
  is a no-op). 3 transactions already have `member_id = NULL`.
- View definitions and `security_invoker` flags for `active_members`,
  `active_transactions`, `member_attendance_summary` match the chain.

---

## Execution sequence (requires your go-ahead)

### 1. Repair the ledger

Run [`scripts/repair_migration_ledger.sql`](scripts/repair_migration_ledger.sql)
against production. It only rewrites `schema_migrations.version` for the 10
rows above; it creates no application objects. It takes a snapshot into
`public._migration_ledger_backup_20261123` and aborts on duplicate versions or
an unexpected row count.

### 2. Verify the pending set

```sql
SELECT version, name
FROM supabase_migrations.schema_migrations
ORDER BY version DESC LIMIT 10;
```

Expect the highest recorded version to be `20261120191000`, with none of the
7 new migrations present.

### 3. Dry run

```bash
export SUPABASE_ACCESS_TOKEN=...      # from your shell
export SUPABASE_DB_PASSWORD=...       # from your shell
supabase link --project-ref rmwqkqkhdkslezoskiol
supabase db push --include-all --dry-run
```

`--include-all` is required: `20260908190000_member_counts_helper.sql` has a
version older than the newest repaired ledger entry, and the CLI otherwise
skips out-of-order migrations. Stop if the preview lists anything other than
the 7 new migrations.

### 4. Push

```bash
supabase db push --include-all
```

### 5. Post-push verification (read-only)

```sql
-- ledger now has 55 rows
SELECT count(*) FROM supabase_migrations.schema_migrations;              -- 55

-- member stats function actually runs (it previously failed at first call)
SELECT * FROM public.get_church_member_stats(
  '00000000-0000-0000-0000-000000000001');

-- financial summary runs too
SELECT count(*) FROM public.get_church_financial_summary(
  '00000000-0000-0000-0000-000000000001');

-- one audit trigger per audited table, no duplicate on members
SELECT tgrelid::regclass::text, tgname
FROM pg_trigger
WHERE NOT tgisinternal AND tgname LIKE 'audit%'
ORDER BY 1, 2;
```

Then in the repo:

```bash
npm run typecheck && npm run test:run && npm run build
```

---

## Intentional production changes in the 7 migrations

Review these before approving:

1. **`20260908190000`** defines three functions already present in production
   using their exact production bodies (`CREATE OR REPLACE`). It also
   **revokes `EXECUTE` from `anon`** on `get_member_counts_v2`,
   `provision_tenant_church`, `member_age`. Production currently grants all
   three to `anon`. This is deliberate hardening — `provision_tenant_church`
   must never be callable anonymously.
2. **`20261122000002`** re-applies idempotently. Its `CREATE OR REPLACE`
   definitions fix two functions that currently fail at runtime (varchar/text
   mismatch and nested aggregates). No rows are changed by its orphan cleanup.
3. **`20261122000003`** adds audit triggers on `transactions`, `church_events`,
   `groups`, `communications`, `budgets`, and replaces the members trigger
   with the generic one. `audit_logs` will start receiving rows for these
   tables; expect write-volume growth.
4. **`20261122000000`** adds indexes that may duplicate existing ones under
   different names. Harmless but worth a follow-up pass to drop duplicates.

---

## Rollback

- Before pushing: restore `schema_migrations` from
  `_migration_ledger_backup_20261123` (rollback SQL is at the bottom of the
  repair script).
- After pushing: the new migrations are additive/idempotent. No schema rollback
  is provided; revert by dropping the specific objects created in section
  "Intentional production changes" if needed, then restore the ledger.

---

## Follow-up decisions (2026-11-23)

- **No branching.** User decided to use the main project only; no staging or
  branch project will be created.
- **Rollback snapshot dropped.** `public._migration_ledger_backup_20261123` was
  removed after all post-push checks passed.
- **Duplicate indexes cleaned.** Removed the 7 redundant indexes that
  `20261122000000` added under new names, plus 3 more (including two
  production-only plain indexes shadowing unique constraints). Removed their
  creation statements from the chain so fresh replay matches production.
- **Enhanced components wired** to `/dashboard/enhanced`,
  `/members/enhanced`, and `/platform/enhanced`; reachable from the workspace
  header and the platform navigation. Their data access was corrected to use
  real tables/RPCs rather than the non-existent `get_platform_stats`.

`scripts/deploy-staging-migrations.sh` is retained for any future project, but
is not part of the current workflow.
