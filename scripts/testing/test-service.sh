#!/usr/bin/env bash
# Container- and host-safe test-service handling for API integration and Playwright E2E.
#
# Usage:
#   bash scripts/testing/test-service.sh <postgres-up|valkey-up|mq-up|mq-provision|
#     db-init|db-init-management|db-list|clean|mailpit-up>
#
# Inside org-sandbox (ORG_SANDBOX_CONTAINER=1), the shared backing services are owned by the
# host: this script waits for them over the backing Docker network, initializes slot-scoped
# test databases directly with psql, and never calls docker. On the host it preserves the
# existing Docker/Compose behavior.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

ACTION="${1:-}"
case "$ACTION" in
  postgres-up | valkey-up | mq-up | mq-provision | db-init | db-init-management | db-list | clean | mailpit-up)
    ;;
  -h | --help)
    sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
  *)
    echo "Usage: $0 <postgres-up|valkey-up|mq-up|mq-provision|db-init|db-init-management|db-list|clean|mailpit-up>" >&2
    exit 2
    ;;
esac

SANDBOX_MODE=0
if [[ "${ORG_SANDBOX_CONTAINER:-0}" == "1" ]]; then
  SANDBOX_MODE=1
fi

# Resolve slot-scoped ports, DB names, and local infra secrets the same way the make targets do.
eval "$(bash "$REPO_ROOT/scripts/local-env/resolve-slot-env.sh")"

TEST_DB_HOST="${TEST_DB_HOST:-localhost}"
TEST_DB_PORT="${TEST_DB_PORT:-5432}"
TEST_KEYVALDB_HOST="${TEST_KEYVALDB_HOST:-127.0.0.1}"
TEST_KEYVALDB_PORT="${TEST_KEYVALDB_PORT:-6379}"
TEST_VALKEY_PORT="${TEST_VALKEY_PORT:-${TEST_KEYVALDB_PORT}}"
TEST_KEYVALDB_PASSWORD="${TEST_KEYVALDB_PASSWORD:-test}"
TEST_MQ_HOST="${TEST_MQ_HOST:-localhost}"
TEST_MQ_PORT="${TEST_MQ_PORT:-5684}"
TEST_MQ_USERNAME="${TEST_MQ_USERNAME:-${TEST_MQ_USER:-test}}"
TEST_MQ_PASSWORD="${TEST_MQ_PASSWORD:-test}"
# Admin/superuser role for the shared local Postgres. resolve-slot-env maps the actual
# DB_APP_OWNER_* credentials from infra/config/local/db.env; postgres/postgres is only the
# CI fallback where host_postgres_up starts an ephemeral container with those values.
TEST_PG_USER="${TEST_PG_USER:-postgres}"
TEST_PG_PASSWORD="${TEST_PG_PASSWORD:-postgres}"
TEST_DB_NAME="${TEST_DB_NAME:-podverse_app_test}"
TEST_MANAGEMENT_DB_NAME="${TEST_MANAGEMENT_DB_NAME:-podverse_management_test}"
TEST_PG_CONTAINER="${TEST_PG_CONTAINER:-podverse_local_db}"
TEST_VALKEY_CONTAINER="${TEST_VALKEY_CONTAINER:-podverse_local_keyvaldb}"
TEST_MQ_CONTAINER="${TEST_MQ_CONTAINER:-podverse_local_mq}"

TEST_APP_READ_USER="${TEST_APP_READ_USER:-podverse_app_read}"
TEST_APP_READ_PASSWORD="${TEST_DB_APP_READ_PASSWORD:-${TEST_APP_READ_PASSWORD:-test}}"
TEST_APP_READ_WRITE_USER="${TEST_APP_READ_WRITE_USER:-podverse_app_read_write}"
TEST_APP_READ_WRITE_PASSWORD="${TEST_DB_APP_READ_WRITE_PASSWORD:-${TEST_APP_READ_WRITE_PASSWORD:-test}}"
TEST_APP_MIGRATOR_USER="${TEST_APP_MIGRATOR_USER:-podverse_app_migrator}"
TEST_APP_MIGRATOR_PASSWORD="${TEST_DB_APP_MIGRATOR_PASSWORD:-${TEST_APP_MIGRATOR_PASSWORD:-test}}"
TEST_MGMT_READ_USER="${TEST_MGMT_READ_USER:-podverse_management_read}"
TEST_MGMT_READ_PASSWORD="${TEST_DB_MANAGEMENT_READ_PASSWORD:-${TEST_MGMT_READ_PASSWORD:-test}}"
TEST_MGMT_READ_WRITE_USER="${TEST_MGMT_READ_WRITE_USER:-podverse_management_read_write}"
TEST_MGMT_READ_WRITE_PASSWORD="${TEST_DB_MANAGEMENT_READ_WRITE_PASSWORD:-${TEST_MGMT_READ_WRITE_PASSWORD:-test}}"
TEST_MGMT_MIGRATOR_USER="${TEST_MGMT_MIGRATOR_USER:-podverse_management_migrator}"
TEST_MGMT_MIGRATOR_PASSWORD="${TEST_DB_MANAGEMENT_MIGRATOR_PASSWORD:-${TEST_MGMT_MIGRATOR_PASSWORD:-test}}"

