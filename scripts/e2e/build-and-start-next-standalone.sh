#!/usr/bin/env bash
# Build a Next.js app quietly, then start its standalone server (production-like E2E).
# Usage: build-and-start-next-standalone.sh <npm-workspace> [extra npm run build args...]
# Example: build-and-start-next-standalone.sh @podverse/web
# Env:
#   E2E_SKIP_BUILD=1  Reuse the existing .next/standalone bundle instead of rebuilding.
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <npm-workspace>" >&2
  exit 1
fi

WORKSPACE="$1"
shift

if [ "${E2E_SKIP_BUILD:-0}" = "1" ]; then
  case "$WORKSPACE" in
    @podverse/web) WORKSPACE_DIR="apps/web" ;;
    @podverse/management-web) WORKSPACE_DIR="apps/management-web" ;;
    *)
      echo "E2E_SKIP_BUILD=1 is not supported for workspace: $WORKSPACE" >&2
      exit 1
      ;;
  esac
  STANDALONE_DIR="$WORKSPACE_DIR/.next/standalone/$WORKSPACE_DIR"
  if [ ! -f "$STANDALONE_DIR/server.js" ]; then
    echo "E2E_SKIP_BUILD=1 but missing standalone bundle: $STANDALONE_DIR/server.js. Run the prebuild for $WORKSPACE first." >&2
    exit 1
  fi
  if [ ! -d "$STANDALONE_DIR/.next/static" ]; then
    echo "E2E_SKIP_BUILD=1 but missing standalone static output: $STANDALONE_DIR/.next/static. Run postbuild:standalone for $WORKSPACE first." >&2
    exit 1
  fi
  exec npm run start:standalone -w "$WORKSPACE"
fi

BUILD_LOG="$(mktemp "${TMPDIR:-/tmp}/podverse-e2e-next-build.XXXXXX.log")"
trap 'rm -f "$BUILD_LOG"' EXIT

# Static prerender must not fetch custom themes (no-store) from test-assets or sidecar.
# Runtime env is restored before start:standalone / instrumentation warm.
SAVED_CUSTOM_THEMES_URL="${NEXT_PUBLIC_CUSTOM_THEMES_URL:-}"
SAVED_RUNTIME_CONFIG_URL="${RUNTIME_CONFIG_URL:-}"

if ! NEXT_PUBLIC_CUSTOM_THEMES_URL= RUNTIME_CONFIG_URL= npm run build -w "$WORKSPACE" "$@" > "$BUILD_LOG" 2>&1; then
  cat "$BUILD_LOG" >&2
  exit 1
fi

export NEXT_PUBLIC_CUSTOM_THEMES_URL="$SAVED_CUSTOM_THEMES_URL"
export RUNTIME_CONFIG_URL="$SAVED_RUNTIME_CONFIG_URL"

npm run postbuild:standalone -w "$WORKSPACE"
exec npm run start:standalone -w "$WORKSPACE"
