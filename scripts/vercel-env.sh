#!/usr/bin/env bash
# Push every non-empty var from .env.local to a Vercel environment, without
# printing any value. Run after `vercel login` and `vercel link`.
#   ./scripts/vercel-env.sh production
# NEXT_PUBLIC_SITE_URL is skipped on purpose: it is set after the first deploy,
# because it must point at the deployed origin.
set -euo pipefail
cd "$(dirname "$0")/.."

TARGET="${1:-production}"
SKIP="NEXT_PUBLIC_SITE_URL VERCEL_OIDC_TOKEN"

command -v vercel >/dev/null 2>&1 || VERCEL="npx --yes vercel@latest"
VERCEL="${VERCEL:-vercel}"

while IFS= read -r line; do
  trimmed="${line#"${line%%[![:space:]]*}"}"
  case "$trimmed" in ''|\#*) continue ;; esac
  [[ "$trimmed" == *=* ]] || continue
  name="${trimmed%%=*}"
  value="${trimmed#*=}"
  name="$(printf '%s' "$name" | tr -d '[:space:]')"
  [ -n "$value" ] || continue
  case " $SKIP " in *" $name "*) echo "skip   $name"; continue ;; esac
  # Remove first, then add, so re-runs update instead of conflicting.
  $VERCEL env rm "$name" "$TARGET" --yes >/dev/null 2>&1 || true
  printf '%s' "$value" | $VERCEL env add "$name" "$TARGET" >/dev/null
  echo "set    $name ($TARGET)"
done < .env.local
