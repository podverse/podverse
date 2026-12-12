#!/usr/bin/env bash
# Fail when a branch changes a shipped path and has no scratchpad fragment.
#
# Shipped paths are product and deploy source: apps/, packages/, and infra/k8s/.
# Tests, e2e specs, guidance, docs, and scripts are not shipped paths.
# A non-empty fragment passes, including one that says there is no shipped change.
#
# Usage:
#   scripts/publish/require-release-scratchpad-fragment.sh [--branch NAME] [--root DIR] [--files -]
# File names come from stdin when --files - is set. Otherwise the script diffs
# the current branch against the merge-base with origin/develop, or develop.

set -euo pipefail

branch=""
root=""
files_from_stdin=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --branch)
      branch="${2:-}"
      shift 2
      ;;
    --root)
      root="${2:-}"
      shift 2
      ;;
    --files)
      if [[ "${2:-}" != "-" ]]; then
        echo "Error: --files expects - (stdin)." >&2
        exit 1
      fi
      files_from_stdin=1
      shift 2
      ;;
    *)
      echo "Error: unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$root" ]]; then
  root="$(git rev-parse --show-toplevel)"
fi

if [[ -z "$branch" ]]; then
  branch="$(git -C "$root" rev-parse --abbrev-ref HEAD)"
fi

case "$branch" in
  develop | staging | main | master | HEAD)
    exit 0
    ;;
esac

is_shipped() {
  case "$1" in
    .cursor/* | .llm/* | docs/* | release-notes/* | scripts/* | .github/*) return 1 ;;
    *.test.ts | *.test.tsx | *.test.mjs | *.spec.ts | *.spec.tsx) return 1 ;;
    */e2e/* | e2e/*) return 1 ;;
    apps/* | packages/* | infra/k8s/*) return 0 ;;
    *) return 1 ;;
  esac
}

shipped=0
if [[ "$files_from_stdin" -eq 1 ]]; then
  while IFS= read -r path || [[ -n "$path" ]]; do
    [[ -z "$path" ]] && continue
    if is_shipped "$path"; then
      shipped=1
      break
    fi
  done
else
  base="origin/develop"
  if ! git -C "$root" rev-parse --verify --quiet "$base" >/dev/null; then
    base="develop"
  fi
  merge_base="$(git -C "$root" merge-base "$base" HEAD)"
  while IFS= read -r path || [[ -n "${path:-}" ]]; do
    [[ -z "${path:-}" ]] && continue
    if is_shipped "$path"; then
      shipped=1
      break
    fi
  done < <(git -C "$root" diff --name-only "$merge_base" HEAD)
fi

if [[ "$shipped" -eq 0 ]]; then
  exit 0
fi

slug="${branch//\//-}"
fragment="$root/release-notes/scratchpad/${slug}.md"
if [[ -f "$fragment" ]] && grep -q '[^[:space:]]' "$fragment"; then
  exit 0
fi

echo "This branch changes a shipped path and has no release scratchpad fragment." >&2
echo "Write release-notes/scratchpad/${slug}.md. A line that says there is no shipped change is enough." >&2
exit 1
