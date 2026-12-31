# Shared single-flight lock entry point for lane-B host mobile scripts.
# Source from a repo script that has already resolved SCRIPT_DIR and REPO_ROOT:
#   SCRIPT_FILE="$SCRIPT_DIR/$(basename "${BASH_SOURCE[0]}")"
#   source "$SCRIPT_DIR/host-mobile-lock-exec.sh"
#   host_mobile_lock_reexec "$SCRIPT_FILE" "$REPO_ROOT" "$@"
#
# The Node wrapper acquires ~/.config/podverse-org/host-mobile.lock, holds it for the
# process lifetime, forwards signals, and releases it on exit. Container (lane A) and
# BrowserStack (lane C) lanes do not take this lock.

host_mobile_lock_reexec() {
  local script_file="$1"
  local repo_root="$2"
  shift 2

  if [[ "${PODVERSE_HOST_MOBILE_LOCK_HELD:-0}" == "1" ]]; then
    return 0
  fi
  if [[ "${ORG_SANDBOX_CONTAINER:-0}" == "1" ]]; then
    return 0
  fi

  local rel="${script_file#"$repo_root"/}"
  local command="bash $rel"
  if [[ "$#" -gt 0 ]]; then
    command="$command $*"
  fi

  exec node "$(dirname "$script_file")/host-mobile-lock.mjs" run \
    --worktree "$repo_root" \
    --command "$command" \
    -- bash "$script_file" "$@"
}
