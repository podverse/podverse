#!/usr/bin/env bash

# Podverse start-feature compatibility wrapper.
# Creates a branch in a sibling worktree. The primary checkout stays on its current branch.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$SCRIPT_DIR/start-feature-worktree.sh" "$@"
