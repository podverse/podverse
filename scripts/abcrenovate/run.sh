#!/usr/bin/env bash
# Finishes open Renovate pull requests under plan-runner (sibling agent-tools checkout): one
# fresh Cursor agent per pull request that needs work, each in its own worktree on that
# renovate/* branch.
#
# The Dependency Dashboard is never edited. Open Renovate PRs are the input. A PR is green and
# skipped when all of these hold:
#   - its newest <!-- abcrenovate head=<sha> --> comment names the current head SHA
#   - GitHub does not report a merge conflict with the base branch
#   - no check on the head commit failed
# Anything else queues the PR, and the reasons go into that agent's prompt. A PR whose checks
# are still running is skipped until they finish.
#
# Usage: ./scripts/abcrenovate/run.sh [--dry-run] [--resume 'msg'] [--clear] [--stop-after NN]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

usage() {
  echo "Usage: ./scripts/abcrenovate/run.sh [--dry-run] [--resume 'msg'] [--clear] [--stop-after NN]" >&2
}

RUNNER_DIR="$(cd "$REPO_ROOT/.." && pwd)/agent-tools/plan-runner"
RUNNER="$RUNNER_DIR/run-plan-set.mjs"
ACTIVE_DIR=".llm/plans/active"
SEP=$'\x1f'

if [ ! -f "$RUNNER" ]; then
  echo "plan-runner not found at $RUNNER. Clone agent-tools next to this repo." >&2
  exit 1
fi
if [ ! -d "$RUNNER_DIR/node_modules" ]; then
  echo "Install plan-runner first: npm --prefix ../agent-tools/plan-runner install" >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "node is not on PATH. Run from the repo root with direnv loaded." >&2
  exit 1
fi
if ! command -v gh >/dev/null 2>&1; then
  echo "gh is not on PATH." >&2
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "gh is not authenticated. Run: gh auth login" >&2
  exit 1
fi

set_is_open() {
  grep -q '^- \[ \] \*\*' "$ACTIVE_DIR/$1/COPY-PASTA.md" 2>/dev/null
}

find_open_set() {
  local found="" dir name
  for dir in "$ACTIVE_DIR"/abcrenovate-*/; do
    [ -d "$dir" ] || continue
    name="$(basename "$dir")"
    if set_is_open "$name"; then
      found="$name"
    else
      rm -rf "$dir"
    fi
  done
  echo "$found"
}

escape_md() {
  printf '%s' "$1" | sed 's/`/\\`/g'
}

# Prints the SHA in the newest abcrenovate marker comment on the PR, or nothing.
latest_marker() {
  gh api "repos/{owner}/{repo}/issues/$1/comments" --paginate \
    --jq '.[] | select(.body | test("<!-- abcrenovate head=[0-9a-f]+ -->")) | .body | capture("<!-- abcrenovate head=(?<sha>[0-9a-f]+) -->").sha' \
    2>/dev/null | tail -n 1
}

worktree_dir() {
  local slug
  slug="$(printf '%s' "$1" | tr '/-' '__')"
  printf '%s/%s_%s' "$(cd "$REPO_ROOT/.." && pwd)" "$(basename "$REPO_ROOT")" "$slug"
}

# A finished abcrenovate step leaves nothing unpushed. A leftover worktree from an earlier run
# is reset to the remote branch so the next agent starts from what the PR shows.
reset_leftover_worktree() {
  local branch="$1" dir ahead
  dir="$(worktree_dir "$branch")"
  [ -d "$dir" ] || return 0
  git -C "$dir" rev-parse --git-dir >/dev/null 2>&1 || return 0
  git -C "$dir" fetch --quiet origin "$branch"
  if [ -n "$(git -C "$dir" status --porcelain --ignore-submodules=all)" ]; then
    echo "  $dir has uncommitted changes. Leave it clean or remove it, then run again." >&2
    return 1
  fi
  ahead="$(git -C "$dir" log --oneline "origin/$branch..HEAD")"
  if [ -n "$ahead" ]; then
    echo "  Resetting $dir to origin/$branch; dropping unpushed commits:"
    printf '%s\n' "$ahead" | sed 's/^/    /'
  fi
  git -C "$dir" reset --quiet --hard "origin/$branch"
}

append_prompt() {
  local out="$1" i="$2" number="$3" title="$4" url="$5" branch="$6" head="$7" labels="$8"
  local reasons="$9" failing="${10}"
  local title_esc id
  title_esc="$(escape_md "$title")"
  id="$(printf '%02d' "$i")"
  {
    printf -- '- [ ] **%s — #%s %s**\n' "$id" "$number" "$title_esc"
    echo
    echo "**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high"
    echo
    echo "**Worktree:** \`$branch\`"
    echo
    echo '**Setup:** git fetch --quiet origin develop && git -C llm-guidance fetch --quiet origin && git -C llm-guidance checkout --quiet --detach "$(git rev-parse origin/develop:llm-guidance)"'
    echo
    echo "**Setup:** npm run deps:init"
    echo
    echo "**Git:** push"
    echo
    echo '```'
    echo "You are step $id of an abcrenovate run. Follow"
    echo 'llm-guidance/skills/abcrenovate/SKILL.md § Runner step in full.'
    echo
    echo "Pull request: #$number"
    echo "URL: $url"
    echo "Branch: $branch"
    echo "Head SHA: $head"
    echo "Title: $title"
    echo "Labels: ${labels:-none}"
    echo "Why this run: $reasons"
    if [ -n "$failing" ]; then
      echo "Failing checks: $failing"
    fi
    echo
    echo 'Start from the reasons above. Commit and push only this branch when there are'
    echo 'changes. Leave a ready-to-merge comment with the abcrenovate head marker for the'
    echo 'pushed head. Do not merge. Do not edit the Dependency Dashboard.'
    echo '```'
    echo
  } >>"$out"
}

