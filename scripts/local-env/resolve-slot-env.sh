#!/usr/bin/env bash
# Resolves slot-scoped ports, DB names, Valkey DB indices, and prefixes for this Podverse checkout.
# Primary checkout resolves to slot 0 (legacy defaults). Linked worktrees acquire sticky slot 1..N.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd -P)"
TARGET_DIR="${1:-$REPO_ROOT}"

find_slot_cli() {
  if [[ -f "$REPO_ROOT/org-shared/worktree-env/bin/worktree-slot.mjs" ]]; then
    printf '%s\n' "$REPO_ROOT/org-shared/worktree-env/bin/worktree-slot.mjs"
    return 0
  fi
  if [[ -f "$REPO_ROOT/../org-shared/worktree-env/bin/worktree-slot.mjs" ]]; then
    printf '%s\n' "$REPO_ROOT/../org-shared/worktree-env/bin/worktree-slot.mjs"
    return 0
  fi
  return 1
}

emit_local_infra_secrets() {
  local db_env="$REPO_ROOT/infra/config/local/db.env"
  local kv_env="$REPO_ROOT/infra/config/local/keyvaldb.env"
  local mq_env="$REPO_ROOT/infra/config/local/mq.env"

  read_env_val() {
    local file="$1" key="$2"
    [[ -f "$file" ]] || return 0
    {
      grep -E "^${key}=" "$file" | head -n1 | cut -d= -f2- | sed -E 's/^["'"'"'](.*)["'"'"']$/\1/'
    } || true
  }

  local v
  # The local Postgres container maps POSTGRES_USER/POSTGRES_PASSWORD from DB_APP_OWNER_*.
  # Keep POSTGRES_* as a legacy fallback when present, but prefer the generated owner keys.
  for pair in \
    "DB_APP_READ_PASSWORD:TEST_DB_APP_READ_PASSWORD" \
    "DB_APP_READ_WRITE_PASSWORD:TEST_DB_APP_READ_WRITE_PASSWORD" \
    "DB_APP_MIGRATOR_PASSWORD:TEST_DB_APP_MIGRATOR_PASSWORD" \
    "DB_MANAGEMENT_READ_PASSWORD:TEST_DB_MANAGEMENT_READ_PASSWORD" \
    "DB_MANAGEMENT_READ_WRITE_PASSWORD:TEST_DB_MANAGEMENT_READ_WRITE_PASSWORD" \
    "DB_MANAGEMENT_MIGRATOR_PASSWORD:TEST_DB_MANAGEMENT_MIGRATOR_PASSWORD" \
    "POSTGRES_USER:TEST_PG_USER" \
    "POSTGRES_PASSWORD:TEST_PG_PASSWORD" \
    "DB_APP_OWNER_USER:TEST_PG_USER" \
    "DB_APP_OWNER_PASSWORD:TEST_PG_PASSWORD"; do
    local src="${pair%%:*}" dst="${pair##*:}"
    v="$(read_env_val "$db_env" "$src")"
    if [[ -n "$v" ]]; then
      printf "export %s='%s'\n" "$dst" "${v//\'/\'\\\'\'}"
    fi
  done

  v="$(read_env_val "$kv_env" "KEYVALDB_PASSWORD")"
  if [[ -n "$v" ]]; then
    printf "export TEST_KEYVALDB_PASSWORD='%s'\n" "${v//\'/\'\\\'\'}"
  fi

  v="$(read_env_val "$mq_env" "ARTEMIS_USER")"
  if [[ -n "$v" ]]; then
    printf "export TEST_MQ_USERNAME='%s'\n" "${v//\'/\'\\\'\'}"
  fi
  v="$(read_env_val "$mq_env" "ARTEMIS_PASSWORD")"
  if [[ -n "$v" ]]; then
    printf "export TEST_MQ_PASSWORD='%s'\n" "${v//\'/\'\\\'\'}"
  fi
}

emit_sandbox_slot_env() {
  local key
  for key in \
    WORKTREE_REPO WORKTREE_SLOT WORKTREE_DB_SUFFIX \
    DB_PORT DB_APP_NAME DB_MANAGEMENT_NAME \
    TEST_DB_PORT TEST_DB_NAME TEST_MANAGEMENT_DB_NAME \
    KEYVALDB_PORT KEYVALDB_DB TEST_KEYVALDB_PORT TEST_KEYVALDB_DB \
    MAILER_PORT MAILPIT_HTTP_PORT \
    API_PORT WEB_SIDECAR_PORT WEB_PORT \
    MANAGEMENT_API_PORT MANAGEMENT_WEB_SIDECAR_PORT MANAGEMENT_WEB_PORT \
    E2E_WEB_API_PORT E2E_WEB_SIDECAR_PORT E2E_WEB_PORT \
    E2E_MANAGEMENT_API_PORT E2E_MANAGEMENT_SIDECAR_PORT E2E_MANAGEMENT_WEB_PORT \
    E2E_MOBILE_API_PORT VITEST_API_PORT VITEST_MANAGEMENT_API_PORT \
    MESSAGE_QUEUE_PORT TEST_MQ_PORT MQ_QUEUE_PREFIX \
    DIRECTORY_FILTER_PORT MEILI_INDEX_PREFIX \
    MCP_HTTP_PORT TEST_ASSETS_PORT \
    E2E_WEB_REGISTRY_PORT E2E_MANAGEMENT_REGISTRY_PORT STORYBOOK_PORT; do
    if [[ -n "${!key+x}" ]]; then
      printf "export %s='%s'\n" "$key" "${!key//\'/\'\\\'\'}"
    fi
  done
}

