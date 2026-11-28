#!/usr/bin/env bash
# Deploy the migration chain to an explicitly chosen Supabase project.
# Usage:
#   SUPABASE_PROJECT_REF=<staging-ref> SUPABASE_DB_PASSWORD=<pw> \
#     ./scripts/deploy-staging-migrations.sh --dry-run   # preview
#   SUPABASE_PROJECT_REF=<staging-ref> SUPABASE_DB_PASSWORD=<pw> \
#     ./scripts/deploy-staging-migrations.sh --apply     # execute
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

MODE="${1:---dry-run}"
if [[ "$MODE" != "--dry-run" && "$MODE" != "--apply" ]]; then
  echo "usage: $0 [--dry-run|--apply]" >&2
  exit 2
fi

: "${SUPABASE_PROJECT_REF:?Set SUPABASE_PROJECT_REF to a staging project ref}"
: "${SUPABASE_DB_PASSWORD:?Set SUPABASE_DB_PASSWORD in your shell}"

if [[ -n "${VITE_SUPABASE_URL:-}" && "$SUPABASE_PROJECT_REF" == "rmwqkqkhdkslezoskiol" ]]; then
  echo "Refusing to treat the production project as staging." >&2
  exit 3
fi

command -v supabase >/dev/null || { echo "Supabase CLI not installed" >&2; exit 1; }

echo "Target project: $SUPABASE_PROJECT_REF"
supabase link --project-ref "$SUPABASE_PROJECT_REF"

# --include-all is required because a new helper migration has a version
# older than the newest already-applied migration on an existing project.
if [[ "$MODE" == "--dry-run" ]]; then
  supabase db push --include-all --dry-run
  echo "Dry run complete. Re-run with --apply to execute."
else
  supabase db push --include-all
  echo "Push complete. Verify the ledger and function smoke tests."
fi
