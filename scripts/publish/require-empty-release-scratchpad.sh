#!/usr/bin/env bash
# Require the release scratchpad to have no pending entry files on a git revision.
#
# Agents append change entries to release-notes/scratchpad/<branch>.md during normal work.
# abcreleasenotes turns those entries into the GitHub, store, and web notes for the version,
# then deletes the entry files in the same commit. Entry files still present mean
# abcreleasenotes has not run since that work landed, so the notes about to ship are missing
# them.
#
# Empty means:
# - release-notes/scratchpad/README.md exists
# - no other path under release-notes/scratchpad/
# - legacy release-notes/scratchpad.md is absent, or present with only whitespace (Podverse
#   empty form)
#
# Usage: scripts/publish/require-empty-release-scratchpad.sh [rev]
# Default rev: HEAD

set -euo pipefail

REV="${1:-HEAD}"
SCRATCHPAD_DIR="release-notes/scratchpad"
LEGACY_SCRATCHPAD="release-notes/scratchpad.md"
README_PATH="${SCRATCHPAD_DIR}/README.md"

if ! git rev-parse --verify --quiet "$REV^{commit}" >/dev/null; then
  echo "Error: git revision not found: $REV" >&2
  exit 1
fi

RESOLVED="$(git rev-parse "$REV^{commit}")"

if ! git cat-file -e "$RESOLVED:$README_PATH" 2>/dev/null; then
  echo "Error: $README_PATH is not committed on ${REV} (${RESOLVED:0:7})." >&2
  echo "Commit release-notes/scratchpad/README.md. Agents write entry files beside it." >&2
  exit 1
fi

ENTRY_FILES="$(
  git ls-tree -r --name-only "$RESOLVED" -- "$SCRATCHPAD_DIR" \
    | grep -v -x -F "$README_PATH" \
    || true
)"

if [[ -n "$ENTRY_FILES" ]]; then
  echo "Error: $SCRATCHPAD_DIR on ${REV} (${RESOLVED:0:7}) still has entry files:" >&2
  printf '%s\n' "$ENTRY_FILES" >&2
  echo "Ask an agent to run abcreleasenotes. It moves those entries into the release notes and" >&2
  echo "deletes the entry files. Commit that change, push it, then run this step again." >&2
  exit 1
fi

if git cat-file -e "$RESOLVED:$LEGACY_SCRATCHPAD" 2>/dev/null; then
  if git show "$RESOLVED:$LEGACY_SCRATCHPAD" | grep -q '[^[:space:]]'; then
    echo "Error: $LEGACY_SCRATCHPAD on ${REV} (${RESOLVED:0:7}) still has entries." >&2
    echo "Ask an agent to run abcreleasenotes. It moves those entries into the release notes and" >&2
    echo "deletes the legacy scratchpad. Commit that change, push it, then run this step again." >&2
    exit 1
  fi
fi

echo "Release scratchpad is empty on ${REV} (${RESOLVED:0:7})"
