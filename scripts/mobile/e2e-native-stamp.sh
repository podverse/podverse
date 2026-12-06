#!/usr/bin/env bash
# Write or check the native E2E install stamp so preflight can tell when the installed
# binary no longer matches this checkout's Worklets / Expo versions.
# Usage (monorepo root):
#   bash scripts/mobile/e2e-native-stamp.sh write ios
#   bash scripts/mobile/e2e-native-stamp.sh write ios-tablet
#   bash scripts/mobile/e2e-native-stamp.sh check ios
#   bash scripts/mobile/e2e-native-stamp.sh check ios-tablet

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

ACTION="${1:-}"
SLOT="${2:-ios}"
STAMP_DIR="$REPO_ROOT/.artifacts/mobile-e2e-native-stamp"
STAMP_FILE="$STAMP_DIR/${SLOT}.json"
MOBILE_PKG="$REPO_ROOT/apps/mobile/package.json"

if [[ "$ACTION" != "write" && "$ACTION" != "check" ]]; then
  echo "Usage: bash scripts/mobile/e2e-native-stamp.sh write|check <ios|ios-tablet>" >&2
  exit 1
fi

if [[ "$SLOT" != "ios" && "$SLOT" != "ios-tablet" ]]; then
  echo "Error: slot must be ios or ios-tablet (got: $SLOT)" >&2
  exit 1
fi

if [[ ! -f "$MOBILE_PKG" ]]; then
  echo "Error: missing $MOBILE_PKG" >&2
  exit 1
fi

expected_json() {
  python3 - "$MOBILE_PKG" <<'PY'
import json
import sys

pkg = json.load(open(sys.argv[1], encoding="utf-8"))
deps = {}
deps.update(pkg.get("dependencies") or {})
deps.update(pkg.get("devDependencies") or {})
worklets = deps.get("react-native-worklets")
expo = deps.get("expo")
if not worklets or not expo:
    print("apps/mobile/package.json is missing react-native-worklets or expo", file=sys.stderr)
    sys.exit(1)
print(json.dumps({"react-native-worklets": str(worklets), "expo": str(expo)}), end="")
PY
}

if [[ "$ACTION" == "write" ]]; then
  mkdir -p "$STAMP_DIR"
  expected="$(expected_json)"
  python3 - "$expected" "$STAMP_FILE" <<'PY'
import json
import sys
from datetime import datetime, timezone

base = json.loads(sys.argv[1])
base["writtenAt"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(base, f, indent=2)
    f.write("\n")
PY
  echo "Wrote native E2E stamp: $STAMP_FILE"
  exit 0
fi

if [[ ! -f "$STAMP_FILE" ]]; then
  echo "Error: no native E2E stamp at $STAMP_FILE." >&2
  echo "Install the E2E app from this checkout first: npm run mobile:e2e:${SLOT}" >&2
  exit 78
fi

expected="$(expected_json)"
set +e
python3 - "$expected" "$STAMP_FILE" "$SLOT" <<'PY'
import json
import sys

expected = json.loads(sys.argv[1])
with open(sys.argv[2], encoding="utf-8") as f:
    stamp = json.load(f)
slot = sys.argv[3]
for key in ("react-native-worklets", "expo"):
    if str(stamp.get(key, "")) != str(expected.get(key, "")):
        print(
            f"Error: installed E2E {slot} native stamp does not match this checkout "
            f"({key}: stamp={stamp.get(key)} package={expected.get(key)}).",
            file=sys.stderr,
        )
        print(f"Reinstall with: npm run mobile:e2e:{slot}", file=sys.stderr)
        sys.exit(78)
PY
stamp_rc=$?
set -e
if [[ "$stamp_rc" -ne 0 ]]; then
  exit 78
fi

echo "Native E2E stamp matches this checkout (${SLOT})."