write_header() {
  local out="$1" set_name="$2"
  {
    echo "# abcrenovate run $set_name"
    echo
    echo "Generated by \`./scripts/abcrenovate/run.sh\`. One agent per Renovate pull request"
    echo "that needs work. Follow llm-guidance/skills/abcrenovate/SKILL.md § Runner step. Do"
    echo "not edit the Dependency Dashboard. Do not merge."
    echo
    echo "**Optional — run the set unattended (Root tab):**"
    echo "\`./scripts/abcrenovate/run.sh\`. It stops at the first blocker; see the plan-runner"
    echo "README to resume."
    echo
    echo "## Renovate pull requests"
    echo
  } >"$out"
}

DRY_RUN=0
RESUME_OR_CLEAR=0
PASS_ARGS=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      PASS_ARGS+=("$1")
      shift
      ;;
    --resume | --stop-after)
      RESUME_OR_CLEAR=1
      PASS_ARGS+=("$1" "${2:-}")
      shift 2
      ;;
    --clear)
      RESUME_OR_CLEAR=1
      PASS_ARGS+=("$1")
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      usage
      exit 1
      ;;
  esac
done

open_set="$(find_open_set)"

if [ -n "$open_set" ]; then
  echo "Continuing abcrenovate run $open_set"
  if [ "$DRY_RUN" -eq 1 ]; then
    exec node "$RUNNER" "$open_set" --worktrees --dry-run
  fi
  exec node "$RUNNER" "$open_set" --worktrees "${PASS_ARGS[@]}"
fi

if [ "$RESUME_OR_CLEAR" -eq 1 ]; then
  echo "No open abcrenovate run to continue. Start one with: ./scripts/abcrenovate/run.sh" >&2
  exit 1
fi

echo "Fetching origin…"
git fetch --quiet origin

TMP_LIST="$(mktemp)"
QUEUE="$(mktemp)"
trap 'rm -f "$TMP_LIST" "$QUEUE"' EXIT

gh pr list --state open --limit 50 \
  --json number,title,url,headRefName,headRefOid,author,labels,mergeable,statusCheckRollup \
  --jq '
    def failed: (((.conclusion // "") | test("^(FAILURE|CANCELLED|TIMED_OUT|ACTION_REQUIRED|STARTUP_FAILURE)$"))
      or ((.state // "") | test("^(FAILURE|ERROR)$")));
    def running: (((.status // "") | test("^(QUEUED|IN_PROGRESS|PENDING|WAITING|REQUESTED)$"))
      or ((.state // "") | test("^(PENDING|EXPECTED)$")));
    .[]
    | select(.author.login | test("renovate"; "i"))
    | (.statusCheckRollup // []) as $checks
    | [
        (.number | tostring),
        .title,
        .url,
        .headRefName,
        .headRefOid,
        ([.labels[].name] | join(",")),
        (.mergeable // "UNKNOWN"),
        ([$checks[] | select(running)] | length | tostring),
        ([$checks[] | select(failed) | ((.name // .context // "check") + " " + (.detailsUrl // .targetUrl // ""))] | join(" ; "))
      ]
    | join("\u001f")
  ' >"$TMP_LIST"

SELECTED=0
while IFS="$SEP" read -r number title url branch head labels mergeable running failing; do
  [ -z "${number:-}" ] && continue
  reasons=()
  if [ "$mergeable" = "CONFLICTING" ]; then
    reasons+=("merge conflict with develop")
  fi
  if [ -n "$failing" ]; then
    reasons+=("failing checks")
  fi
  marker="$(latest_marker "$number")"
  if [ -z "$marker" ]; then
    reasons+=("no abcrenovate comment yet")
  elif [ "$marker" != "$head" ]; then
    reasons+=("head ${head:0:8} is not the commit the last abcrenovate comment named (${marker:0:8})")
  fi

  if [ "${#reasons[@]}" -eq 0 ]; then
    if [ "$running" != "0" ]; then
      echo "Skip #$number ($branch): checks still running; run again after they finish"
    else
      echo "Skip #$number ($branch): green"
    fi
    continue
  fi

  joined="$(printf '%s; ' "${reasons[@]}")"
  joined="${joined%; }"
  printf '%s\n' "$number$SEP$title$SEP$url$SEP$branch$SEP$head$SEP$labels$SEP$joined$SEP$failing" >>"$QUEUE"
  SELECTED=$((SELECTED + 1))
  echo "Queue #$number ($branch): $joined"
done <"$TMP_LIST"

if [ "$SELECTED" -eq 0 ]; then
  echo "Nothing to do: every open Renovate pull request is green."
  exit 0
fi

if [ "$DRY_RUN" -eq 1 ]; then
  echo "Dry run: would start $SELECTED agent(s). No set written, no worktree reset."
  exit 0
fi

while IFS="$SEP" read -r _number _title _url branch _rest; do
  [ -z "${branch:-}" ] && continue
  reset_leftover_worktree "$branch"
done <"$QUEUE"

open_set="abcrenovate-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$ACTIVE_DIR/$open_set"
COPY_PASTA="$ACTIVE_DIR/$open_set/COPY-PASTA.md"
write_header "$COPY_PASTA" "$open_set"

i=1
while IFS="$SEP" read -r number title url branch head labels reasons failing; do
  [ -z "${number:-}" ] && continue
  append_prompt "$COPY_PASTA" "$i" "$number" "$title" "$url" "$branch" "$head" "$labels" "$reasons" "$failing"
  i=$((i + 1))
done <"$QUEUE"

echo "Started abcrenovate run $open_set"
exec node "$RUNNER" "$open_set" --worktrees "${PASS_ARGS[@]}"
