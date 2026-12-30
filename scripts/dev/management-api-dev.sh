#!/usr/bin/env bash
# Run the Management API dev server. Inside org-sandbox the launcher exports the main
# API's slot port as API_PORT globally. The Management API uses the same variable name
# for its own listener, and dotenv does not override an already-exported process env
# var, so sandbox dev must bind the Management API's dedicated MANAGEMENT_API_PORT
# without changing host or production behavior.

set -euo pipefail

if [[ "${ORG_SANDBOX_CONTAINER:-}" == "1" && -n "${MANAGEMENT_API_PORT:-}" ]]; then
  export API_PORT="$MANAGEMENT_API_PORT"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/../../apps/management-api" && pwd)"
cd "$APP_DIR"

case "${1:-}" in
  dev)
    tsc
    tsc-alias
    exec node ./dist/index.js
    ;;
  watch)
    tsc --build --watch --preserveWatchOutput &
    tsc-alias --watch &
    nodemon \
      --delay 1000ms \
      --watch dist \
      --watch ../../packages/helpers/dist \
      --watch ../../packages/orm/dist \
      --watch ../../packages/notifications/dist \
      --watch ../../packages/parser/dist \
      --watch ../../packages/mq/dist \
      dist/index.js
    ;;
  *)
    echo "Usage: $0 dev|watch" >&2
    exit 2
    ;;
esac
