#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Skip silently when there is no usable git context (e.g. Docker mounts of a
# worktree without the linked .git dir, tarball installs, some CI sandboxes).
# Hooks are a developer convenience and must never block `npm ci`.
if ! HOOKS_DIR="$(git -C "$REPO_ROOT" rev-parse --git-path hooks 2>/dev/null)"; then
  echo "Skipping git hooks install: no usable git working tree at $REPO_ROOT."
  exit 0
fi

# `git rev-parse --git-path` may return a relative path; normalize to absolute.
case "$HOOKS_DIR" in
  /*) ;;
  *) HOOKS_DIR="$REPO_ROOT/$HOOKS_DIR" ;;
esac

echo "Installing git hooks..."
mkdir -p "$HOOKS_DIR"

git -C "$REPO_ROOT" config commit.template .gitmessage

# Keep org-shared at the commit each checkout records: pull/checkout recurse,
# and a new worktree or existing drift is handled by the post-checkout hook.
git -C "$REPO_ROOT" config submodule.recurse true
git -C "$REPO_ROOT" config fetch.recurseSubmodules on-demand

# No pre-commit hook. `npm run lint:changed` checks the working tree on demand.
# Rewriting staged and unstaged files from a hook would stage edits that were
# left out of the commit, or block the commit when a fix cannot be applied.
rm -f "$HOOKS_DIR/pre-commit"

cp "$SCRIPT_DIR/pre-push" "$HOOKS_DIR/pre-push"
chmod +x "$HOOKS_DIR/pre-push"

cp "$SCRIPT_DIR/post-checkout" "$HOOKS_DIR/post-checkout"
chmod +x "$HOOKS_DIR/post-checkout"

# Bring an existing checkout up to the recorded commit without blocking install.
(cd "$REPO_ROOT" && "$HOOKS_DIR/post-checkout" </dev/null >/dev/null 2>&1) || true

echo "✓ Git hooks installed (pre-push, post-checkout)"
echo "✓ Submodule recursion enabled"
echo "✓ Commit message template set (.gitmessage)"
