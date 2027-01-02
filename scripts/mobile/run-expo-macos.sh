#!/usr/bin/env bash
# Run `expo run:ios` / `expo run:android` with a macOS-native toolchain.
# Nix variable stripping and Android SDK / JDK detection live in
# scripts/mobile/native-toolchain-env.sh. This script trims PATH to macOS tools
# (keeping node from the caller), re-derives Xcode for iOS, and runs expo.
# Usage: bash scripts/mobile/run-expo-macos.sh <ios|android> [expo run args...]
# Run from repo root (or any cwd — script resolves repo root).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
SCRIPT_FILE="$SCRIPT_DIR/$(basename "${BASH_SOURCE[0]}")"
# shellcheck source=host-mobile-lock-exec.sh
source "$SCRIPT_DIR/host-mobile-lock-exec.sh"
host_mobile_lock_reexec "$SCRIPT_FILE" "$REPO_ROOT" "$@"

PLATFORM="${1:-}"
if [[ "$PLATFORM" != "ios" && "$PLATFORM" != "android" ]]; then
  echo "Error: first argument must be 'ios' or 'android'." >&2
  echo "Usage: bash scripts/mobile/run-expo-macos.sh <ios|android> [expo run args...]" >&2
  exit 1
fi
shift

# shellcheck source=native-toolchain-env.sh
source "$SCRIPT_DIR/native-toolchain-env.sh"

if [[ "$PLATFORM" == "ios" && "$(uname -s)" != "Darwin" ]]; then
  echo "Error: expo run:ios requires macOS with Xcode." >&2
  exit 1
fi

strip_nix_toolchain_env

if ! command -v node &>/dev/null; then
  echo "Error: node not found on PATH. Enter the repo dev shell (direnv) or run via ./scripts/nix/with-env." >&2
  exit 1
fi
if ! command -v npm &>/dev/null; then
  echo "Error: npm not found on PATH. Enter the repo dev shell (direnv) or run via ./scripts/nix/with-env." >&2
  exit 1
fi

NODE_DIR="$(dirname "$(command -v node)")"
NPM_BIN="$(command -v npm)"

MACOS_PATH="/usr/bin:/bin:/usr/sbin:/sbin"
if [[ -d /opt/homebrew/bin ]]; then
  MACOS_PATH="/opt/homebrew/bin:$MACOS_PATH"
fi
if [[ -d /usr/local/bin ]]; then
  MACOS_PATH="/usr/local/bin:$MACOS_PATH"
fi
MACOS_PATH="$NODE_DIR:$MACOS_PATH"

export PATH="$MACOS_PATH"
export SHELL=/bin/bash
export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"

if [[ "$PLATFORM" == "ios" ]]; then
  # Re-derive Xcode for xcodebuild. Do NOT export SDKROOT: xcodebuild auto-selects the right SDK for
  # the chosen destination (simulator vs device); a pinned SDKROOT would break the other target.
  DEVELOPER_DIR="$(/usr/bin/xcode-select -p 2>/dev/null || true)"
  if [[ -z "$DEVELOPER_DIR" || "$DEVELOPER_DIR" == /nix/* || ! -d "$DEVELOPER_DIR" ]]; then
    DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
  fi
  if [[ ! -d "$DEVELOPER_DIR" ]]; then
    echo "Error: Xcode not found. Install Xcode and run: sudo xcode-select -s /Applications/Xcode.app/Contents/Developer" >&2
    exit 1
  fi
  export DEVELOPER_DIR

  if [[ ! -d "$REPO_ROOT/apps/mobile/ios" ]]; then
    echo "Error: apps/mobile/ios does not exist. Run npm run mobile:prebuild first." >&2
    exit 1
  fi
else
  export_android_toolchain_env || exit 1

  if [[ ! -d "$REPO_ROOT/apps/mobile/android" ]]; then
    echo "Error: apps/mobile/android does not exist. Run npm run mobile:prebuild first." >&2
    exit 1
  fi
fi

cd "$REPO_ROOT"
if [[ "$PLATFORM" == "ios" ]]; then
  bash "$SCRIPT_DIR/ensure-expo-sqlite-vendored-sources.sh" "$REPO_ROOT/apps/mobile"
  bash "$SCRIPT_DIR/ensure-expo-modules-core-swift.sh" "$REPO_ROOT/apps/mobile"
  bash "$SCRIPT_DIR/ensure-expo-modules-jsi-xcodebuild.sh" "$REPO_ROOT/apps/mobile"
  bash "$SCRIPT_DIR/ensure-ios-pod-build-settings.sh" "$REPO_ROOT/apps/mobile/ios"
fi

# Default to manual device slots when the caller did not pass --device / -d.
# Always append --device as its own argv + a separate quoted name (never unquoted spaces).
# Extra flags pass through via "$@".
# E2E install uses dedicated names via npm run mobile:e2e:ios|android (see e2e-device.sh).
#
# Always pass --no-bundler unless the caller already did. Metro must run in its own terminal
# (npm run mobile:dev / mobile:dev:e2e) — install/launch never starts a second bundler.
MANUAL_IOS_NAME='iPhone 17 Pro'
MANUAL_ANDROID_AVD='Pixel_6_Pro_API_33'
HAS_DEVICE_FLAG=0
HAS_NO_BUNDLER=0
for arg in "$@"; do
  case "$arg" in
    --device | -d | --device=* | -d=*)
      HAS_DEVICE_FLAG=1
      ;;
    --no-bundler)
      HAS_NO_BUNDLER=1
      ;;
  esac
done
if [[ "$HAS_DEVICE_FLAG" -eq 0 ]]; then
  if [[ "$PLATFORM" == "ios" ]]; then
    set -- "$@" --device "$MANUAL_IOS_NAME"
  else
    set -- "$@" --device "$MANUAL_ANDROID_AVD"
  fi
fi
if [[ "$HAS_NO_BUNDLER" -eq 0 ]]; then
  set -- "$@" --no-bundler
fi

# Keep AVD performance profile consistent before Expo may cold-start the emulator.
if [[ "$PLATFORM" == "android" ]]; then
  bash "$SCRIPT_DIR/ensure-devices.sh" tune-android >/dev/null 2>&1 || true
fi

# Preserve empty "$@" safely under set -u (do not expand an unbound EXTRA_ARGS array).
exec "$NPM_BIN" --prefix apps/mobile run "$PLATFORM" -- "$@"
