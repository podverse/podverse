#!/usr/bin/env bash
# Removes the local backing Docker network when it is unused. Long-lived org-sandbox
# containers and shared host services can stay attached to podverse_local_network after
# dev-env down/wipe; skip removal in that case instead of failing local_clean/wipe, and
# never stop or remove attached containers.
set -euo pipefail

NETWORK="${1:-podverse_local_network}"

network_endpoints() {
  docker network inspect \
    -f '{{range .Containers}}{{.Name}} {{end}}' \
    "$NETWORK" 2>/dev/null |
    sed -e 's/[[:space:]]\{1,\}/ /g' -e 's/^ //' -e 's/ $//'
}

print_skip_attached() {
  local endpoints="$1"
  printf 'Skipping Docker network removal: %s still has attached endpoints (%s).\n' \
    "$NETWORK" "$endpoints"
}

if ! docker network inspect "$NETWORK" >/dev/null 2>&1; then
  exit 0
fi

endpoints="$(network_endpoints)"
if [[ -n "$endpoints" ]]; then
  print_skip_attached "$endpoints"
  exit 0
fi

if ! output="$(docker network rm "$NETWORK" 2>&1)"; then
  # An endpoint can attach between inspect and rm (for example a concurrent sandbox start).
  endpoints="$(network_endpoints || true)"
  if [[ -n "$endpoints" ]]; then
    print_skip_attached "$endpoints"
    exit 0
  fi
  printf '%s\n' "$output" >&2
  exit 1
fi
