# --- Test requirements (local & CI).
#     Reuses the single shared Podverse backing containers (podverse_local_db :5432,
#     podverse_local_keyvaldb :6379 with --databases 32, podverse_local_mq :5684) and
#     isolates parallel git worktrees via slot-scoped DB names and Valkey DB indices.
#     In CI (no infra/config/local/*.env), starts clean ephemeral containers on the same ports.
#
#     Inside org-sandbox (ORG_SANDBOX_CONTAINER=1), the host owns those shared backing
#     services. The helper waits for them over the backing Docker network, initializes the
#     slot test DBs directly with psql, and never calls docker ps/run/exec or needs a Docker
#     socket. Host behavior stays unchanged. ---

.PHONY: test_deps test_deps_mq test_postgres_up test_valkey_up test_mq_up test_mq_provision test_db_init test_db_init_management test_db_list help_test test_clean

TEST_DB_PORT ?= 5432
TEST_VALKEY_PORT ?= 6379
TEST_MQ_PORT ?= 5684
TEST_PG_USER ?= postgres
TEST_PG_PASSWORD ?= postgres
TEST_DB_NAME ?= podverse_app_test
TEST_MANAGEMENT_DB_NAME ?= podverse_management_test
TEST_VALKEY_PASSWORD ?= test
TEST_MQ_USER ?= test
TEST_MQ_PASSWORD ?= test

TEST_PG_CONTAINER ?= podverse_local_db
TEST_VALKEY_CONTAINER ?= podverse_local_keyvaldb
TEST_MQ_CONTAINER ?= podverse_local_mq

TEST_APP_READ_USER ?= podverse_app_read
TEST_APP_READ_PASSWORD ?= test
TEST_APP_READ_WRITE_USER ?= podverse_app_read_write
TEST_APP_READ_WRITE_PASSWORD ?= test
TEST_APP_MIGRATOR_USER ?= podverse_app_migrator
TEST_APP_MIGRATOR_PASSWORD ?= test
TEST_MGMT_READ_USER ?= podverse_management_read
TEST_MGMT_READ_PASSWORD ?= test
TEST_MGMT_READ_WRITE_USER ?= podverse_management_read_write
TEST_MGMT_READ_WRITE_PASSWORD ?= test
TEST_MGMT_MIGRATOR_USER ?= podverse_management_migrator
TEST_MGMT_MIGRATOR_PASSWORD ?= test

# Ensure shared Postgres and Valkey are running and this worktree slot's test databases exist.
test_deps: test_postgres_up test_valkey_up test_db_init test_db_init_management
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	echo "Test dependencies ready (slot $${WORKTREE_SLOT}): $${TEST_DB_NAME}, $${TEST_MANAGEMENT_DB_NAME}, Valkey :$${TEST_KEYVALDB_PORT} db $${TEST_KEYVALDB_DB}."

# Optional broker dependency for MQ-backed integration tests.
test_deps_mq: test_mq_up
	@echo "Test MQ dependency ready on port $(TEST_MQ_PORT)."

# List test databases inside the running Postgres container.
test_db_list: test_postgres_up
	@bash scripts/testing/test-service.sh db-list

# Start shared Postgres on port $(TEST_DB_PORT) (idempotent; merges dev & test containers).
# Inside org-sandbox this waits for the host-owned shared Postgres over the backing network.
test_postgres_up:
	@bash scripts/testing/test-service.sh postgres-up

# Start shared Valkey on port $(TEST_VALKEY_PORT) with 32 logical DBs (idempotent).
# Inside org-sandbox this waits for the host-owned shared Valkey over the backing network.
test_valkey_up:
	@bash scripts/testing/test-service.sh valkey-up

# Start shared ActiveMQ Artemis on port $(TEST_MQ_PORT) for broker-backed tests (idempotent).
test_mq_up:
	@bash scripts/testing/test-service.sh mq-up
	@$(MAKE) test_mq_provision
	@echo "Shared MQ ready on port $(TEST_MQ_PORT)."

test_mq_provision:
	@bash scripts/testing/test-service.sh mq-provision

# Create this worktree slot's app test database, apply linear migrations, ensure users and grants.
# Only drops/recreates THIS slot's test database; never touches dev DBs or other slots.
test_db_init: test_postgres_up
	@bash scripts/testing/test-service.sh db-init

# Create this worktree slot's management test database and apply management linear migrations.
test_db_init_management: test_db_init
	@bash scripts/testing/test-service.sh db-init-management

# Remove legacy dedicated test containers (if any) and drop this slot's test databases.
# Leaves shared podverse_local_db / podverse_local_keyvaldb intact for parallel worktrees.
test_clean:
	@bash scripts/testing/test-service.sh clean

# Print instructions for meeting test requirements.
help_test:
	@echo "Test requirements: shared Podverse Postgres (5432) and Valkey (6379, 32 DBs)."
	@echo "Optional broker-backed test dependency: shared ActiveMQ Artemis (host 5684; in-container 5672)."
	@echo "E2E signup mail uses Mailpit (SMTP 1025, HTTP 8025) via make e2e_deps, not test_deps."
	@echo "Parallel worktrees automatically get isolated slot DBs (*_test_sN) and Valkey DB indices (2*N+1)."
	@echo "Inside org-sandbox, shared backing services are host-owned and reached by Docker DNS name;"
	@echo "no Docker socket is needed or used by make test_deps or the API/E2E make targets."
	@echo ""
	@echo "From repo root, run:"
	@echo "  make test_deps"
	@echo "Then run:  npm run test:e2e:api  (or make e2e_test_web)."
