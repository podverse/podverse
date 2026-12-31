#!/usr/bin/env bash
# Container- and host-safe Postgres initialization for local Podverse development.
#
# Usage (from repo root):
#   bash scripts/database/local-db-init.sh init
#   bash scripts/database/local-db-init.sh management
#   bash scripts/database/local-db-init.sh sync-passwords
#
# Inside org-sandbox (ORG_SANDBOX_CONTAINER=1), psql talks to the slot's backing database
# using DB_HOST=podverse_local_db and the slot-scoped DB names injected by the launcher.
# On the host, Docker exec against podverse_local_db is used for bootstrap/extensions/seeds/
# contract verification, and the linear migration runner falls back to Docker when host psql
# is unavailable. No host psql is required.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

ACTION="${1:-init}"
case "$ACTION" in
  init | management | sync-passwords) ;;
  -h | --help)
    sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
  *)
    echo "Usage: $0 <init|management|sync-passwords>" >&2
    exit 2
    ;;
esac

DB_ENV="$REPO_ROOT/infra/config/local/db.env"
if [[ ! -f "$DB_ENV" ]]; then
  echo "Missing $DB_ENV. Run: make local_env_setup" >&2
  exit 1
fi

# Preserve slot-scoped DB identity injected by org-sandbox before sourcing base db.env.
ORIG_DB_HOST="${DB_HOST:-}"
ORIG_DB_PORT="${DB_PORT:-}"
ORIG_DB_APP_NAME="${DB_APP_NAME:-}"
ORIG_DB_MANAGEMENT_NAME="${DB_MANAGEMENT_NAME:-}"

set -a
# shellcheck disable=SC1090
. "$DB_ENV"
set +a

SANDBOX_MODE=0
if [[ "${ORG_SANDBOX_CONTAINER:-0}" == "1" ]]; then
  SANDBOX_MODE=1
  DB_HOST="${ORIG_DB_HOST:-podverse_local_db}"
  DB_PORT="${ORIG_DB_PORT:-5432}"
  if [[ -n "$ORIG_DB_APP_NAME" ]]; then
    DB_APP_NAME="$ORIG_DB_APP_NAME"
  fi
  if [[ -n "$ORIG_DB_MANAGEMENT_NAME" ]]; then
    DB_MANAGEMENT_NAME="$ORIG_DB_MANAGEMENT_NAME"
  fi
else
  SLOT_ENV="$(bash "$REPO_ROOT/scripts/local-env/resolve-slot-env.sh")"
  if [[ -n "$SLOT_ENV" ]]; then
    eval "$SLOT_ENV"
  fi
  DB_HOST="${DB_HOST:-localhost}"
  DB_PORT="${DB_PORT:-5432}"
fi

export DB_HOST DB_PORT DB_APP_NAME DB_MANAGEMENT_NAME
export DB_APP_OWNER_USER DB_APP_OWNER_PASSWORD
export DB_APP_MIGRATOR_USER DB_APP_MIGRATOR_PASSWORD
export DB_APP_READ_WRITE_USER DB_APP_READ_WRITE_PASSWORD
export DB_APP_READ_USER DB_APP_READ_PASSWORD
export DB_MANAGEMENT_OWNER_USER DB_MANAGEMENT_OWNER_PASSWORD
export DB_MANAGEMENT_MIGRATOR_USER DB_MANAGEMENT_MIGRATOR_PASSWORD
export DB_MANAGEMENT_READ_WRITE_USER DB_MANAGEMENT_READ_WRITE_PASSWORD
export DB_MANAGEMENT_READ_USER DB_MANAGEMENT_READ_PASSWORD

PGPASS_FILE=""
cleanup() {
  if [[ -n "$PGPASS_FILE" ]]; then
    rm -f "$PGPASS_FILE"
  fi
}
trap cleanup EXIT

require_docker_host() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "docker is required outside org-sandbox; run this inside the org-sandbox container instead." >&2
    exit 1
  fi
  if ! docker inspect -f '{{.State.Running}}' podverse_local_db 2>/dev/null | grep -q '^true$'; then
    echo "Postgres container podverse_local_db is not running. Start infra (make local_infra_up) first." >&2
    exit 1
  fi
}

psql_as() {
  local user="$1"
  local password="$2"
  local database="$3"
  local sql="$4"
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    PGPASSWORD="$password" psql \
      -h "$DB_HOST" \
      -p "$DB_PORT" \
      -U "$user" \
      -d "$database" \
      -v ON_ERROR_STOP=1 \
      -t -A \
      -c "$sql"
  else
    docker exec -i \
      -e "PGPASSWORD=$password" \
      podverse_local_db \
      psql -U "$user" -d "$database" -v ON_ERROR_STOP=1 -t -A -c "$sql"
  fi
}

