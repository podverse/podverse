#!/usr/bin/env bash
# Check that Mobile E2E services and the installed native binary are ready before a sweep.
# Exit 0 when ready. Exit 78 (environment blocked) with one sentence per failure.
# Usage (monorepo root):
#   bash scripts/mobile/e2e-preflight.sh
#   bash scripts/mobile/e2e-preflight.sh --slot ios-tablet

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

MOBILE_METRO_PORT="${MOBILE_METRO_PORT:-8081}"
MOBILE_E2E_API_PORT="${MOBILE_E2E_API_PORT:-4230}"
MOBILE_E2E_TEST_ASSETS_PORT="${MOBILE_E2E_TEST_ASSETS_PORT:-2111}"
MOBILE_E2E_API_PID_FILE="$REPO_ROOT/.artifacts/mobile-e2e-api/api.pid"
MOBILE_E2E_ENV_BLOCKED_EXIT=78
MIN_FREE_GB="${MOBILE_E2E_PREFLIGHT_MIN_FREE_GB:-30}"
SLOT='ios'

while [[ $# -gt 0 ]]; do
  case "$1" in
    --slot)
      SLOT="${2:-}"
      shift 2
      ;;
    --slot=*)
      SLOT="${1#--slot=}"
      shift
      ;;
    *)
      echo "Usage: bash scripts/mobile/e2e-preflight.sh [--slot ios|ios-tablet]" >&2
      exit 1
      ;;
  esac
done

if [[ "$SLOT" != "ios" && "$SLOT" != "ios-tablet" ]]; then
  echo "Error: --slot must be ios or ios-tablet (got: $SLOT)" >&2
  exit 1
fi

failures=0
fail() {
  echo "Error: $*" >&2
  failures=$((failures + 1))
}

process_tree() {
  local pid="$1" depth=0 cmd ppid seen='|'
  while [ -n "$pid" ] && [ "$pid" != "0" ] && [ "$depth" -lt 40 ]; do
    case "$seen" in
      *"|$pid|"*) break ;;
    esac
    seen="${seen}${pid}|"
    cmd="$(ps -ww -o command= -p "$pid" 2>/dev/null || true)"
    printf '%s\n' "$cmd"
    ppid="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d '[:space:]' || true)"
    if [ -z "$ppid" ] || [ "$ppid" = "$pid" ] || [ "$ppid" = "0" ] || [ "$ppid" = "1" ]; then
      break
    fi
    pid="$ppid"
    depth=$((depth + 1))
  done
}

# Metro must be the E2E bundle (scripts/mobile/dev-e2e.sh / mobile:dev:e2e).
tree=""
while IFS= read -r pid; do
  [ -n "$pid" ] || continue
  tree="${tree}
$(process_tree "$pid")"
done < <(lsof -nP -t -iTCP:"$MOBILE_METRO_PORT" -sTCP:LISTEN 2>/dev/null || true)

if [ -z "${tree//[[:space:]]/}" ]; then
  fail "Metro is not listening on :${MOBILE_METRO_PORT}; start npm run mobile:dev:e2e in Mobile E2E Metro."
else
  metro_ok=0
  plain_dev=0
  while IFS= read -r line; do
    case "$line" in
      *scripts/mobile/dev-e2e.sh* | *mobile:dev:e2e*)
        metro_ok=1
        ;;
      *mobile:dev*)
        plain_dev=1
        ;;
    esac
  done <<< "$tree"
  if [[ "$metro_ok" -ne 1 ]]; then
    if [[ "$plain_dev" -eq 1 ]]; then
      fail "Port ${MOBILE_METRO_PORT} is Mobile Metro (npm run mobile:dev), not the E2E bundle; start npm run mobile:dev:e2e."
    else
      fail "Port ${MOBILE_METRO_PORT} is not Mobile E2E Metro; free it and start npm run mobile:dev:e2e."
    fi
  fi
fi

# Managed API with fixtures.
api_managed=0
if [[ -f "$MOBILE_E2E_API_PID_FILE" ]]; then
  api_pid="$(<"$MOBILE_E2E_API_PID_FILE")"
  if [[ -n "$api_pid" ]] && kill -0 "$api_pid" >/dev/null 2>&1; then
    api_managed=1
  fi
fi
if [[ "$api_managed" -ne 1 ]]; then
  if lsof -nP -iTCP:"$MOBILE_E2E_API_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    fail "An unmanaged process is listening on :${MOBILE_E2E_API_PORT}; stop it and start npm run mobile:e2e:api:bg."
  else
    fail "Mobile E2E API is not listening on :${MOBILE_E2E_API_PORT}; start npm run mobile:e2e:api:bg."
  fi
else
  health_json="$(curl -sf "http://127.0.0.1:${MOBILE_E2E_API_PORT}/api/v2/health" 2>/dev/null || true)"
  if ! printf '%s' "$health_json" | grep -q '"fixturesEnabled"[[:space:]]*:[[:space:]]*true'; then
    fail "Mobile E2E API on :${MOBILE_E2E_API_PORT} is stale (no fixtures); restart npm run mobile:e2e:api:bg."
  fi
fi

# Test-assets fixture.
if ! lsof -nP -iTCP:"$MOBILE_E2E_TEST_ASSETS_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  fail "test-assets is not listening on :${MOBILE_E2E_TEST_ASSETS_PORT}; start npm run mobile:e2e:test-assets:bg."
else
  fixture_url="http://127.0.0.1:${MOBILE_E2E_TEST_ASSETS_PORT}/e2e/audio/e2e-addbyrss-fresh-60s-440hz.mp3"
  if ! curl -sf --output /dev/null --range 0-0 "$fixture_url" >/dev/null 2>&1; then
    fail "test-assets on :${MOBILE_E2E_TEST_ASSETS_PORT} is not serving E2E fixtures; restart npm run mobile:e2e:test-assets:bg."
  fi
fi

# Docker.
if ! docker info >/dev/null 2>&1; then
  fail "Docker is not answering; start Docker Desktop and wait until it is ready."
fi

# Free disk (Data volume on macOS, root elsewhere).
# df -k is the flag both macOS df and the Nix shell's GNU df accept.
# df -g makes GNU df fail, and pipefail then exits this script with no Error line.
free_gb=""
free_kb=""
disk_path="/"
if [[ "$(uname -s)" == "Darwin" ]]; then
  disk_path="/System/Volumes/Data"
fi
free_kb="$(df -k "$disk_path" 2>/dev/null | awk 'NR==2 {print $4}')" || true
if [[ "$free_kb" =~ ^[0-9]+$ ]]; then
  free_gb=$((free_kb / 1024 / 1024))
fi
if [[ -z "$free_gb" ]]; then
  fail "Could not measure free disk space."
elif [[ "$free_gb" -lt "$MIN_FREE_GB" ]]; then
  fail "Only ${free_gb} GB free (need at least ${MIN_FREE_GB} GB) before a Maestro sweep."
fi

# Native stamp.
if ! bash "$SCRIPT_DIR/e2e-native-stamp.sh" check "$SLOT"; then
  failures=$((failures + 1))
fi

if [[ "$failures" -gt 0 ]]; then
  echo "Mobile E2E preflight blocked (${failures} check(s)). Fix the Error lines above, then rerun." >&2
  exit "$MOBILE_E2E_ENV_BLOCKED_EXIT"
fi

echo "Mobile E2E preflight ok (Metro, API, test-assets, Docker, disk, native stamp)."
