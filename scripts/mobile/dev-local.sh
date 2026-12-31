#!/usr/bin/env bash
# Start Expo for day-to-day local mobile.
# Prints the API URLs from apps/mobile/.env, then warns when the E2E simulator
# is still booted or the E2E API on :4230 is up without a reachable database.
# This script does not stop those processes.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

SCRIPT_FILE="$SCRIPT_DIR/$(basename "${BASH_SOURCE[0]}")"
# shellcheck source=host-mobile-lock-exec.sh
source "$SCRIPT_DIR/host-mobile-lock-exec.sh"
host_mobile_lock_reexec "$SCRIPT_FILE" "$REPO_ROOT" "$@"

ENV_FILE="$REPO_ROOT/apps/mobile/.env"
E2E_IOS_NAME='iPhone 17 Pro E2E'
E2E_API_READY_URL='http://127.0.0.1:4230/api/v2/health/ready'

read_dotenv_value() {
  local key="$1"
  local file="$2"
  local line value
  line="$(grep -E "^${key}=" "$file" | head -n 1 || true)"
  value="${line#*=}"
  value="${value%$'\r'}"
  if [[ "$value" == \"*\" ]]; then
    value="${value#\"}"
    value="${value%\"}"
  elif [[ "$value" == \'*\' ]]; then
    value="${value#\'}"
    value="${value%\'}"
  fi
  printf '%s' "$value"
}

if [[ -f "$ENV_FILE" ]]; then
  shared_url="$(read_dotenv_value EXPO_PUBLIC_MOBILE_API_BASE_URL "$ENV_FILE")"
  ios_url="$(read_dotenv_value EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS "$ENV_FILE")"
  android_url="$(read_dotenv_value EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID "$ENV_FILE")"
else
  shared_url=''
  ios_url=''
  android_url=''
  echo "Warning: ${ENV_FILE} is missing. Expo will start with whatever is already in the environment." >&2
fi

echo "Starting mobile dev server with local API URLs:"
if [[ -n "$shared_url" ]]; then
  echo "  EXPO_PUBLIC_MOBILE_API_BASE_URL=$shared_url"
  echo "  Both platforms use that shared URL."
else
  echo "  EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=${ios_url:-<unset>}"
  echo "  EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID=${android_url:-<unset>}"
fi

if booted="$(xcrun simctl list devices booted 2>/dev/null)"; then
  if printf '%s\n' "$booted" | grep -F -q "$E2E_IOS_NAME"; then
    echo "Warning: ${E2E_IOS_NAME} is booted. Its app keeps the last E2E bundle (API :4230) and its logs show up in this Metro." >&2
    echo "Quit that app and leave it quit until Mobile E2E Metro is the server on :8081:" >&2
    echo "  xcrun simctl terminate \"${E2E_IOS_NAME}\" com.podverse.app.next" >&2
  fi
fi

ready_code="$(curl -sS -m 2 -o /dev/null -w '%{http_code}' "$E2E_API_READY_URL" || true)"
if [[ -n "$ready_code" && "$ready_code" != '000' && "$ready_code" != '200' ]]; then
  echo "Warning: Mobile E2E API on :4230 is up and /api/v2/health/ready returned HTTP ${ready_code}." >&2
  echo "Postgres :5732 is what that API needs (make mobile_e2e_deps). /health can still say the server is running." >&2
  echo "Stop it while you are on local dev:" >&2
  echo "  npm run mobile:e2e:api:stop" >&2
fi

exec npm --prefix apps/mobile run start