E2E_MAILPIT_CONTAINER="${E2E_MAILPIT_CONTAINER:-podverse_e2e_mailpit}"
E2E_MAILPIT_SMTP_PORT="${E2E_MAILPIT_SMTP_PORT:-1025}"
E2E_MAILPIT_HTTP_PORT="${E2E_MAILPIT_HTTP_PORT:-8025}"
E2E_MAILPIT_IMAGE="${E2E_MAILPIT_IMAGE:-axllent/mailpit:v1.31.6}"
E2E_MAILPIT_NETWORK="${E2E_MAILPIT_NETWORK:-podverse_local_network}"
MAILPIT_HTTP_HOST="${MAILPIT_HTTP_HOST:-${TEST_MAILER_HOST:-127.0.0.1}}"

wait_for_tcp() {
  local host="$1"
  local port="$2"
  local label="$3"
  local attempts="$4"
  local i
  for i in $(seq 1 "$attempts"); do
    if node "$REPO_ROOT/scripts/testing/check-port.mjs" "$host" "$port" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "$label at ${host}:${port} is not reachable from this org-sandbox container." >&2
  echo "Start the shared host backing stack (make local_infra_up or make e2e_deps on the host) and confirm this container joined podverse_local_network." >&2
  return 1
}

wait_for_postgres_container() {
  echo "Waiting for shared Postgres at ${TEST_DB_HOST}:${TEST_DB_PORT}..."
  local i
  for i in $(seq 1 20); do
    if PGPASSWORD="$TEST_PG_PASSWORD" pg_isready -h "$TEST_DB_HOST" -p "$TEST_DB_PORT" -U "$TEST_PG_USER" >/dev/null 2>&1; then
      echo "Shared Postgres ready at ${TEST_DB_HOST}:${TEST_DB_PORT}."
      return 0
    fi
    sleep 1
  done
  echo "Shared Postgres at ${TEST_DB_HOST}:${TEST_DB_PORT} is not reachable from this org-sandbox container." >&2
  echo "Start the shared host backing stack (make local_infra_up or make e2e_deps on the host) and confirm this container joined podverse_local_network." >&2
  return 1
}

require_host_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "docker is required outside org-sandbox; run this inside the org-sandbox container instead." >&2
    exit 1
  fi
}

ensure_host_network() {
  local network="$1"
  if ! docker network inspect "$network" >/dev/null 2>&1; then
    echo "Creating Docker network ${network}..."
    docker network create "$network" >/dev/null
  fi
}

ensure_container_network() {
  local container="$1"
  local network="$2"
  local attached_networks
  attached_networks="$(docker inspect -f '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}}{{"\n"}}{{end}}' "$container")"
  if printf '%s\n' "$attached_networks" | grep -Fxq "$network"; then
    return 0
  fi
  echo "Connecting ${container} to Docker network ${network}..."
  docker network connect "$network" "$container"
}

