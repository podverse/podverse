# --- Test requirements (local & CI).
#     Reuses the single shared Podverse backing containers (podverse_local_db :5432,
#     podverse_local_keyvaldb :6379 with --databases 32, podverse_local_mq :5684) and
#     isolates parallel git worktrees via slot-scoped DB names and Valkey DB indices.
#     In CI (no infra/config/local/*.env), starts clean ephemeral containers on the same ports. ---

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
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	PG_USER="$${TEST_PG_USER:-$(TEST_PG_USER)}"; \
	echo "Test databases in $(TEST_PG_CONTAINER) (slot $${WORKTREE_SLOT}):"; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c \
		"SELECT datname FROM pg_database WHERE datname LIKE 'podverse_%_test%' ORDER BY datname;"

# Start shared Postgres on port $(TEST_DB_PORT) (idempotent; merges dev & test containers).
test_postgres_up:
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	PG_USER="$${TEST_PG_USER:-$(TEST_PG_USER)}"; \
	if docker ps -q -f name=^/$(TEST_PG_CONTAINER)$$ | grep -q .; then \
		echo "Shared Postgres already running ($(TEST_PG_CONTAINER))."; \
	elif docker ps -aq -f name=^/$(TEST_PG_CONTAINER)$$ | grep -q .; then \
		echo "Starting existing shared Postgres container ($(TEST_PG_CONTAINER))..."; \
		docker start $(TEST_PG_CONTAINER); \
	elif [ -f infra/config/local/db.env ]; then \
		echo "Starting shared local Postgres via compose ($(TEST_PG_CONTAINER))..."; \
		$(MAKE) local_db_up; \
	else \
		echo "Starting Postgres on port $(TEST_DB_PORT) (CI / no local db.env)..."; \
		docker run -d --name $(TEST_PG_CONTAINER) \
			-p 127.0.0.1:$(TEST_DB_PORT):5432 \
			-e POSTGRES_USER="$$PG_USER" \
			-e POSTGRES_PASSWORD="$${TEST_PG_PASSWORD:-$(TEST_PG_PASSWORD)}" \
			postgres:19.0 \
		|| (echo "Failed to start Postgres on port $(TEST_DB_PORT). Check docker ps."; exit 1); \
	fi; \
	echo "Waiting for Postgres to be ready..."; \
	for i in $$(seq 1 20); do \
		if docker exec $(TEST_PG_CONTAINER) pg_isready -U "$$PG_USER" >/dev/null 2>&1; then break; fi; \
		sleep 1; \
		if [ $$i -eq 20 ]; then echo "Postgres did not become ready (run: docker logs $(TEST_PG_CONTAINER))."; exit 1; fi; \
	done; \
	echo "Shared Postgres ready on port $(TEST_DB_PORT)."

# Start shared Valkey on port $(TEST_VALKEY_PORT) with 32 logical DBs (idempotent).
test_valkey_up:
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	VK_PASS="$${TEST_KEYVALDB_PASSWORD:-$(TEST_VALKEY_PASSWORD)}"; \
	if docker ps -q -f name=^/$(TEST_VALKEY_CONTAINER)$$ | grep -q .; then \
		echo "Shared Valkey already running ($(TEST_VALKEY_CONTAINER))."; \
	elif docker ps -aq -f name=^/$(TEST_VALKEY_CONTAINER)$$ | grep -q .; then \
		echo "Starting existing shared Valkey container ($(TEST_VALKEY_CONTAINER))..."; \
		docker start $(TEST_VALKEY_CONTAINER); \
	elif [ -f infra/config/local/keyvaldb.env ]; then \
		echo "Starting shared local Valkey via compose ($(TEST_VALKEY_CONTAINER))..."; \
		$(MAKE) local_keyvaldb_up; \
	else \
		echo "Starting Valkey on port $(TEST_VALKEY_PORT) (CI / no local keyvaldb.env)..."; \
		docker run -d --name $(TEST_VALKEY_CONTAINER) \
			-p 127.0.0.1:$(TEST_VALKEY_PORT):6379 \
			valkey/valkey:9.2.2 \
			valkey-server --requirepass "$$VK_PASS" --databases 32 \
		|| (echo "Failed to start Valkey on port $(TEST_VALKEY_PORT). Check docker ps."; exit 1); \
	fi; \
	echo "Waiting for Valkey to be ready..."; \
	for i in $$(seq 1 10); do \
		if docker exec $(TEST_VALKEY_CONTAINER) valkey-cli -a "$$VK_PASS" --no-auth-warning ping 2>/dev/null | grep -q PONG \
			|| docker exec $(TEST_VALKEY_CONTAINER) valkey-cli ping 2>/dev/null | grep -q PONG; then break; fi; \
		sleep 1; \
	done; \
	echo "Shared Valkey ready on port $(TEST_VALKEY_PORT)."

