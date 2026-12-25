#!/usr/bin/env bash
# Installs the free-software APK on one Android device and launches it.
# Refuses to replace an install signed with a different key, and never uninstalls.
#
# Usage:
#   npm run mobile:fdroid:install
#   npm run mobile:fdroid:install -- --serial emulator-5556
#   npm run mobile:fdroid:install -- --apk <path>

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$MOBILE_DIR/../.." && pwd)"
OUT_DIR="$REPO_ROOT/.artifacts/mobile-fdroid"

APK=""
SERIAL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apk)
      if [[ $# -lt 2 ]]; then
        echo "Error: --apk needs a path." >&2
        exit 1
      fi
      APK="$2"
      shift 2
      ;;
    --serial)
      if [[ $# -lt 2 ]]; then
        echo "Error: --serial needs a device serial." >&2
        exit 1
      fi
      SERIAL="$2"
      shift 2
      ;;
    *)
      echo "Error: unknown flag: $1" >&2
      exit 1
      ;;
  esac
done

# shellcheck source=../../../scripts/mobile/native-toolchain-env.sh
source "$REPO_ROOT/scripts/mobile/native-toolchain-env.sh"
export_android_toolchain_env || exit 1
ADB="$ANDROID_HOME/platform-tools/adb"
if [[ ! -x "$ADB" ]]; then
  echo "Error: adb not found at ${ADB}." >&2
  exit 1
fi

if [[ -z "$APK" ]]; then
  INFO_PATH="$OUT_DIR/build-info.json"
  if [[ ! -f "$INFO_PATH" ]]; then
    echo "Error: no build info at ${INFO_PATH}. Run npm run mobile:fdroid:build first." >&2
    exit 1
  fi
  APK_FILE="$(node -p 'require(process.argv[1]).apkFile' "$INFO_PATH")"
  if [[ -z "$APK_FILE" || "$APK_FILE" == "undefined" || "$APK_FILE" == "null" ]]; then
    echo "Error: build info has no apkFile. Run npm run mobile:fdroid:build first." >&2
    exit 1
  fi
  APK="${OUT_DIR}/${APK_FILE}"
fi
if [[ ! -f "$APK" ]]; then
  echo "Error: APK not found (${APK}). Run npm run mobile:fdroid:build first." >&2
  exit 1
fi

if [[ -z "$SERIAL" && -n "${ANDROID_SERIAL:-}" ]]; then
  SERIAL="$ANDROID_SERIAL"
fi
if [[ -z "$SERIAL" ]]; then
  DEVICE_LIST="$("$ADB" devices)"
  DEVICE_ROWS="$(printf '%s\n' "$DEVICE_LIST" | awk 'NR > 1 && $2 == "device" { print $1 }')"
  device_count=0
  only_serial=""
  serial_list=""
  while IFS= read -r device_serial; do
    if [[ -z "$device_serial" ]]; then
      continue
    fi
    device_count=$((device_count + 1))
    if [[ "$device_count" -eq 1 ]]; then
      only_serial="$device_serial"
    fi
    if [[ -z "$serial_list" ]]; then
      serial_list="$device_serial"
    else
      serial_list="${serial_list}
${device_serial}"
    fi
  done <<< "$DEVICE_ROWS"
  if [[ "$device_count" -eq 0 ]]; then
    echo "Error: no adb device in the device state." >&2
    exit 1
  fi
  if [[ "$device_count" -gt 1 ]]; then
    echo "Error: more than one adb device is connected. Pass --serial." >&2
    printf '%s\n' "$serial_list" >&2
    exit 1
  fi
  SERIAL="$only_serial"
fi

set +e
INSTALL_OUTPUT="$("$ADB" -s "$SERIAL" install -r "$APK" 2>&1)"
INSTALL_STATUS=$?
set -e

if [[ "$INSTALL_OUTPUT" == *INSTALL_FAILED_UPDATE_INCOMPATIBLE* ]]; then
  printf '%s\n' "$INSTALL_OUTPUT" >&2
  echo "A com.podverse.fdroid signed with a different key is already installed, most often the F-Droid build of the old app. This APK carries a local test/debug signature and cannot replace it. This script never uninstalls it, and uninstalling it deletes that app's data. Use a device or emulator without it." >&2
  exit 1
fi
if [[ "$INSTALL_OUTPUT" == *INSTALL_FAILED_VERSION_DOWNGRADE* ]]; then
  printf '%s\n' "$INSTALL_OUTPUT" >&2
  echo "The installed copy has a higher version code than this APK." >&2
  exit 1
fi
if [[ "$INSTALL_STATUS" -ne 0 ]]; then
  printf '%s\n' "$INSTALL_OUTPUT" >&2
  exit 1
fi

printf '%s\n' "$INSTALL_OUTPUT"
"$ADB" -s "$SERIAL" shell monkey -p com.podverse.fdroid -c android.intent.category.LAUNCHER 1 >/dev/null
echo "Installed and launched on ${SERIAL}."
