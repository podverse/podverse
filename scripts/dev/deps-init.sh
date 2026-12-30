#!/usr/bin/env bash
# Reinstall root workspace deps (Linux org-sandbox) and/or standalone mobile deps (macOS).
#
# Normal root workspace development runs in the Linux org-sandbox container
# (org-shared org-agent-sandbox). On macOS this script only installs the standalone
# apps/mobile dependencies used by the native mobile exception (Xcode / iOS Simulator /
# Android / Maestro / BrowserStack). It never installs root workspace node_modules on
# macOS.
#
# Root `npm install` / `npm ci` never installs apps/mobile (outside workspaces).
# Mobile also needs shared package dist/ (file: links) and, for native iOS builds,
# CocoaPods via the macOS-native helper scripts.
#
# Usage (from monorepo root):
#   ./scripts/dev/deps-init.sh
#   ./scripts/dev/deps-init.sh --ci
#   ./scripts/dev/deps-init.sh --with-native
#   ./scripts/nix/with-env ./scripts/dev/deps-init.sh
#
# Flags:
#   --ci            Use npm ci (lockfile-strict) instead of npm install
#   --skip-clean    Do not delete node_modules trees first
#   --skip-mobile   Root workspaces only (no apps/mobile install)
#   --with-native   After mobile JS installs, run mobile:prebuild (macOS only)
#   -h, --help      Show this help
#
# Linux (org-sandbox): cleans root workspace node_modules, installs root workspaces,
# builds shared packages, and installs standalone apps/mobile JS unless --skip-mobile.
# macOS: skips root workspace install/build and manages only standalone apps/mobile deps
# (+ native prebuild/pods when --with-native). Build shared packages inside org-sandbox
# before Metro needs package dist/.
#
# Does not delete package-lock.json files. Does not install host tooling
# (Xcode, CocoaPods gem, Android SDK) — those stay outside the repo.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

USE_CI=0
SKIP_CLEAN=0
SKIP_MOBILE=0
WITH_NATIVE=0
HOST_OS="$(uname -s)"

usage() {
  sed -n '2,34p' "$0" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --ci) USE_CI=1 ;;
    --skip-clean) SKIP_CLEAN=1 ;;
    --skip-mobile) SKIP_MOBILE=1 ;;
    --with-native) WITH_NATIVE=1 ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "Error: unknown flag: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
  shift
done

cd "$REPO_ROOT"

if ! command -v npm &>/dev/null; then
  echo "Error: npm not found on PATH. Enter the repo dev shell (direnv) or use the Linux org-sandbox container." >&2
  exit 1
fi

root_npm() {
  if [[ "$USE_CI" -eq 1 ]]; then
    npm ci "$@"
  else
    npm install "$@"
  fi
}

mobile_npm() {
  if [[ "$USE_CI" -eq 1 ]]; then
    npm ci --prefix apps/mobile "$@"
  else
    npm install --prefix apps/mobile "$@"
  fi
}

install_mobile() {
  echo "Installing standalone mobile dependencies (apps/mobile)..."
  mobile_npm
  bash "$REPO_ROOT/scripts/mobile/ensure-expo-sqlite-vendored-sources.sh" "$REPO_ROOT/apps/mobile"
  bash "$REPO_ROOT/scripts/mobile/ensure-expo-modules-core-swift.sh" "$REPO_ROOT/apps/mobile"
  bash "$REPO_ROOT/scripts/mobile/ensure-expo-modules-jsi-xcodebuild.sh" "$REPO_ROOT/apps/mobile"

  if [[ "$WITH_NATIVE" -eq 1 ]]; then
    if [[ "$HOST_OS" != "Darwin" ]]; then
      echo "Warning: --with-native requested, but CocoaPods/iOS prebuild requires macOS. Skipping native step." >&2
    else
      echo ""
      echo "Running mobile prebuild + CocoaPods (macOS-native toolchain)..."
      npm run mobile:prebuild
    fi
  fi
}

NPM_MODE="npm install"
if [[ "$USE_CI" -eq 1 ]]; then
  NPM_MODE="npm ci"
fi

echo "=== Podverse deps-init ==="
echo "Root: $REPO_ROOT"
echo "Host: $HOST_OS"
echo "Mode: $NPM_MODE"
echo ""

if [[ "$HOST_OS" == "Darwin" ]]; then
  if [[ "$SKIP_MOBILE" -eq 1 ]]; then
    echo "Error: root workspace dependency installs run inside the Linux org-sandbox container, not on the macOS host." >&2
    echo "Use make sandbox_deps in the worktree, or ../org-shared/sandbox/bin/org-sandbox deps --repo podverse --worktree ." >&2
    exit 1
  fi

  echo "macOS host detected: handling standalone apps/mobile deps only."
  echo "Root workspace deps and shared package builds run inside the Linux org-sandbox container."
  echo ""

  if [[ "$SKIP_CLEAN" -eq 0 ]]; then
    echo "Cleaning standalone mobile node_modules..."
    rm -rf apps/mobile/node_modules
  else
    echo "Skipping node_modules clean (--skip-clean)."
  fi

  if [[ "$SKIP_MOBILE" -eq 0 ]]; then
    echo ""
    install_mobile
  else
    echo ""
    echo "Skipping standalone mobile install (--skip-mobile)."
  fi

  echo ""
  echo "=== deps-init complete ==="
  echo "On macOS, root workspace deps are not installed. In the worktree's Linux org-sandbox run:"
  echo "  make sandbox_deps   # or inside the container: npm run deps:init"
  echo "Host tooling (Xcode, CocoaPods gem, Android SDK) is not installed by this script."
  echo "See apps/mobile/APPS-MOBILE.md § Native toolchain prerequisites."
  exit 0
fi

echo "Linux host detected: installing root workspaces and shared packages."
if [[ "$SKIP_MOBILE" -eq 0 ]]; then
  echo "Mobile: include standalone apps/mobile JS"
else
  echo "Mobile: skip (--skip-mobile)"
fi
echo ""

if [[ "$SKIP_CLEAN" -eq 0 ]]; then
  if [[ "$SKIP_MOBILE" -eq 0 ]]; then
    echo "Cleaning node_modules (root workspaces + apps/mobile)..."
    npm run clean:node_modules
  else
    echo "Cleaning root workspace node_modules (leaving apps/mobile alone)..."
    rm -rf node_modules packages/*/node_modules tools/*/node_modules
    find apps -mindepth 2 -maxdepth 4 -type d -name node_modules -not -path 'apps/mobile/*' -exec rm -rf {} +
  fi
else
  echo "Skipping node_modules clean (--skip-clean)."
fi

echo ""
echo "Installing root workspace dependencies..."
root_npm

echo ""
echo "Building shared packages (required for mobile file: links / Metro)..."
npm run build:packages

if [[ "$SKIP_MOBILE" -eq 0 ]]; then
  echo ""
  install_mobile
fi

echo ""
echo "=== deps-init complete ==="
if [[ "$SKIP_MOBILE" -eq 0 && "$WITH_NATIVE" -eq 0 ]]; then
  echo "JS deps are ready. For iOS native trees/Pods on macOS:"
  echo "  npm run deps:init:native"
fi
echo "Host tooling (Xcode, CocoaPods gem, Android SDK) is not installed by this script."
echo "See apps/mobile/APPS-MOBILE.md § Native toolchain prerequisites."