wait_for_db() {
  echo "Waiting for database to be ready..."
  local i
  for i in $(seq 1 30); do
    if [[ "$SANDBOX_MODE" == 1 ]]; then
      if pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_APP_OWNER_USER" -d postgres >/dev/null 2>&1; then
        return 0
      fi
    else
      require_docker_host
      if docker exec podverse_local_db pg_isready -U "$DB_APP_OWNER_USER" >/dev/null 2>&1; then
        return 0
      fi
    fi
    echo "  Database not ready, waiting... ($i/30)"
    if [[ "$i" -eq 30 ]]; then
      echo "Database did not become ready in time." >&2
      exit 1
    fi
    sleep 2
  done
}

ensure_database_exists() {
  local db_name="$1"
  local escaped="${db_name//\'/\'\'}"
  local exists
  exists="$(psql_as "$DB_APP_OWNER_USER" "$DB_APP_OWNER_PASSWORD" postgres \
    "SELECT 1 FROM pg_database WHERE datname = '${escaped}';")"
  if [[ "$exists" != "1" ]]; then
    local escaped_ident="${db_name//\"/\"\"}"
    psql_as "$DB_APP_OWNER_USER" "$DB_APP_OWNER_PASSWORD" postgres \
      "CREATE DATABASE \"${escaped_ident}\";" >/dev/null
  fi
}

pgpass_escape() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/:/\\:/g'
}

ensure_pgpass() {
  if [[ -n "$PGPASS_FILE" ]]; then
    return 0
  fi
  PGPASS_FILE="$(mktemp "${TMPDIR:-/tmp}/podverse-pgpass.XXXXXX")"
  chmod 600 "$PGPASS_FILE"
  local host port
  host="$(pgpass_escape "$DB_HOST")"
  port="$(pgpass_escape "$DB_PORT")"
  {
    printf '%s:%s:%s:%s:%s\n' \
      "$host" "$port" "$(pgpass_escape "$DB_APP_NAME")" \
      "$(pgpass_escape "$DB_APP_OWNER_USER")" "$(pgpass_escape "$DB_APP_OWNER_PASSWORD")"
    printf '%s:%s:%s:%s:%s\n' \
      "$host" "$port" "$(pgpass_escape "$DB_APP_NAME")" \
      "$(pgpass_escape "$DB_APP_MIGRATOR_USER")" "$(pgpass_escape "$DB_APP_MIGRATOR_PASSWORD")"
    printf '%s:%s:%s:%s:%s\n' \
      "$host" "$port" "$(pgpass_escape "$DB_MANAGEMENT_NAME")" \
      "$(pgpass_escape "$DB_MANAGEMENT_OWNER_USER")" "$(pgpass_escape "$DB_MANAGEMENT_OWNER_PASSWORD")"
    printf '%s:%s:%s:%s:%s\n' \
      "$host" "$port" "$(pgpass_escape "$DB_MANAGEMENT_NAME")" \
      "$(pgpass_escape "$DB_MANAGEMENT_MIGRATOR_USER")" "$(pgpass_escape "$DB_MANAGEMENT_MIGRATOR_PASSWORD")"
  } >"$PGPASS_FILE"
}

run_bootstrap_step() {
  local step="$1"
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    ensure_pgpass
    local script_name
    if [[ "$step" == "1" ]]; then
      script_name="0001_create_app_db_users.sh"
    else
      script_name="0002_create_management_db_users.sh"
    fi
    env -u PGPASSWORD \
      PGHOST="$DB_HOST" \
      PGPORT="$DB_PORT" \
      PGPASSFILE="$PGPASS_FILE" \
      bash "$REPO_ROOT/infra/k8s/base/db/source/bootstrap/$script_name"
  else
    require_docker_host
    DB_APP_NAME="$DB_APP_NAME" DB_MANAGEMENT_NAME="$DB_MANAGEMENT_NAME" \
      bash "$REPO_ROOT/scripts/database/run-postgres-bootstrap-in-container.sh" \
      podverse_local_db "$DB_ENV" "$step"
  fi
}

run_linear_migrations() {
  local database="$1"
  DB_HOST="$DB_HOST" DB_PORT="$DB_PORT" \
  DB_APP_NAME="$DB_APP_NAME" DB_MANAGEMENT_NAME="$DB_MANAGEMENT_NAME" \
    bash "$REPO_ROOT/scripts/database/run-linear-migrations.sh" --database "$database"
}

seed_local_accounts() {
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    PGPASSWORD="$DB_APP_OWNER_PASSWORD" psql \
      -h "$DB_HOST" \
      -p "$DB_PORT" \
      -U "$DB_APP_OWNER_USER" \
      -d "$DB_APP_NAME" \
      -v ON_ERROR_STOP=1 \
      -f "$REPO_ROOT/infra/development/seeds/local-dev-accounts.sql" >/dev/null
  else
    docker exec -i podverse_local_db \
      psql -U "$DB_APP_OWNER_USER" -d "$DB_APP_NAME" \
      -f /opt/database/seed-scripts/local-dev-accounts.sql >/dev/null
  fi
}