# Start shared ActiveMQ Artemis on port $(TEST_MQ_PORT) for broker-backed tests (idempotent).
test_mq_up:
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	MQ_USER="$${TEST_MQ_USERNAME:-$(TEST_MQ_USER)}"; \
	MQ_PASS="$${TEST_MQ_PASSWORD:-$(TEST_MQ_PASSWORD)}"; \
	if docker ps -q -f name=^/$(TEST_MQ_CONTAINER)$$ | grep -q .; then \
		echo "Shared MQ already running ($(TEST_MQ_CONTAINER))."; \
	elif docker ps -aq -f name=^/$(TEST_MQ_CONTAINER)$$ | grep -q .; then \
		echo "Starting existing shared MQ container ($(TEST_MQ_CONTAINER))..."; \
		docker start $(TEST_MQ_CONTAINER); \
	elif [ -f infra/config/local/mq.env ]; then \
		echo "Starting shared local MQ via compose ($(TEST_MQ_CONTAINER))..."; \
		$(MAKE) local_mq_up; \
	else \
		echo "Starting MQ on port $(TEST_MQ_PORT) (CI / no local mq.env)..."; \
		docker run -d --name $(TEST_MQ_CONTAINER) \
			-p 127.0.0.1:$(TEST_MQ_PORT):5672 \
			-e ARTEMIS_USER="$$MQ_USER" \
			-e ARTEMIS_PASSWORD="$$MQ_PASS" \
			-e ANONYMOUS_LOGIN=false \
			apache/activemq-artemis:2.44.0 \
		|| (echo "Failed to start MQ on port $(TEST_MQ_PORT)."; exit 1); \
	fi; \
	echo "Waiting for MQ to be ready..."; \
	for i in $$(seq 1 20); do \
		if docker exec $(TEST_MQ_CONTAINER) test -d /var/lib/artemis-instance/bin >/dev/null 2>&1; then break; fi; \
		sleep 1; \
		if [ $$i -eq 20 ]; then echo "MQ did not become ready (run: docker logs $(TEST_MQ_CONTAINER))."; exit 1; fi; \
	done
	@$(MAKE) test_mq_provision
	@echo "Shared MQ ready on port $(TEST_MQ_PORT)."

test_mq_provision:
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	MQ_USER="$${TEST_MQ_USERNAME:-$(TEST_MQ_USER)}"; \
	MQ_PASS="$${TEST_MQ_PASSWORD:-$(TEST_MQ_PASSWORD)}"; \
	echo "Ensuring test MQ queues exist..."; \
	for q in opml-import rss-on-demand add-by-rss-on-demand; do \
		docker exec $(TEST_MQ_CONTAINER) bash -c "/var/lib/artemis-instance/bin/artemis queue create \
			--user '$$MQ_USER' --password '$$MQ_PASS' --url tcp://localhost:61616 \
			--name '$$q' --address '$$q' --anycast --durable --auto-create-address --silent >/dev/null 2>&1 || true"; \
		docker exec $(TEST_MQ_CONTAINER) bash -c "/var/lib/artemis-instance/bin/artemis queue create \
			--user '$$MQ_USER' --password '$$MQ_PASS' --url tcp://localhost:61616 \
			--name 'DLQ.$$q' --address 'DLQ.$$q' --anycast --durable --auto-create-address --silent >/dev/null 2>&1 || true"; \
	done

