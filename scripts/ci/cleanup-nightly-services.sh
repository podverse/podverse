#!/usr/bin/env bash
# Tear down processes and test containers started by the nightly E2E scripts.
# Safe to call more than once and never fails the surrounding workflow.

set -uo pipefail

SCOPE="${1:-all}"
if [[ "$SCOPE" == "--scope" ]]; then
  SCOPE="${2:-all}"
  shift 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

kill_tree() {
  local pid="$1"
  local signal="$2"
  local child=""
  if command -v pgrep > /dev/null 2>&1; then
    while IFS= read -r child; do
      [[ -n "$child" ]] || continue
      kill_tree "$child" "$signal"
    done < <(pgrep -P "$pid" 2> /dev/null || true)
  fi
  kill "-${signal}" "$pid" 2> /dev/null || true
}

stop_pid_file() {
  local pid_file="$1"
  [[ -f "$pid_file" ]] || return 0
  local pid=""
  pid="$(tr -d '[:space:]' < "$pid_file" 2> /dev/null || true)"
  if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2> /dev/null; then
    echo "Stopping process tree from ${pid_file} (pid ${pid})..."
    kill_tree "$pid" TERM
    local waited=0
    while kill -0 "$pid" 2> /dev/null && ((waited < 20)); do
      sleep 0.5
      waited=$((waited + 1))
    done
    if kill -0 "$pid" 2> /dev/null; then
      kill_tree "$pid" KILL
    fi
  fi
  rm -f "$pid_file"
}

stop_mobile_services() {
  if [[ -f "$REPO_ROOT/scripts/mobile/e2e-api.sh" ]]; then
    bash "$REPO_ROOT/scripts/mobile/e2e-api.sh" stop > /dev/null 2>&1 || true
  fi
  if [[ -f "$REPO_ROOT/scripts/mobile/e2e-test-assets.sh" ]]; then
    bash "$REPO_ROOT/scripts/mobile/e2e-test-assets.sh" stop > /dev/null 2>&1 || true
  fi
  for pid_file in "$REPO_ROOT"/.artifacts/nightly/*metro*.pid; do
    [[ -f "$pid_file" ]] || continue
    stop_pid_file "$pid_file"
  done
}

stop_test_containers() {
  if ! command -v docker > /dev/null 2>&1; then
    return 0
  fi
  local container=""
  for container in podverse_test_postgres podverse_test_valkey podverse_e2e_mailpit; do
    if docker ps -aq -f "name=^/${container}$" 2> /dev/null | grep -q .; then
      echo "Removing nightly test container ${container}..."
      docker rm -f "$container" > /dev/null 2>&1 || true
    fi
  done
}

case "$SCOPE" in
  mobile | all)
    stop_mobile_services
    stop_test_containers
    ;;
  web-api | web)
    stop_test_containers
    ;;
  *)
    echo "Usage: bash scripts/ci/cleanup-nightly-services.sh [--scope all|mobile|web-api]" >&2
    exit 1
    ;;
esac

exit 0
