#!/usr/bin/env bash
# Podverse Development Setup (Linux org-sandbox root workspace)
# Run from monorepo root inside the Linux org-sandbox container.
# macOS host only installs standalone apps/mobile deps via `npm run deps:init`
# (or `npm run deps:init:native` for prebuild/CocoaPods).

set -euo pipefail

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "Error: root workspace setup runs inside the Linux org-sandbox container." >&2
  echo "Use make sandbox_deps (or ../org-shared/sandbox/bin/org-sandbox deps --repo podverse --worktree .)." >&2
  echo "On macOS, run 'npm run deps:init' for standalone apps/mobile deps only." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$REPO_ROOT"

echo "=== Podverse Development Setup ==="
echo ""

echo "Cleaning previous workspace build output..."
npm run clean --workspaces --if-present 2>/dev/null || true

bash "$SCRIPT_DIR/deps-init.sh" "$@"

echo ""
echo "=== Setup Complete ==="
echo "Start dev in the container with: make sandbox_dev_up (host browser URLs: make sandbox_dev_ports)"
