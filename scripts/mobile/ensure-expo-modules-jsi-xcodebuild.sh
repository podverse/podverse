#!/usr/bin/env bash
# Drop `-quiet` from the nested xcodebuild in expo-modules-jsi's xcframework script.
# On Xcode 27 that flag makes a SwiftCompile warning print
# `error: the following command failed with exit code 0 but produced no further output`,
# and fastlane then fails the archive. The nested build itself succeeds.
# Upstream reports: expo/expo#50279, expo/expo#50482. The React Native 0.89 header
# fix is already in expo-modules-jsi 59.0.1; this `-quiet` line is still there.
# Remove this script once the installed package no longer passes `-quiet` there.
# Idempotent: safe after every mobile npm install and on EAS post-install.
# Usage: bash scripts/mobile/ensure-expo-modules-jsi-xcodebuild.sh [mobile_dir]
# Default mobile_dir: <repo_root>/apps/mobile

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
MOBILE_DIR="${1:-$REPO_ROOT/apps/mobile}"
TARGET="$MOBILE_DIR/node_modules/expo-modules-jsi/apple/scripts/build-xcframework.sh"

if [[ ! -f "$TARGET" ]]; then
  exit 0
fi

python3 - "$TARGET" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
text = path.read_text()
old = '    -configuration "$CONFIGURATION" \\\n    -quiet \\\n'
new = '    -configuration "$CONFIGURATION" \\\n'
if old not in text:
    raise SystemExit(0)
path.write_text(text.replace(old, new, 1))
print(f'Patched ExpoModulesJSI xcodebuild -quiet: {path}')
PY