ensure_extensions() {
  psql_as "$DB_APP_OWNER_USER" "$DB_APP_OWNER_PASSWORD" "$DB_APP_NAME" \
    'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";' >/dev/null
  psql_as "$DB_MANAGEMENT_OWNER_USER" "$DB_MANAGEMENT_OWNER_PASSWORD" "$DB_MANAGEMENT_NAME" \
    'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";' >/dev/null
}

run_contract_in_db_container() {
  require_docker_host
  docker exec -i \
    -e "DB_HOST=localhost" \
    -e "DB_PORT=5432" \
    -e "DB_APP_NAME=$DB_APP_NAME" \
    -e "DB_APP_OWNER_USER=$DB_APP_OWNER_USER" \
    -e "DB_APP_OWNER_PASSWORD=$DB_APP_OWNER_PASSWORD" \
    -e "DB_APP_READ_WRITE_USER=$DB_APP_READ_WRITE_USER" \
    -e "DB_APP_READ_WRITE_PASSWORD=$DB_APP_READ_WRITE_PASSWORD" \
    -e "DB_APP_READ_USER=$DB_APP_READ_USER" \
    -e "DB_APP_READ_PASSWORD=$DB_APP_READ_PASSWORD" \
    -e "DB_MANAGEMENT_NAME=$DB_MANAGEMENT_NAME" \
    -e "DB_MANAGEMENT_OWNER_USER=$DB_MANAGEMENT_OWNER_USER" \
    -e "DB_MANAGEMENT_OWNER_PASSWORD=$DB_MANAGEMENT_OWNER_PASSWORD" \
    -e "DB_MANAGEMENT_READ_WRITE_USER=$DB_MANAGEMENT_READ_WRITE_USER" \
    -e "DB_MANAGEMENT_READ_WRITE_PASSWORD=$DB_MANAGEMENT_READ_WRITE_PASSWORD" \
    -e "DB_MANAGEMENT_READ_USER=$DB_MANAGEMENT_READ_USER" \
    -e "DB_MANAGEMENT_READ_PASSWORD=$DB_MANAGEMENT_READ_PASSWORD" \
    podverse_local_db \
    bash -s <"$REPO_ROOT/infra/k8s/base/ops/source/database/runner/verify-bootstrap-contract.sh"
}

verify_contract() {
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    DB_HOST="$DB_HOST" DB_PORT="$DB_PORT" \
      bash "$REPO_ROOT/scripts/database/verify-bootstrap-contract.sh"
    return
  fi
  run_contract_in_db_container
}

init_app() {
  wait_for_db
  ensure_database_exists "$DB_APP_NAME"
  # Bootstrap 0001 must run before migrations on fresh databases: it creates/syncs roles and
  # grants schema CREATE plus migrator default privileges so migrations can create tables and
  # runtime read/read_write roles inherit access to migration-created objects.
  echo "Syncing app DB roles and grants (bootstrap 0001)..."
  run_bootstrap_step 1
  echo "Applying app linear migrations..."
  run_linear_migrations app
  echo "Seeding local dev accounts..."
  seed_local_accounts
}

init_management() {
  wait_for_db
  ensure_database_exists "$DB_APP_NAME"
  echo "Syncing management DB roles and passwords (bootstrap 0002)..."
  run_bootstrap_step 2
  echo "Waiting for management database to be ready..."
  wait_for_db
  echo "Applying management linear migrations..."
  run_linear_migrations management
}

sync_passwords() {
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    if ! pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_APP_OWNER_USER" -d postgres >/dev/null 2>&1; then
      echo "Postgres at ${DB_HOST}:${DB_PORT} is not reachable; skipping password sync."
      echo "Start infra, then run: make local_db_sync_passwords"
      return 0
    fi
  else
    if ! command -v docker >/dev/null 2>&1 \
      || ! docker inspect -f '{{.State.Running}}' podverse_local_db 2>/dev/null | grep -q '^true$'; then
      echo "Postgres container podverse_local_db is not running; skipping password sync."
      echo "Start infra (make local_infra_up) then run: make local_db_sync_passwords"
      return 0
    fi
  fi
  ensure_database_exists "$DB_APP_NAME"
  echo "Syncing Postgres role passwords from infra/config/local/db.env..."
  run_bootstrap_step 1
  run_bootstrap_step 2
  echo "DB role passwords synced."
}

case "$ACTION" in
init)
  init_app
  echo "Applying management linear migrations..."
  init_management
  echo "Ensuring uuid-ossp extension exists in app and management DBs..."
  ensure_extensions
  echo "Verifying DB bootstrap contract (extensions, baseline tables, grants)..."
  verify_contract
  echo "Next step: make local_management_superuser_create"
  ;;
management)
  init_management
  echo "Next step: make local_management_superuser_create"
  ;;
sync-passwords)
  sync_passwords
  ;;
esac