emit_sandbox_backing_env() {
  local db_host="${TEST_DB_HOST:-${DB_HOST:-podverse_local_db}}"
  local keyvaldb_host="${TEST_KEYVALDB_HOST:-${KEYVALDB_HOST:-podverse_local_keyvaldb}}"
  local mq_host="${TEST_MQ_HOST:-${MESSAGE_QUEUE_HOST:-podverse_local_mq}}"
  local mq_port="${TEST_MQ_PORT:-${MESSAGE_QUEUE_PORT:-5672}}"
  local mailer_host="${TEST_MAILER_HOST:-${MAILER_HOST:-podverse_e2e_mailpit}}"
  local mailpit_http_host="${MAILPIT_HTTP_HOST:-$mailer_host}"

  # Older containers / direct shells may still carry the host-published MQ port. Inside the
  # backing network MQ always listens on 5672.
  if [[ "$mq_port" == "5684" ]]; then
    mq_port="5672"
  fi

  printf "export TEST_DB_HOST='%s'\n" "${db_host//\'/\'\\\'\'}"
  printf "export TEST_DB_PORT='%s'\n" "${TEST_DB_PORT:-${DB_PORT:-5432}}"
  printf "export TEST_KEYVALDB_HOST='%s'\n" "${keyvaldb_host//\'/\'\\\'\'}"
  printf "export TEST_KEYVALDB_PORT='%s'\n" "${TEST_KEYVALDB_PORT:-${KEYVALDB_PORT:-6379}}"
  printf "export TEST_MQ_HOST='%s'\n" "${mq_host//\'/\'\\\'\'}"
  printf "export TEST_MQ_PORT='%s'\n" "$mq_port"
  printf "export TEST_MAILER_HOST='%s'\n" "${mailer_host//\'/\'\\\'\'}"
  printf "export MAILER_HOST='%s'\n" "${mailer_host//\'/\'\\\'\'}"
  printf "export MAILPIT_HTTP_HOST='%s'\n" "${mailpit_http_host//\'/\'\\\'\'}"
  printf "export MAILPIT_HTTP_PORT='%s'\n" "${MAILPIT_HTTP_PORT:-8025}"
  printf "export MAILER_PORT='%s'\n" "${MAILER_PORT:-1025}"
}

# Mounted org-sandbox containers receive the slot env at container creation (with backing
# ports translated to their in-network values). Emit those values instead of re-acquiring
# a slot from the host registry.
if [[ "${ORG_SANDBOX_CONTAINER:-0}" == "1" && -n "${WORKTREE_SLOT:-}" ]]; then
  emit_sandbox_slot_env
  emit_sandbox_backing_env
  emit_local_infra_secrets
  exit 0
fi

if [[ -z "${CI:-}" ]] && SLOT_CLI="$(find_slot_cli)" && command -v node >/dev/null 2>&1; then
  node "$SLOT_CLI" env --cwd "$TARGET_DIR" --repo podverse --format shell
  emit_local_infra_secrets
  exit 0
fi

# Fallback (CI or environments without worktree-slot.mjs): slot 0 defaults
cat <<'EOF'
export WORKTREE_REPO='podverse'
export WORKTREE_SLOT='0'
export WORKTREE_DB_SUFFIX=''
export DB_PORT='5432'
export DB_APP_NAME='podverse_app'
export DB_MANAGEMENT_NAME='podverse_management'
export TEST_DB_PORT='5432'
export TEST_DB_NAME='podverse_app_test'
export TEST_MANAGEMENT_DB_NAME='podverse_management_test'
export KEYVALDB_PORT='6379'
export KEYVALDB_DB='0'
export TEST_KEYVALDB_PORT='6379'
export TEST_KEYVALDB_DB='1'
export MESSAGE_QUEUE_PORT='5684'
export TEST_MQ_PORT='5684'
export MQ_QUEUE_PREFIX=''
export DIRECTORY_FILTER_PORT='7700'
export MEILI_INDEX_PREFIX=''
export MAILER_PORT='1025'
export MAILPIT_HTTP_PORT='8025'
export API_PORT='3000'
export WEB_SIDECAR_PORT='3001'
export WEB_PORT='3002'
export MANAGEMENT_API_PORT='3100'
export MANAGEMENT_WEB_SIDECAR_PORT='3101'
export MANAGEMENT_WEB_PORT='3102'
export MCP_HTTP_PORT='3010'
export TEST_ASSETS_PORT='2111'
export E2E_WEB_API_PORT='4030'
export E2E_WEB_SIDECAR_PORT='4031'
export E2E_WEB_PORT='4032'
export E2E_MANAGEMENT_API_PORT='4130'
export E2E_MANAGEMENT_SIDECAR_PORT='4131'
export E2E_MANAGEMENT_WEB_PORT='4132'
export E2E_MOBILE_API_PORT='4230'
export VITEST_API_PORT='29999'
export VITEST_MANAGEMENT_API_PORT='19999'
EOF