host_postgres_up() {
  require_host_docker
  if docker ps -q -f "name=^/${TEST_PG_CONTAINER}$" | grep -q .; then
    echo "Shared Postgres already running (${TEST_PG_CONTAINER})."
  elif docker ps -aq -f "name=^/${TEST_PG_CONTAINER}$" | grep -q .; then
    echo "Starting existing shared Postgres container (${TEST_PG_CONTAINER})..."
    docker start "$TEST_PG_CONTAINER"
  elif [ -f infra/config/local/db.env ]; then
    echo "Starting shared local Postgres via compose (${TEST_PG_CONTAINER})..."
    make local_db_up
  else
    echo "Starting Postgres on port ${TEST_DB_PORT} (CI / no local db.env)..."
    docker run -d --name "$TEST_PG_CONTAINER" \
      -p "127.0.0.1:${TEST_DB_PORT}:5432" \
      -e POSTGRES_USER="$TEST_PG_USER" \
      -e POSTGRES_PASSWORD="$TEST_PG_PASSWORD" \
      postgres:19.0 \
      || (echo "Failed to start Postgres on port ${TEST_DB_PORT}. Check docker ps."; exit 1)
  fi
  echo "Waiting for Postgres to be ready..."
  local i
  for i in $(seq 1 20); do
    if docker exec "$TEST_PG_CONTAINER" pg_isready -U "$TEST_PG_USER" >/dev/null 2>&1; then
      break
    fi
    sleep 1
    if [ "$i" -eq 20 ]; then
      echo "Postgres did not become ready (run: docker logs ${TEST_PG_CONTAINER})."
      exit 1
    fi
  done
  echo "Shared Postgres ready on port ${TEST_DB_PORT}."
}

host_valkey_up() {
  require_host_docker
  if docker ps -q -f "name=^/${TEST_VALKEY_CONTAINER}$" | grep -q .; then
    echo "Shared Valkey already running (${TEST_VALKEY_CONTAINER})."
  elif docker ps -aq -f "name=^/${TEST_VALKEY_CONTAINER}$" | grep -q .; then
    echo "Starting existing shared Valkey container (${TEST_VALKEY_CONTAINER})..."
    docker start "$TEST_VALKEY_CONTAINER"
  elif [ -f infra/config/local/keyvaldb.env ]; then
    echo "Starting shared local Valkey via compose (${TEST_VALKEY_CONTAINER})..."
    make local_keyvaldb_up
  else
    echo "Starting Valkey on port ${TEST_VALKEY_PORT} (CI / no local keyvaldb.env)..."
    docker run -d --name "$TEST_VALKEY_CONTAINER" \
      -p "127.0.0.1:${TEST_VALKEY_PORT}:6379" \
      valkey/valkey:9.2.2 \
      valkey-server --requirepass "$TEST_KEYVALDB_PASSWORD" --databases 32 \
      || (echo "Failed to start Valkey on port ${TEST_VALKEY_PORT}. Check docker ps."; exit 1)
  fi
  echo "Waiting for Valkey to be ready..."
  local i
  for i in $(seq 1 10); do
    if docker exec "$TEST_VALKEY_CONTAINER" valkey-cli -a "$TEST_KEYVALDB_PASSWORD" --no-auth-warning ping 2>/dev/null | grep -q PONG \
      || docker exec "$TEST_VALKEY_CONTAINER" valkey-cli ping 2>/dev/null | grep -q PONG; then
      break
    fi
    sleep 1
  done
  echo "Shared Valkey ready on port ${TEST_VALKEY_PORT}."
}

host_mq_up() {
  require_host_docker
  if docker ps -q -f "name=^/${TEST_MQ_CONTAINER}$" | grep -q .; then
    echo "Shared MQ already running (${TEST_MQ_CONTAINER})."
  elif docker ps -aq -f "name=^/${TEST_MQ_CONTAINER}$" | grep -q .; then
    echo "Starting existing shared MQ container (${TEST_MQ_CONTAINER})..."
    docker start "$TEST_MQ_CONTAINER"
  elif [ -f infra/config/local/mq.env ]; then
    echo "Starting shared local MQ via compose (${TEST_MQ_CONTAINER})..."
    make local_mq_up
  else
    echo "Starting MQ on port ${TEST_MQ_PORT} (CI / no local mq.env)..."
    docker run -d --name "$TEST_MQ_CONTAINER" \
      -p "127.0.0.1:${TEST_MQ_PORT}:5672" \
      -e ARTEMIS_USER="$TEST_MQ_USERNAME" \
      -e ARTEMIS_PASSWORD="$TEST_MQ_PASSWORD" \
      -e ANONYMOUS_LOGIN=false \
      apache/activemq-artemis:2.44.0 \
      || (echo "Failed to start MQ on port ${TEST_MQ_PORT}."; exit 1)
  fi
  echo "Waiting for MQ to be ready..."
  local i
  for i in $(seq 1 20); do
    if docker exec "$TEST_MQ_CONTAINER" test -d /var/lib/artemis-instance/bin >/dev/null 2>&1; then
      break
    fi
    sleep 1
    if [ "$i" -eq 20 ]; then
      echo "MQ did not become ready (run: docker logs ${TEST_MQ_CONTAINER})."
      exit 1
    fi
  done
  echo "Shared MQ ready on port ${TEST_MQ_PORT}."
}

