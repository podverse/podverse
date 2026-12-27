#!/usr/bin/env bash
# Runs an E2E command under the machine-wide E2E concurrency semaphore when running locally.
# Usage: exec-e2e.sh <label> -- <command> [args...]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd -P)"

LABEL="${1:-podverse-e2e}"
shift || true
if [[ "${1:-}" == "--" ]]; then
  shift
fi

if [[ $# -eq 0 ]]; then
  echo "Usage: exec-e2e.sh <label> -- <command> [args...]" >&2
  exit 2
fi

SLOT_CLI=""
if [[ -f "$REPO_ROOT/org-shared/worktree-env/bin/worktree-slot.mjs" ]]; then
  SLOT_CLI="$REPO_ROOT/org-shared/worktree-env/bin/worktree-slot.mjs"
elif [[ -f "$REPO_ROOT/../org-shared/worktree-env/bin/worktree-slot.mjs" ]]; then
  SLOT_CLI="$REPO_ROOT/../org-shared/worktree-env/bin/worktree-slot.mjs"
fi

if [[ -z "${CI:-}" && -n "$SLOT_CLI" ]] && command -v node >/dev/null 2>&1; then
  exec node "$SLOT_CLI" exec-e2e --label "$LABEL" -- "$@"
fi

exec "$@"
