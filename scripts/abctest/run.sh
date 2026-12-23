#!/usr/bin/env bash
# Runs the abctestall sweep, the smoke run, or the abctestdeferred queue under plan-runner
# (sibling checkout), one fresh agent per step, one step at a time, in Cursor or OpenCode.
#
# Each run is a plan set at .llm/plans/active/abctest-<mode>-<timestamp>/ built from
# .cursor/prompts/abctest/<mode>-COPY-PASTA.md. While a run has an unticked step it is continued
# instead of replaced, so runner flags (--resume 'msg', --clear, --dry-run, --stop-after NN) apply
# to it. Finished runs are removed on the next start; their final messages stay in
# .artifacts/plan-runner/<set>/.
#
# Usage: ./scripts/abctest/run.sh {all|smoke|deferred} [--harness cursor|opencode] [runner flags]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

usage() {
  echo "Usage: ./scripts/abctest/run.sh {all|smoke|deferred} [--harness cursor|opencode] [--resume 'msg'] [--clear] [--dry-run] [--stop-after NN]" >&2
}

mode="${1:-}"
case "$mode" in
  all | smoke | deferred) shift ;;
  *)
    usage
    exit 1
    ;;
esac

HARNESS=""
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
if [ -z "$HARNESS" ]; then
  if [ -n "${OPENCODE:-}" ]; then
    HARNESS=opencode
  else
    HARNESS=cursor
  fi
fi

RUNNER_DIR="${PLAN_RUNNER_DIR:-$(cd "$REPO_ROOT/.." && pwd)/org-shared/agent-tools/plan-runner}"
RUNNER="$RUNNER_DIR/run-plan-set.mjs"
TEMPLATE=".cursor/prompts/abctest/$mode-COPY-PASTA.md"
ACTIVE_DIR=".llm/plans/active"
DEFERRED_FILE="$ACTIVE_DIR/abctestall-deferred.md"

if [ ! -f "$RUNNER" ]; then
  echo "plan-runner not found at $RUNNER. Clone org-shared next to this repo." >&2
  exit 1
fi
if [ "$HARNESS" = "cursor" ] && [ ! -d "$RUNNER_DIR/node_modules" ]; then
  echo "Install plan-runner first: npm --prefix ../org-shared/agent-tools/plan-runner install" >&2
  exit 1
fi
if [ "$HARNESS" = "opencode" ] && ! command -v opencode > /dev/null 2>&1; then
  echo "opencode is not on PATH. Open the OpenCode shell or install the OpenCode CLI." >&2
  exit 1
fi
if ! command -v node > /dev/null 2>&1; then
  echo "node is not on PATH. Run from the repo root with direnv loaded." >&2
  exit 1
fi

set_is_open() {
  grep -q '^- \[ \] \*\*' "$ACTIVE_DIR/$1/COPY-PASTA.md" 2> /dev/null
}

# abctest all and smoke always reach iOS Maestro. abctest deferred reaches it only when the
# deferred file names an iOS flow. Metro has to already be the E2E bundle: a Metro started inside
# a step dies with that step, and port 8081 may belong to the operator's dev Metro.
run_needs_e2e_metro() {
  if [ "$mode" = "all" ] || [ "$mode" = "smoke" ]; then
    return 0
  fi
  if [ ! -f "$DEFERRED_FILE" ]; then
    return 1
  fi
  if grep -E -q 'apps/mobile/e2e|mobile:e2e|iOS Maestro' "$DEFERRED_FILE"; then
    return 0
  fi
  return 1
}

# Removes finished runs of this mode and prints the newest open one, if any.
find_open_set() {
  local prefix="$1" found="" dir name
  for dir in "$ACTIVE_DIR/$prefix"*/; do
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

for other_mode in all smoke deferred; do
  [ "$other_mode" = "$mode" ] && continue
  other_open="$(find_open_set "abctest-$other_mode-")"
  if [ -n "$other_open" ]; then
    echo "Warning: abctest $other_mode run $other_open is still open. Do not let two runs use the" >&2
    echo "test databases at once. Discard it with: rm -rf $ACTIVE_DIR/$other_open" >&2
  fi
done

open_set="$(find_open_set "abctest-$mode-")"

if [ -n "$open_set" ]; then
  echo "Continuing abctest $mode run $open_set"
else
  case " $* " in
    *" --resume "* | *" --clear "*)
      echo "No open abctest $mode run to continue. Start one with: ./scripts/abctest/run.sh $mode" >&2
      exit 1
      ;;
  esac
  if [ "$mode" = "deferred" ] && [ ! -f "$DEFERRED_FILE" ]; then
    echo "Nothing deferred: $DEFERRED_FILE does not exist."
    exit 0
  fi
fi

if run_needs_e2e_metro; then
  # Full preflight (Metro, managed API, test-assets, Docker, free disk, native stamp).
  # Exit 78 means the environment is blocked; fix the Error lines and rerun.
  if ! bash "$REPO_ROOT/scripts/mobile/e2e-preflight.sh"; then
    exit $?
  fi
fi

if [ -z "$open_set" ]; then
  open_set="abctest-$mode-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$ACTIVE_DIR/$open_set"
  sed "s/{{SET}}/$open_set/g" "$TEMPLATE" > "$ACTIVE_DIR/$open_set/COPY-PASTA.md"
  echo "Started abctest $mode run $open_set"
fi

if [ "${#ARGS[@]}" -gt 0 ]; then
  exec node "$RUNNER" "$open_set" --harness "$HARNESS" "${ARGS[@]}"
fi
exec node "$RUNNER" "$open_set" --harness "$HARNESS"
