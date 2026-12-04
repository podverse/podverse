# Patches expo-notifications so the free-software APK carries no Firebase, then puts the
# installed package back. apps/mobile/fdroid/build.sh is the only caller. The patch file
# name carries the expo-notifications version it was written against.
#
# Defines functions and three globals. Sourcing this file changes nothing until apply runs.
# Functions print errors to stderr and return 1. No set -e. Do not execute this file.

EXPO_NOTIFICATIONS_PKG_DIR=""
EXPO_NOTIFICATIONS_BACKUP_DIR=""
EXPO_NOTIFICATIONS_PATCH_FILE=""

apply_expo_notifications_without_firebase() {
  local patch_dir="$2"
  local matches=()
  local candidate patch_file patch_base patch_abs expected_version installed_version hits

  EXPO_NOTIFICATIONS_PKG_DIR="$1/node_modules/expo-notifications"
  if [[ ! -d "$EXPO_NOTIFICATIONS_PKG_DIR" ]]; then
    echo "Error: expo-notifications is not installed at ${EXPO_NOTIFICATIONS_PKG_DIR}. Run npm run mobile:install." >&2
    return 1
  fi

  for candidate in "$patch_dir"/expo-notifications+*.patch; do
    if [[ -f "$candidate" ]]; then
      matches+=("$candidate")
    fi
  done
  if [[ ${#matches[@]} -ne 1 ]]; then
    if [[ ${#matches[@]} -eq 0 ]]; then
      echo "Error: expected exactly one expo-notifications+*.patch in ${patch_dir}. Found none." >&2
    else
      echo "Error: expected exactly one expo-notifications+*.patch in ${patch_dir}. Found: ${matches[*]}." >&2
    fi
    return 1
  fi

  patch_file="${matches[0]}"
  patch_base="$(basename "$patch_file")"
  expected_version="${patch_base#expo-notifications+}"
  expected_version="${expected_version%.patch}"
  if ! installed_version="$(node -p "require('${EXPO_NOTIFICATIONS_PKG_DIR}/package.json').version")"; then
    echo "Error: could not read the expo-notifications version from ${EXPO_NOTIFICATIONS_PKG_DIR}/package.json." >&2
    return 1
  fi
  if [[ "$installed_version" != "$expected_version" ]]; then
    echo "Error: apps/mobile/fdroid/patches/${patch_base} targets expo-notifications ${expected_version}, but ${installed_version} is installed. Regenerate the patch (apps/mobile/fdroid/README.md, Notifications Without Firebase)." >&2
    return 1
  fi

  if [[ ! -d "$EXPO_NOTIFICATIONS_PKG_DIR/local-maven-repo" ]] || ! grep -q 'com.google.firebase:firebase-messaging' "$EXPO_NOTIFICATIONS_PKG_DIR/android/build.gradle"; then
    echo "Error: node_modules/expo-notifications is already modified, most likely by an interrupted free-software build. Run npm run mobile:install, then build again." >&2
    return 1
  fi

  EXPO_NOTIFICATIONS_BACKUP_DIR="$(mktemp -d)"
  if ! cp -R "$EXPO_NOTIFICATIONS_PKG_DIR" "$EXPO_NOTIFICATIONS_BACKUP_DIR/expo-notifications"; then
    rm -rf "$EXPO_NOTIFICATIONS_BACKUP_DIR"
    EXPO_NOTIFICATIONS_BACKUP_DIR=""
    echo "Error: could not back up ${EXPO_NOTIFICATIONS_PKG_DIR}." >&2
    return 1
  fi

  patch_abs="$(cd "$(dirname "$patch_file")" && pwd)/${patch_base}"
  if ! patch -p1 -E -N -F 0 -s -d "$EXPO_NOTIFICATIONS_PKG_DIR" -i "$patch_abs"; then
    echo "Error: ${patch_base} did not apply cleanly and must be regenerated." >&2
    return 1
  fi

  rm -rf "$EXPO_NOTIFICATIONS_PKG_DIR/local-maven-repo"

  hits="$(grep -rln 'com\.google\.firebase\|com\.google\.android\.gms' "$EXPO_NOTIFICATIONS_PKG_DIR/android" --include='*.kt' --include='*.java' --include='*.xml' --include='*.gradle' || true)"
  if [[ -n "$hits" ]]; then
    echo "Error: expo-notifications android sources still name a Google library:" >&2
    echo "$hits" >&2
    return 1
  fi

  EXPO_NOTIFICATIONS_PATCH_FILE="$patch_base"
  echo "expo-notifications: Firebase removed with ${patch_base}; the installed package is restored when this script exits."
}

restore_expo_notifications() {
  if [[ -z "$EXPO_NOTIFICATIONS_BACKUP_DIR" || ! -d "$EXPO_NOTIFICATIONS_BACKUP_DIR/expo-notifications" ]]; then
    return 0
  fi
  rm -rf "$EXPO_NOTIFICATIONS_PKG_DIR"
  if ! mv "$EXPO_NOTIFICATIONS_BACKUP_DIR/expo-notifications" "$EXPO_NOTIFICATIONS_PKG_DIR"; then
    echo "Error: could not restore ${EXPO_NOTIFICATIONS_PKG_DIR} from ${EXPO_NOTIFICATIONS_BACKUP_DIR}." >&2
    return 1
  fi
  rm -rf "$EXPO_NOTIFICATIONS_BACKUP_DIR"
  EXPO_NOTIFICATIONS_BACKUP_DIR=""
  echo "expo-notifications: restored the installed package."
}
