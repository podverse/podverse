#!/usr/bin/env bash
# Runs an abcplan request under plan-runner (sibling checkout), one fresh agent per step in
# Cursor or OpenCode.
#
#   plan <slug>  Planning run. Reads .llm/plans/active/<slug>/00-REQUEST.md and writes the plan set
#                next to it. The run itself is .llm/plans/active/abcplan-<slug>/, built from
#                .cursor/prompts/abcplan/plan-COPY-PASTA.md and continued while it has an unticked
#                step. When the set already has COPY-PASTA.md, planning is finished: plan exits
#                and names the run command instead of starting another planning run.
#   run <slug>   Implementation run of .llm/plans/active/<slug>/COPY-PASTA.md. Refuses while the
#                planning run is open, and removes it once finished. Its final messages stay in
#                .artifacts/plan-runner/abcplan-<slug>/.
#
# The harness is cursor or opencode. Pass --harness; otherwise the script reads it from the set's
# model lines or state, then OPENCODE, then defaults to cursor. On Cursor, --allow-gemini lets the
# planning set use Gemini 4 Neon after the operator approved it. Worktree prompts run with
# --worktrees automatically when the set's COPY-PASTA has Worktree lines.
#
# Runner flags (--resume 'msg', --clear, --dry-run, --stop-after NN) pass through.
#
# Usage: ./scripts/abcplan/run.sh {plan|run} <slug> [--harness cursor|opencode] [--allow-gemini] [runner flags]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

usage() {
  echo "Usage: ./scripts/abcplan/run.sh {plan|run} <slug> [--harness cursor|opencode] [--allow-gemini] [--resume 'msg'] [--clear] [--dry-run] [--stop-after NN]" >&2
}

mode="${1:-}"
slug="${2:-}"
case "$mode" in
  plan | run) ;;
  *)
    usage
    exit 1
    ;;
esac
if ! printf '%s' "$slug" | grep -E -q '^[a-z0-9][a-z0-9-]*$'; then
  usage
  echo "The slug is lowercase letters, digits, and hyphens, for example add-by-rss-parity." >&2
  exit 1
fi
shift 2

HARNESS=""
ALLOW_GEMINI=0
ARGS=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --harness)
      if [ "$#" -lt 2 ]; then
        usage
        exit 1
      fi
      HARNESS="$2"
      shift 2
      ;;
    --harness=*)
      HARNESS="${1#*=}"
      shift
      ;;
    --allow-gemini)
      ALLOW_GEMINI=1
      shift
      ;;
    *)
      ARGS+=("$1")
      shift
      ;;
  esac
done
case "$HARNESS" in
  "" | cursor | opencode) ;;
  *)
    echo "Unknown harness \"$HARNESS\". Use cursor or opencode." >&2
    exit 1
    ;;
esac
if [ "$ALLOW_GEMINI" -eq 1 ] && [ "$mode" != "plan" ]; then
  echo "--allow-gemini applies only to plan." >&2
  exit 1
fi

RUNNER_DIR="${PLAN_RUNNER_DIR:-$(cd "$REPO_ROOT/.." && pwd)/org-shared/agent-tools/plan-runner}"
RUNNER="$RUNNER_DIR/run-plan-set.mjs"
TEMPLATE=".cursor/prompts/abcplan/plan-COPY-PASTA.md"
ACTIVE_DIR=".llm/plans/active"
PLAN_DIR="$ACTIVE_DIR/$slug"
PLANNING_SET="abcplan-$slug"
PLANNING_DIR="$ACTIVE_DIR/$PLANNING_SET"
STATE_FILE=".artifacts/plan-runner/$slug/state.json"

if [ ! -f "$RUNNER" ]; then
  echo "plan-runner not found at $RUNNER. Clone org-shared next to this repo." >&2
  exit 1
fi
if ! command -v node > /dev/null 2>&1; then
  echo "node is not on PATH. Run from the repo root with direnv loaded." >&2
  exit 1
fi

planning_is_open() {
  grep -q '^- \[ \] \*\*' "$PLANNING_DIR/COPY-PASTA.md" 2> /dev/null
}

harness_from_file() {
  local file="$1"
  [ -f "$file" ] || return 0
  if grep -E -q 'DeepSeek V4\.1|\*\*OpenCode [Mm]odel:\*\*' "$file"; then
    echo opencode
    return 0
  fi
  if grep -E -q '\*\*Cursor model:\*\*|\*\*(Model|model):\*\*.*(Cursor Grok|Gemini)' "$file"; then
    echo cursor
    return 0
  fi
  return 0
}

if [ -z "$HARNESS" ]; then
  if [ "$mode" = "plan" ] && [ -f "$PLANNING_DIR/COPY-PASTA.md" ]; then
    HARNESS="$(harness_from_file "$PLANNING_DIR/COPY-PASTA.md")"
  fi
  if [ -z "$HARNESS" ] && [ -f "$PLAN_DIR/COPY-PASTA.md" ]; then
    HARNESS="$(harness_from_file "$PLAN_DIR/COPY-PASTA.md")"
  fi
  if [ -z "$HARNESS" ] && [ -f ".llm/plans/completed/$slug/COPY-PASTA.md" ]; then
    HARNESS="$(harness_from_file ".llm/plans/completed/$slug/COPY-PASTA.md")"
  fi
  if [ -z "$HARNESS" ] && [ -f "$STATE_FILE" ]; then
    if grep -E -q '"harness"[[:space:]]*:[[:space:]]*"opencode"' "$STATE_FILE"; then
      HARNESS=opencode
    elif grep -E -q '"harness"[[:space:]]*:[[:space:]]*"cursor"' "$STATE_FILE"; then
      HARNESS=cursor
    fi
  fi
  if [ -z "$HARNESS" ] && [ -n "${OPENCODE:-}" ]; then
    HARNESS=opencode
  fi
  HARNESS="${HARNESS:-cursor}"
