#!/usr/bin/env bash
# Drops slot-scoped Postgres databases and flushes slot-scoped Valkey DBs for a linked worktree.
# Invoked automatically by org-shared/llm/scripts/remove-worktree.sh. Never touches slot 0.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd -P)"
TARGET_DIR="${1:-$REPO_ROOT}"

eval "$("$SCRIPT_DIR/resolve-slot-env.sh" "$TARGET_DIR")"

if [[ "${WORKTREE_SLOT:-0}" == "0" ]]; then
  exit 0
fi

PG_CONTAINER="podverse_local_db"
VALKEY_CONTAINER="podverse_local_keyvaldb"

PG_USER="postgres"
if [[ -f "$REPO_ROOT/infra/config/local/db.env" ]]; then
  for key in DB_APP_OWNER_USER POSTGRES_USER; do
    candidate="$(grep -E "^${key}=" "$REPO_ROOT/infra/config/local/db.env" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
    if [[ -n "$candidate" ]]; then
      PG_USER="$candidate"
      break
    fi
  done
fi

if command -v docker >/dev/null 2>&1 && docker ps -q -f "name=^/${PG_CONTAINER}$" | grep -q .; then
  for db in "$DB_APP_NAME" "$DB_MANAGEMENT_NAME" "$TEST_DB_NAME" "$TEST_MANAGEMENT_DB_NAME"; do
    [[ -n "$db" ]] || continue
    docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d postgres -c \
      "DROP DATABASE IF EXISTS \"${db}\" WITH (FORCE);" >/dev/null 2>&1 || true
  done
  echo "Dropped Podverse slot ${WORKTREE_SLOT} databases in ${PG_CONTAINER}."
fi

if command -v docker >/dev/null 2>&1 && docker ps -q -f "name=^/${VALKEY_CONTAINER}$" | grep -q .; then
  VK_PASS=""
  if [[ -f "$REPO_ROOT/infra/config/local/keyvaldb.env" ]]; then
    VK_PASS="$(grep -E '^KEYVALDB_PASSWORD=' "$REPO_ROOT/infra/config/local/keyvaldb.env" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
  fi
  for vdb in "$KEYVALDB_DB" "$TEST_KEYVALDB_DB"; do
    [[ -n "$vdb" ]] || continue
    if [[ -n "$VK_PASS" ]]; then
      docker exec "$VALKEY_CONTAINER" valkey-cli -a "$VK_PASS" --no-auth-warning -n "$vdb" FLUSHDB >/dev/null 2>&1 || true
    else
      docker exec "$VALKEY_CONTAINER" valkey-cli -n "$vdb" FLUSHDB >/dev/null 2>&1 || true
    fi
  done
  echo "Flushed Podverse slot ${WORKTREE_SLOT} Valkey DBs (${KEYVALDB_DB}, ${TEST_KEYVALDB_DB}) in ${VALKEY_CONTAINER}."
fi