host_mq_provision() {
  require_host_docker
  echo "Ensuring test MQ queues exist..."
  local q
  for q in opml-import rss-on-demand add-by-rss-on-demand; do
    docker exec "$TEST_MQ_CONTAINER" bash -c "/var/lib/artemis-instance/bin/artemis queue create \
      --user '$TEST_MQ_USERNAME' --password '$TEST_MQ_PASSWORD' --url tcp://localhost:61616 \
      --name '$q' --address '$q' --anycast --durable --auto-create-address --silent >/dev/null 2>&1 || true"
    docker exec "$TEST_MQ_CONTAINER" bash -c "/var/lib/artemis-instance/bin/artemis queue create \
      --user '$TEST_MQ_USERNAME' --password '$TEST_MQ_PASSWORD' --url tcp://localhost:61616 \
      --name 'DLQ.$q' --address 'DLQ.$q' --anycast --durable --auto-create-address --silent >/dev/null 2>&1 || true"
  done
}

host_mailpit_up() {
  require_host_docker
  local network="$E2E_MAILPIT_NETWORK"
  local existing_container=0

  ensure_host_network "$network"
  if docker ps -q -f "name=^/${E2E_MAILPIT_CONTAINER}$" | grep -q .; then
    echo "E2E Mailpit already running (${E2E_MAILPIT_CONTAINER})."
    existing_container=1
  elif docker ps -aq -f "name=^/${E2E_MAILPIT_CONTAINER}$" | grep -q .; then
    echo "Starting existing E2E Mailpit container..."
    docker start "$E2E_MAILPIT_CONTAINER"
    existing_container=1
  else
    echo "Starting E2E Mailpit (SMTP ${E2E_MAILPIT_SMTP_PORT}, HTTP ${E2E_MAILPIT_HTTP_PORT})..."
    docker run -d --name "$E2E_MAILPIT_CONTAINER" \
      --network "$network" \
      -p "127.0.0.1:${E2E_MAILPIT_SMTP_PORT}:1025" \
      -p "127.0.0.1:${E2E_MAILPIT_HTTP_PORT}:8025" \
      -e MP_SMTP_AUTH_ACCEPT_ANY=1 \
      -e MP_SMTP_AUTH_ALLOW_INSECURE=1 \
      "$E2E_MAILPIT_IMAGE"
  fi

  if [[ "$existing_container" == 1 ]]; then
    ensure_container_network "$E2E_MAILPIT_CONTAINER" "$network"
  fi

  for i in $(seq 1 20); do
    if curl -sf "http://127.0.0.1:${E2E_MAILPIT_HTTP_PORT}/api/v1/info" >/dev/null; then
      break
    fi
    sleep 1
    if [ "$i" -eq 20 ]; then
      echo "Mailpit did not become ready (run: docker logs ${E2E_MAILPIT_CONTAINER})." >&2
      exit 1
    fi
  done
  echo "E2E Mailpit ready."
}

psql_remote() {
  local user="$1"
  local password="$2"
  local database="$3"
  local sql="$4"
  PGPASSWORD="$password" psql \
    -h "$TEST_DB_HOST" \
    -p "$TEST_DB_PORT" \
    -U "$user" \
    -d "$database" \
    -v ON_ERROR_STOP=1 \
    -t -A \
    -c "$sql"
}