# Create this worktree slot's app test database, apply linear migrations, ensure users and grants.
# Only drops/recreates THIS slot's test database; never touches dev DBs or other slots.
test_db_init: test_postgres_up
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	PG_USER="$${TEST_PG_USER:-$(TEST_PG_USER)}"; \
	PG_PASS="$${TEST_PG_PASSWORD:-$(TEST_PG_PASSWORD)}"; \
	APP_DB="$${TEST_DB_NAME:-$(TEST_DB_NAME)}"; \
	DB_PORT_VAL="$${TEST_DB_PORT:-$(TEST_DB_PORT)}"; \
	APP_READ_PW="$${TEST_DB_APP_READ_PASSWORD:-$(TEST_APP_READ_PASSWORD)}"; \
	APP_RW_PW="$${TEST_DB_APP_READ_WRITE_PASSWORD:-$(TEST_APP_READ_WRITE_PASSWORD)}"; \
	APP_MIG_PW="$${TEST_DB_APP_MIGRATOR_PASSWORD:-$(TEST_APP_MIGRATOR_PASSWORD)}"; \
	echo "Creating test database $$APP_DB (slot $${WORKTREE_SLOT})..."; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c \
		"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$$APP_DB' AND pid <> pg_backend_pid();" 2>/dev/null || true; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$$APP_DB\" WITH (FORCE);"; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c "CREATE DATABASE \"$$APP_DB\";"; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c \
		"DO \$$$$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$(TEST_APP_MIGRATOR_USER)') THEN CREATE USER $(TEST_APP_MIGRATOR_USER) WITH PASSWORD '$$APP_MIG_PW'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$(TEST_APP_READ_USER)') THEN CREATE USER $(TEST_APP_READ_USER) WITH PASSWORD '$$APP_READ_PW'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$(TEST_APP_READ_WRITE_USER)') THEN CREATE USER $(TEST_APP_READ_WRITE_USER) WITH PASSWORD '$$APP_RW_PW'; END IF; END \$$$$;"; \
	LINEAR_MIGRATIONS_QUIET=1 DB_HOST="127.0.0.1" DB_PORT="$$DB_PORT_VAL" \
		DB_APP_MIGRATOR_USER="$$PG_USER" DB_APP_MIGRATOR_PASSWORD="$$PG_PASS" DB_APP_NAME="$$APP_DB" \
		bash scripts/database/run-linear-migrations.sh --database app; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d "$$APP_DB" -c " \
		GRANT CONNECT ON DATABASE \"$$APP_DB\" TO $(TEST_APP_READ_USER), $(TEST_APP_READ_WRITE_USER); \
		GRANT USAGE ON SCHEMA public TO $(TEST_APP_READ_USER), $(TEST_APP_READ_WRITE_USER); \
		GRANT SELECT ON ALL TABLES IN SCHEMA public TO $(TEST_APP_READ_USER); \
		GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO $(TEST_APP_READ_USER); \
		GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO $(TEST_APP_READ_WRITE_USER); \
		GRANT SELECT, USAGE, UPDATE ON ALL SEQUENCES IN SCHEMA public TO $(TEST_APP_READ_WRITE_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO $(TEST_APP_READ_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO $(TEST_APP_READ_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO $(TEST_APP_READ_WRITE_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, USAGE, UPDATE ON SEQUENCES TO $(TEST_APP_READ_WRITE_USER); \
		GRANT TRUNCATE ON TABLE listener_identity.stats_listener TO $(TEST_APP_READ_WRITE_USER);"; \
	echo "Test database $$APP_DB ready."