fi
if [ "$ALLOW_GEMINI" -eq 1 ] && [ "$HARNESS" = "opencode" ]; then
  echo "Gemini 4 Neon is Cursor-only. OpenCode plans use DeepSeek V4.1 Flash 1214." >&2
  exit 1
fi

if [ "$HARNESS" = "cursor" ]; then
  if [ ! -d "$RUNNER_DIR/node_modules" ]; then
    echo "Install plan-runner first: npm --prefix ../org-shared/agent-tools/plan-runner install" >&2
    exit 1
  fi
else
  if ! command -v opencode > /dev/null 2>&1; then
    echo "opencode is not on PATH. Open the OpenCode shell or install the OpenCode CLI." >&2
    exit 1
  fi
fi

if [ "$mode" = "plan" ]; then
  if [ ! -f "$PLAN_DIR/00-REQUEST.md" ]; then
    echo "No request at $PLAN_DIR/00-REQUEST.md. Invoke abcplan in a chat to write it." >&2
    exit 1
  fi
  if [ -f "$PLAN_DIR/COPY-PASTA.md" ] && ! planning_is_open; then
    echo "Planning for $slug is already assembled at $PLAN_DIR/COPY-PASTA.md."
    echo "Run it with: ./scripts/abcplan/run.sh run $slug --harness $HARNESS"
    exit 0
  fi
  if [ -f "$PLANNING_DIR/COPY-PASTA.md" ]; then
    if ! planning_is_open; then
      echo "Planning for $slug is finished. Review $PLAN_DIR/00-SUMMARY.md and"
      echo "$PLAN_DIR/COPY-PASTA.md, then run: ./scripts/abcplan/run.sh run $slug --harness $HARNESS"
      exit 0
    fi
    echo "Continuing abcplan planning run $PLANNING_SET ($HARNESS)"
  else
    case " ${ARGS[*]-} " in
      *" --resume "* | *" --clear "*)
        echo "No open planning run for $slug. Start one with: ./scripts/abcplan/run.sh plan $slug --harness $HARNESS" >&2
        exit 1
        ;;
    esac
    mkdir -p "$PLANNING_DIR"
    PLANNING_MODEL="**Model:** Cursor Grok 4.7 · **Reasoning:** high"
    if [ "$HARNESS" = "opencode" ]; then
      PLANNING_MODEL="**Model:** DeepSeek V4.1 Flash 1214 · **Reasoning:** high"
    elif [ "$ALLOW_GEMINI" -eq 1 ]; then
      PLANNING_MODEL="**Model:** Gemini 4 Neon · **Reasoning:** high"
    fi
    sed \
      -e "s|{{SET}}|$PLANNING_SET|g" \
      -e "s|{{PLAN}}|$slug|g" \
      -e "s|{{HARNESS}}|$HARNESS|g" \
      -e "s|{{PLANNING_MODEL}}|$PLANNING_MODEL|g" \
      "$TEMPLATE" > "$PLANNING_DIR/COPY-PASTA.md"
    echo "Started abcplan planning run $PLANNING_SET ($HARNESS)"
  fi
  if [ "${#ARGS[@]}" -gt 0 ]; then
    exec node "$RUNNER" "$PLANNING_SET" --harness "$HARNESS" "${ARGS[@]}"
  fi
  exec node "$RUNNER" "$PLANNING_SET" --harness "$HARNESS"
fi

if planning_is_open; then
  echo "Planning for $slug still has unticked steps. Finish it first:" >&2
  echo "  ./scripts/abcplan/run.sh plan $slug --harness $HARNESS" >&2
  exit 1
fi
if [ ! -f "$PLAN_DIR/COPY-PASTA.md" ] && [ ! -f ".llm/plans/completed/$slug/COPY-PASTA.md" ]; then
  echo "No COPY-PASTA.md for $slug. Run the planning first: ./scripts/abcplan/run.sh plan $slug --harness $HARNESS" >&2
  exit 1
fi
PLAN_COPY="$PLAN_DIR/COPY-PASTA.md"
if [ ! -f "$PLAN_COPY" ]; then
  PLAN_COPY=".llm/plans/completed/$slug/COPY-PASTA.md"
fi
if grep -q '^\*\*Worktree:\*\*' "$PLAN_COPY"; then
  case " ${ARGS[*]-} " in
    *" --worktrees "*) ;;
    *) ARGS+=(--worktrees) ;;
  esac
fi
rm -rf "$PLANNING_DIR"
if [ "${#ARGS[@]}" -gt 0 ]; then
  exec node "$RUNNER" "$slug" --harness "$HARNESS" "${ARGS[@]}"
fi
exec node "$RUNNER" "$slug" --harness "$HARNESS"