container_db_init() {
  local app_db="$TEST_DB_NAME"
  echo "Creating test database ${app_db} (slot ${WORKTREE_SLOT:-0})..."
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${app_db}' AND pid <> pg_backend_pid();" 2>/dev/null || true
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres "DROP DATABASE IF EXISTS \"${app_db}\" WITH (FORCE);"
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres "CREATE DATABASE \"${app_db}\";"
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres "DO \$\$ BEGIN \
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_APP_MIGRATOR_USER}') THEN CREATE USER ${TEST_APP_MIGRATOR_USER} WITH PASSWORD '${TEST_APP_MIGRATOR_PASSWORD}'; END IF; \
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_APP_READ_USER}') THEN CREATE USER ${TEST_APP_READ_USER} WITH PASSWORD '${TEST_APP_READ_PASSWORD}'; END IF; \
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_APP_READ_WRITE_USER}') THEN CREATE USER ${TEST_APP_READ_WRITE_USER} WITH PASSWORD '${TEST_APP_READ_WRITE_PASSWORD}'; END IF; \
    END \$\$;"
  LINEAR_MIGRATIONS_QUIET=1 \
    DB_HOST="$TEST_DB_HOST" \
    DB_PORT="$TEST_DB_PORT" \
    DB_APP_MIGRATOR_USER="$TEST_PG_USER" \
    DB_APP_MIGRATOR_PASSWORD="$TEST_PG_PASSWORD" \
    DB_APP_NAME="$app_db" \
    bash scripts/database/run-linear-migrations.sh --database app
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" "$app_db" "
    GRANT CONNECT ON DATABASE \"${app_db}\" TO ${TEST_APP_READ_USER}, ${TEST_APP_READ_WRITE_USER};
    GRANT USAGE ON SCHEMA public TO ${TEST_APP_READ_USER}, ${TEST_APP_READ_WRITE_USER};
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${TEST_APP_READ_USER};
    GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${TEST_APP_READ_USER};
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO ${TEST_APP_READ_WRITE_USER};
    GRANT SELECT, USAGE, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${TEST_APP_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${TEST_APP_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${TEST_APP_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO ${TEST_APP_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, USAGE, UPDATE ON SEQUENCES TO ${TEST_APP_READ_WRITE_USER};
    GRANT TRUNCATE ON TABLE listener_identity.stats_listener TO ${TEST_APP_READ_WRITE_USER};"
  echo "Test database ${app_db} ready."
}

container_db_init_management() {
  local mgmt_db="$TEST_MANAGEMENT_DB_NAME"
  echo "Creating management test database ${mgmt_db} (slot ${WORKTREE_SLOT:-0})..."
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${mgmt_db}' AND pid <> pg_backend_pid();" 2>/dev/null || true
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres "DROP DATABASE IF EXISTS \"${mgmt_db}\" WITH (FORCE);"
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres "CREATE DATABASE \"${mgmt_db}\";"
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres "DO \$\$ BEGIN \
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_MGMT_MIGRATOR_USER}') THEN CREATE USER ${TEST_MGMT_MIGRATOR_USER} WITH PASSWORD '${TEST_MGMT_MIGRATOR_PASSWORD}'; END IF; \
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_MGMT_READ_USER}') THEN CREATE USER ${TEST_MGMT_READ_USER} WITH PASSWORD '${TEST_MGMT_READ_PASSWORD}'; END IF; \
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_MGMT_READ_WRITE_USER}') THEN CREATE USER ${TEST_MGMT_READ_WRITE_USER} WITH PASSWORD '${TEST_MGMT_READ_WRITE_PASSWORD}'; END IF; \
    END \$\$;"
  LINEAR_MIGRATIONS_QUIET=1 \
    DB_HOST="$TEST_DB_HOST" \
    DB_PORT="$TEST_DB_PORT" \
    DB_MANAGEMENT_MIGRATOR_USER="$TEST_PG_USER" \
    DB_MANAGEMENT_MIGRATOR_PASSWORD="$TEST_PG_PASSWORD" \
    DB_MANAGEMENT_NAME="$mgmt_db" \
    bash scripts/database/run-linear-migrations.sh --database management
  psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" "$mgmt_db" "
    GRANT CONNECT ON DATABASE \"${mgmt_db}\" TO ${TEST_MGMT_READ_USER}, ${TEST_MGMT_READ_WRITE_USER};
    GRANT USAGE ON SCHEMA public TO ${TEST_MGMT_READ_USER}, ${TEST_MGMT_READ_WRITE_USER};
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${TEST_MGMT_READ_USER};
    GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${TEST_MGMT_READ_USER};
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO ${TEST_MGMT_READ_WRITE_USER};
    GRANT SELECT, USAGE, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${TEST_MGMT_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${TEST_MGMT_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${TEST_MGMT_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO ${TEST_MGMT_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, USAGE, UPDATE ON SEQUENCES TO ${TEST_MGMT_READ_WRITE_USER};"
  echo "Management test database ${mgmt_db} ready."
}

host_db_init() {
  require_host_docker
  local app_db="$TEST_DB_NAME"
  echo "Creating test database ${app_db} (slot ${WORKTREE_SLOT:-0})..."
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${app_db}' AND pid <> pg_backend_pid();" 2>/dev/null || true
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"${app_db}\" WITH (FORCE);"
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c "CREATE DATABASE \"${app_db}\";"
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c \
    "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_APP_MIGRATOR_USER}') THEN CREATE USER ${TEST_APP_MIGRATOR_USER} WITH PASSWORD '${TEST_APP_MIGRATOR_PASSWORD}'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_APP_READ_USER}') THEN CREATE USER ${TEST_APP_READ_USER} WITH PASSWORD '${TEST_APP_READ_PASSWORD}'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_APP_READ_WRITE_USER}') THEN CREATE USER ${TEST_APP_READ_WRITE_USER} WITH PASSWORD '${TEST_APP_READ_WRITE_PASSWORD}'; END IF; END \$\$;"
  LINEAR_MIGRATIONS_QUIET=1 DB_HOST="127.0.0.1" DB_PORT="$TEST_DB_PORT" \
    DB_APP_MIGRATOR_USER="$TEST_PG_USER" DB_APP_MIGRATOR_PASSWORD="$TEST_PG_PASSWORD" DB_APP_NAME="$app_db" \
    bash scripts/database/run-linear-migrations.sh --database app
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d "$app_db" -c "
    GRANT CONNECT ON DATABASE \"${app_db}\" TO ${TEST_APP_READ_USER}, ${TEST_APP_READ_WRITE_USER};
    GRANT USAGE ON SCHEMA public TO ${TEST_APP_READ_USER}, ${TEST_APP_READ_WRITE_USER};
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${TEST_APP_READ_USER};
    GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${TEST_APP_READ_USER};
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO ${TEST_APP_READ_WRITE_USER};
    GRANT SELECT, USAGE, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${TEST_APP_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${TEST_APP_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${TEST_APP_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO ${TEST_APP_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, USAGE, UPDATE ON SEQUENCES TO ${TEST_APP_READ_WRITE_USER};
    GRANT TRUNCATE ON TABLE listener_identity.stats_listener TO ${TEST_APP_READ_WRITE_USER};"
  echo "Test database ${app_db} ready."
}

host_db_init_management() {
  require_host_docker
  local mgmt_db="$TEST_MANAGEMENT_DB_NAME"
  echo "Creating management test database ${mgmt_db} (slot ${WORKTREE_SLOT:-0})..."
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${mgmt_db}' AND pid <> pg_backend_pid();" 2>/dev/null || true
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"${mgmt_db}\" WITH (FORCE);"
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c "CREATE DATABASE \"${mgmt_db}\";"
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c \
    "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_MGMT_MIGRATOR_USER}') THEN CREATE USER ${TEST_MGMT_MIGRATOR_USER} WITH PASSWORD '${TEST_MGMT_MIGRATOR_PASSWORD}'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_MGMT_READ_USER}') THEN CREATE USER ${TEST_MGMT_READ_USER} WITH PASSWORD '${TEST_MGMT_READ_PASSWORD}'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${TEST_MGMT_READ_WRITE_USER}') THEN CREATE USER ${TEST_MGMT_READ_WRITE_USER} WITH PASSWORD '${TEST_MGMT_READ_WRITE_PASSWORD}'; END IF; END \$\$;"
  LINEAR_MIGRATIONS_QUIET=1 DB_HOST="127.0.0.1" DB_PORT="$TEST_DB_PORT" \
    DB_MANAGEMENT_MIGRATOR_USER="$TEST_PG_USER" DB_MANAGEMENT_MIGRATOR_PASSWORD="$TEST_PG_PASSWORD" DB_MANAGEMENT_NAME="$mgmt_db" \
    bash scripts/database/run-linear-migrations.sh --database management
  docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d "$mgmt_db" -c "
    GRANT CONNECT ON DATABASE \"${mgmt_db}\" TO ${TEST_MGMT_READ_USER}, ${TEST_MGMT_READ_WRITE_USER};
    GRANT USAGE ON SCHEMA public TO ${TEST_MGMT_READ_USER}, ${TEST_MGMT_READ_WRITE_USER};
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${TEST_MGMT_READ_USER};
    GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${TEST_MGMT_READ_USER};
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO ${TEST_MGMT_READ_WRITE_USER};
    GRANT SELECT, USAGE, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${TEST_MGMT_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${TEST_MGMT_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${TEST_MGMT_READ_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO ${TEST_MGMT_READ_WRITE_USER};
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, USAGE, UPDATE ON SEQUENCES TO ${TEST_MGMT_READ_WRITE_USER};"
  echo "Management test database ${mgmt_db} ready."
}

case "$ACTION" in
postgres-up)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    wait_for_postgres_container
  else
    host_postgres_up
  fi
  ;;
valkey-up)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    echo "Waiting for shared Valkey at ${TEST_KEYVALDB_HOST}:${TEST_KEYVALDB_PORT}..."
    wait_for_tcp "$TEST_KEYVALDB_HOST" "$TEST_KEYVALDB_PORT" "Shared Valkey" 10
    echo "Shared Valkey ready at ${TEST_KEYVALDB_HOST}:${TEST_KEYVALDB_PORT}."
  else
    host_valkey_up
  fi
  ;;
mq-up)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    echo "Waiting for shared MQ at ${TEST_MQ_HOST}:${TEST_MQ_PORT}..."
    wait_for_tcp "$TEST_MQ_HOST" "$TEST_MQ_PORT" "Shared MQ" 20
    echo "Shared MQ ready at ${TEST_MQ_HOST}:${TEST_MQ_PORT}."
  else
    host_mq_up
  fi
  ;;
mq-provision)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    echo "MQ queue provisioning runs on the host (no Docker socket inside org-sandbox); using shared queues as-is."
  else
    host_mq_provision
  fi
  ;;
db-init)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    container_db_init
  else
    host_db_init
  fi
  ;;
db-init-management)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    container_db_init_management
  else
    host_db_init_management
  fi
  ;;
db-list)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    echo "Test databases in shared Postgres (slot ${WORKTREE_SLOT:-0}):"
    psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres \
      "SELECT datname FROM pg_database WHERE datname LIKE 'podverse_%_test%' ORDER BY datname;"
  else
    require_host_docker
    echo "Test databases in ${TEST_PG_CONTAINER} (slot ${WORKTREE_SLOT:-0}):"
    docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c \
      "SELECT datname FROM pg_database WHERE datname LIKE 'podverse_%_test%' ORDER BY datname;"
  fi
  ;;
clean)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    if node "$REPO_ROOT/scripts/testing/check-port.mjs" "$TEST_DB_HOST" "$TEST_DB_PORT" >/dev/null 2>&1; then
      psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres \
        "DROP DATABASE IF EXISTS \"${TEST_DB_NAME}\" WITH (FORCE);" 2>/dev/null || true
      psql_remote "$TEST_PG_USER" "$TEST_PG_PASSWORD" postgres \
        "DROP DATABASE IF EXISTS \"${TEST_MANAGEMENT_DB_NAME}\" WITH (FORCE);" 2>/dev/null || true
    fi
    echo "Cleaned test databases for slot ${WORKTREE_SLOT:-0} (shared host stack left intact)."
  else
    require_host_docker
    docker rm -f podverse_test_postgres podverse_test_valkey podverse_test_mq podverse_e2e_mailpit 2>/dev/null || true
    if docker ps -q -f "name=^/${TEST_PG_CONTAINER}$" | grep -q .; then
      docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"${TEST_DB_NAME}\" WITH (FORCE);" 2>/dev/null || true
      docker exec "$TEST_PG_CONTAINER" psql -U "$TEST_PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"${TEST_MANAGEMENT_DB_NAME}\" WITH (FORCE);" 2>/dev/null || true
    fi
    echo "Cleaned test databases for slot ${WORKTREE_SLOT:-0} and removed legacy test containers."
  fi
  ;;
mailpit-up)
  if [[ "$SANDBOX_MODE" == 1 ]]; then
    mailpit_host="$MAILPIT_HTTP_HOST"
    mailpit_port="$MAILPIT_HTTP_PORT"
    if ! wait_for_tcp "$mailpit_host" "$mailpit_port" "Shared Mailpit HTTP" 20; then
      echo "Shared Mailpit is owned by the host; start it with make e2e_deps or make local_infra_up on the host." >&2
      exit 1
    fi
    for i in $(seq 1 20); do
      if curl -sf "http://${mailpit_host}:${mailpit_port}/api/v1/info" >/dev/null; then
        echo "E2E Mailpit ready at ${mailpit_host}:${mailpit_port} (shared host service)."
        exit 0
      fi
      sleep 1
    done
    echo "Shared Mailpit at ${mailpit_host}:${mailpit_port} did not answer /api/v1/info." >&2
    exit 1
  else
    host_mailpit_up
  fi
  ;;
esac