# Create this worktree slot's management test database and apply management linear migrations.
test_db_init_management: test_db_init
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	PG_USER="$${TEST_PG_USER:-$(TEST_PG_USER)}"; \
	PG_PASS="$${TEST_PG_PASSWORD:-$(TEST_PG_PASSWORD)}"; \
	MGMT_DB="$${TEST_MANAGEMENT_DB_NAME:-$(TEST_MANAGEMENT_DB_NAME)}"; \
	DB_PORT_VAL="$${TEST_DB_PORT:-$(TEST_DB_PORT)}"; \
	MGMT_READ_PW="$${TEST_DB_MANAGEMENT_READ_PASSWORD:-$(TEST_MGMT_READ_PASSWORD)}"; \
	MGMT_RW_PW="$${TEST_DB_MANAGEMENT_READ_WRITE_PASSWORD:-$(TEST_MGMT_READ_WRITE_PASSWORD)}"; \
	MGMT_MIG_PW="$${TEST_DB_MANAGEMENT_MIGRATOR_PASSWORD:-$(TEST_MGMT_MIGRATOR_PASSWORD)}"; \
	echo "Creating management test database $$MGMT_DB (slot $${WORKTREE_SLOT})..."; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c \
		"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$$MGMT_DB' AND pid <> pg_backend_pid();" 2>/dev/null || true; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$$MGMT_DB\" WITH (FORCE);"; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c "CREATE DATABASE \"$$MGMT_DB\";"; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c \
		"DO \$$$$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$(TEST_MGMT_MIGRATOR_USER)') THEN CREATE USER $(TEST_MGMT_MIGRATOR_USER) WITH PASSWORD '$$MGMT_MIG_PW'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$(TEST_MGMT_READ_USER)') THEN CREATE USER $(TEST_MGMT_READ_USER) WITH PASSWORD '$$MGMT_READ_PW'; END IF; IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$(TEST_MGMT_READ_WRITE_USER)') THEN CREATE USER $(TEST_MGMT_READ_WRITE_USER) WITH PASSWORD '$$MGMT_RW_PW'; END IF; END \$$$$;"; \
	LINEAR_MIGRATIONS_QUIET=1 DB_HOST="127.0.0.1" DB_PORT="$$DB_PORT_VAL" \
		DB_MANAGEMENT_MIGRATOR_USER="$$PG_USER" DB_MANAGEMENT_MIGRATOR_PASSWORD="$$PG_PASS" DB_MANAGEMENT_NAME="$$MGMT_DB" \
		bash scripts/database/run-linear-migrations.sh --database management; \
	docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d "$$MGMT_DB" -c " \
		GRANT CONNECT ON DATABASE \"$$MGMT_DB\" TO $(TEST_MGMT_READ_USER), $(TEST_MGMT_READ_WRITE_USER); \
		GRANT USAGE ON SCHEMA public TO $(TEST_MGMT_READ_USER), $(TEST_MGMT_READ_WRITE_USER); \
		GRANT SELECT ON ALL TABLES IN SCHEMA public TO $(TEST_MGMT_READ_USER); \
		GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO $(TEST_MGMT_READ_USER); \
		GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO $(TEST_MGMT_READ_WRITE_USER); \
		GRANT SELECT, USAGE, UPDATE ON ALL SEQUENCES IN SCHEMA public TO $(TEST_MGMT_READ_WRITE_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO $(TEST_MGMT_READ_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO $(TEST_MGMT_READ_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO $(TEST_MGMT_READ_WRITE_USER); \
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, USAGE, UPDATE ON SEQUENCES TO $(TEST_MGMT_READ_WRITE_USER);"; \
	echo "Management test database $$MGMT_DB ready."

# Remove legacy dedicated test containers (if any) and drop this slot's test databases.
# Leaves shared podverse_local_db / podverse_local_keyvaldb intact for parallel worktrees.
test_clean:
	@docker rm -f podverse_test_postgres podverse_test_valkey podverse_test_mq podverse_e2e_mailpit 2>/dev/null || true
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	PG_USER="$${TEST_PG_USER:-$(TEST_PG_USER)}"; \
	if docker ps -q -f name=^/$(TEST_PG_CONTAINER)$$ | grep -q .; then \
		docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$${TEST_DB_NAME}\" WITH (FORCE);" 2>/dev/null || true; \
		docker exec $(TEST_PG_CONTAINER) psql -U "$$PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$${TEST_MANAGEMENT_DB_NAME}\" WITH (FORCE);" 2>/dev/null || true; \
	fi; \
	echo "Cleaned test databases for slot $${WORKTREE_SLOT} and removed legacy test containers."

# Print instructions for meeting test requirements.
help_test:
	@echo "Test requirements: shared Podverse Postgres ($(TEST_DB_PORT)) and Valkey ($(TEST_VALKEY_PORT), 32 DBs)."
	@echo "Optional broker-backed test dependency: shared ActiveMQ Artemis ($(TEST_MQ_PORT))."
	@echo "E2E signup mail uses Mailpit (SMTP 1025, HTTP 8025) via make e2e_deps, not test_deps."
	@echo "Parallel worktrees automatically get isolated slot DBs (*_test_sN) and Valkey DB indices (2*N+1)."
	@echo ""
	@echo "From repo root, run:"
	@echo "  make test_deps"
	@echo "Then run:  npm run test:e2e:api  (or make e2e_test_web)."
