#!/usr/bin/env bash
# Start Expo Metro for a physical iPhone on the same Wi-Fi as this Mac.
#
# The day-to-day iOS API URL is http://localhost:3000, and the local API container
# publishes that port on 127.0.0.1 only. On the phone, localhost is the phone.
# This script points the iOS bundle at this Mac's LAN address and forwards that
# port to the localhost API. apps/mobile/.env is not rewritten. The simulator
# command remains npm run mobile:dev.
#
# Usage (repo root, Mobile Metro tab — leave running; stop the other Metro first):
#   npm run mobile:dev:ios-device
#
# Override the address when detection picks the wrong interface:
#   MOBILE_API_LAN_HOST=192.168.1.10 npm run mobile:dev:ios-device
#
# The forwarder stops when this script stops, including Ctrl+C. A forwarder left
# behind by an earlier Ctrl+C is stopped on the next start.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
MOBILE_ENV="$REPO_ROOT/apps/mobile/.env"
cd "$REPO_ROOT"

SCRIPT_FILE="$SCRIPT_DIR/$(basename "${BASH_SOURCE[0]}")"
# shellcheck source=host-mobile-lock-exec.sh
source "$SCRIPT_DIR/host-mobile-lock-exec.sh"
host_mobile_lock_reexec "$SCRIPT_FILE" "$REPO_ROOT" "$@"

# shellcheck source=scripts/mobile/lan-host.sh
# shellcheck disable=SC1091
source "$SCRIPT_DIR/lan-host.sh"

read_dotenv_value() {
  local key="$1"
  local file="$2"
  [[ -f "$file" ]] || return 0
  local line
  line="$(grep -E "^${key}=" "$file" | tail -n 1 || true)"
  [[ -n "$line" ]] || return 0
  local value="${line#*=}"
  value="${value%\"}"
  value="${value#\"}"
  printf '%s' "$value"
}

LAN_HOST="$(resolve_mobile_lan_ipv4)"
if [[ -z "$LAN_HOST" ]]; then
  echo "Error: could not detect a LAN IPv4 address (tried MOBILE_API_LAN_HOST, ipconfig en0/en1)." >&2
  echo "Set MOBILE_API_LAN_HOST=<your-mac-ip> and retry." >&2
  exit 1
fi

TEMPLATE_IOS="$(read_dotenv_value EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS "$MOBILE_ENV")"
TEMPLATE_SHARED="$(read_dotenv_value EXPO_PUBLIC_MOBILE_API_BASE_URL "$MOBILE_ENV")"
BASE_TEMPLATE="${TEMPLATE_IOS:-}"
if [[ -z "$BASE_TEMPLATE" && -n "$TEMPLATE_SHARED" ]]; then
  BASE_TEMPLATE="$TEMPLATE_SHARED"
fi
if [[ -z "$BASE_TEMPLATE" ]]; then
  BASE_TEMPLATE="http://localhost:3000/api/v2"
fi

PHYSICAL_IOS_URL="$(rewrite_url_host "$BASE_TEMPLATE" "$LAN_HOST")"
API_PORT="$(printf '%s' "$PHYSICAL_IOS_URL" | sed -E 's|^https?://[^/:]+:([0-9]+).*|\1|')"
if [[ "$API_PORT" == "$PHYSICAL_IOS_URL" || -z "$API_PORT" ]]; then
  echo "Error: iOS API URL has no port: $PHYSICAL_IOS_URL" >&2
  exit 1
fi

# A shared URL wins over the platform URL. Clear it for this process so the phone
# uses the LAN address. The .env file is left as the simulator wrote it.
unset EXPO_PUBLIC_MOBILE_API_BASE_URL || true
export EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS="$PHYSICAL_IOS_URL"

fwd_pid=""
stop_forwarder() {
  if [[ -z "$fwd_pid" ]]; then
    return 0
  fi
  kill "$fwd_pid" 2>/dev/null || true
  wait "$fwd_pid" 2>/dev/null || true
  fwd_pid=""
}
on_signal() {
  stop_forwarder
  exit 130
}
trap stop_forwarder EXIT
trap on_signal INT TERM

# Ctrl+C reaches Metro, which is the foreground process, and this script then
# exits. An earlier run can leave tcp-forward.py listening. Stop only that
# program. Another listener on this port, such as the local API, stays up.
if command -v lsof >/dev/null 2>&1; then
  stale_pid=""
  for stale_pid in $(lsof -nP -iTCP@"${LAN_HOST}:${API_PORT}" -sTCP:LISTEN -t 2>/dev/null || true); do
    stale_command="$(ps -p "$stale_pid" -o command= 2>/dev/null || true)"
    case "$stale_command" in
      *tcp-forward.py*)
        echo "Stopping the forwarder still listening on ${LAN_HOST}:${API_PORT} (pid ${stale_pid})."
        kill "$stale_pid" 2>/dev/null || true
        ;;
    esac
  done
  sleep 0.2
fi

/usr/bin/python3 "$SCRIPT_DIR/tcp-forward.py" "$LAN_HOST" "$API_PORT" 127.0.0.1 "$API_PORT" &
fwd_pid="$!"
sleep 0.3
if ! kill -0 "$fwd_pid" 2>/dev/null; then
  echo "Error: could not forward ${LAN_HOST}:${API_PORT} to 127.0.0.1:${API_PORT}." >&2
  exit 1
fi

echo "Starting mobile Metro for a physical iPhone (LAN API host):"
echo "  LAN host: $LAN_HOST"
echo "  EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=$EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS"
echo "  Forward: ${LAN_HOST}:${API_PORT} -> 127.0.0.1:${API_PORT}"
echo "  (apps/mobile/.env unchanged — simulator still uses localhost via npm run mobile:dev)"
echo "  Allow incoming connections if macOS asks. Reload the app on the phone after Metro is waiting."

npm --prefix apps/mobile run start
