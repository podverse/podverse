#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

SANDBOX_MODE=0
if [[ "${ORG_SANDBOX_CONTAINER:-0}" == "1" ]]; then
	SANDBOX_MODE=1
fi
# Capture the slot env before override files are sourced; container-injected slot values
# (and backing-port translations) must win over host override assumptions.
SLOT_ENV_SHELL="$(bash "$SCRIPT_DIR/resolve-slot-env.sh")"

# shellcheck source=scripts/local-env/local-secrets-lib.sh
. "$SCRIPT_DIR/local-secrets-lib.sh"

OVERRIDES_DIR="dev/env-overrides/local"

DB_ENV="infra/config/local/db.env"
MQ_ENV="infra/config/local/mq.env"
KEYVALDB_ENV="infra/config/local/keyvaldb.env"
DIRECTORY_FILTER_ENV="infra/config/local/directory-filter.env"
API_INFRA_ENV="infra/config/local/api.env"
WORKERS_INFRA_ENV="infra/config/local/workers.env"
MANAGEMENT_API_INFRA_ENV="infra/config/local/management-api.env"
WEB_INFRA_ENV="infra/config/local/web.env"
WEB_SIDECAR_INFRA_ENV="infra/config/local/web-sidecar.env"
MANAGEMENT_WEB_INFRA_ENV="infra/config/local/management-web.env"
MANAGEMENT_WEB_SIDECAR_INFRA_ENV="infra/config/local/management-web-sidecar.env"

API_APP_ENV="apps/api/.env"
MCP_APP_ENV="apps/mcp/.env"
WORKERS_APP_ENV="apps/workers/.env"
MANAGEMENT_API_APP_ENV="apps/management-api/.env"
MOBILE_APP_ENV="apps/mobile/.env"
WEB_APP_ENV="apps/web/.env.local"
MANAGEMENT_WEB_APP_ENV="apps/management-web/.env.local"
WEB_APP_SIDECAR_ENV="apps/web/sidecar/.env"
MANAGEMENT_WEB_APP_SIDECAR_ENV="apps/management-web/sidecar/.env"

# Target-file arrays for apply_override (app + infra envs per app)
API_ENV_FILES=("$API_APP_ENV" "$API_INFRA_ENV")
WORKERS_ENV_FILES=("$WORKERS_APP_ENV" "$WORKERS_INFRA_ENV")
API_AND_WORKERS_ENV_FILES=("$API_APP_ENV" "$WORKERS_APP_ENV" "$API_INFRA_ENV" "$WORKERS_INFRA_ENV")
WEB_ENV_FILES=("$WEB_APP_ENV" "$WEB_INFRA_ENV" "$WEB_SIDECAR_INFRA_ENV")
# Overrides go to infra sidecar (Docker) and app sidecar (npm run dev); app sidecar uses localhost only.
WEB_ENV_FILES_APP_AND_SIDECAR=("$WEB_SIDECAR_INFRA_ENV" "$WEB_APP_SIDECAR_ENV")
MANAGEMENT_API_ENV_FILES=("$MANAGEMENT_API_APP_ENV" "$MANAGEMENT_API_INFRA_ENV")
MOBILE_ENV_FILES=("$MOBILE_APP_ENV")
MANAGEMENT_WEB_ENV_FILES=("$MANAGEMENT_WEB_APP_ENV" "$MANAGEMENT_WEB_INFRA_ENV" "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV")
MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR=("$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "$MANAGEMENT_WEB_APP_SIDECAR_ENV")

escape_sed_replacement() {
	printf '%s' "$1" | sed -e 's/[\/&]/\\&/g'
}

trim_quotes() {
	local value="$1"
	value="${value%\"}"
	value="${value#\"}"
	value="${value%\'}"
	value="${value#\'}"
	printf '%s' "$value"
}

get_var() {
	local file="$1"
	local var="$2"
	local line

	[ -f "$file" ] || return 0
	line="$(grep -E "^${var}=" "$file" 2>/dev/null | head -n 1 || true)"
	[ -n "$line" ] || return 0
	trim_quotes "${line#*=}"
}

upsert_var() {
	local file="$1"
	local var="$2"
	local value="${3-}"
	local replacement

	[ -f "$file" ] || return 0

	# sed replacement needs escaped / and &; append writes the raw value to disk.
	if grep -q -E "^${var}=" "$file" 2>/dev/null; then
		if [ -z "$value" ]; then
			replacement="${var}="
		else
			replacement="${var}=\"$(escape_sed_replacement "$value")\""
		fi
		sed -i.bak "s|^${var}=.*|${replacement}|" "$file"
		rm -f "${file}.bak"
	else
		if [ -z "$value" ]; then
			printf '%s\n' "${var}=" >>"$file"
		else
			printf '%s\n' "${var}=\"${value}\"" >>"$file"
		fi
	fi
}

set_if_empty() {
	local file="$1"
	local var="$2"
	local value="${3-}"
	local current

	current="$(get_var "$file" "$var")"
	if [ -z "$current" ]; then
		upsert_var "$file" "$var" "$value"
	fi
}

set_if_empty_or_equals() {
	local file="$1"
	local var="$2"
	local value="$3"
	local equals_value="$4"
	local current

	current="$(get_var "$file" "$var")"
	if [ -z "$current" ] || [ "$current" = "$equals_value" ]; then
		upsert_var "$file" "$var" "$value"
	fi
}

is_truthy_value() {
	local value
	value="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
	[ "$value" = "true" ]
}

# org-sandbox has no host home mount, so a host-only billing credential path cannot be read
# and adapter construction crashes app startup. Disable only the affected adapter in generated
# sandbox env files; leave host mode and readable/mounted container paths unchanged.
sanitize_sandbox_file_backed_billing_adapter() {
	local enabled_var="$1"
	local path_var="$2"
	local label="$3"
	shift 3
	local file enabled path changed=0 unreadable_path=""

	for file in "$@"; do
		[ -f "$file" ] || continue
		enabled="$(get_var "$file" "$enabled_var")"
		path="$(get_var "$file" "$path_var")"
		if is_truthy_value "$enabled" && [ -n "$path" ] && [ ! -r "$path" ]; then
			upsert_var "$file" "$enabled_var" ""
			upsert_var "$file" "$path_var" ""
			changed=1
			[ -n "$unreadable_path" ] || unreadable_path="$path"
		fi
	done

	if [ "$changed" -eq 1 ]; then
		printf 'Warning: %s credential file is not readable inside org-sandbox (%s=%s); disabling %s in generated sandbox env files. Use a container-readable dev-secret/mounted path to test %s billing.\n' \
			"$label" "$path_var" "$unreadable_path" "$enabled_var" "$label" >&2
	fi
}

# OTEL_* and PROMETHEUS_* in sidecar env catalog are for the Next.js main container, not the
# runtime-config sidecar HTTP process. setup.sh copies them into .env.local and infra web.env.
sync_main_next_env_from_sidecar_catalog() {
	local sidecar_file="$1"
	local dest_file="$2"
	local line var value

	[ -f "$sidecar_file" ] || return 0
	[ -f "$dest_file" ] || return 0

	while IFS= read -r line; do
		var="${line%%=*}"
		value="$(trim_quotes "${line#*=}")"
		upsert_var "$dest_file" "$var" "$value"
	done < <(grep -E '^(OTEL_|PROMETHEUS_)' "$sidecar_file" 2>/dev/null || true)
}

write_next_app_env_local() {
	local runtime_url="$1"
	local sidecar_env="$2"
	local dest="$3"

	printf '%s\n' \
		'#####' \
		'##### Runtime Config Sidecar' \
		'#####' \
		"RUNTIME_CONFIG_URL=\"${runtime_url}\"" >"$dest"
	sync_main_next_env_from_sidecar_catalog "$sidecar_env" "$dest"
}

first_non_empty_or_generate() {
	local generator="$1"
	shift
	local pair file var current
	for pair in "$@"; do
		file="${pair%%:*}"
		var="${pair#*:}"
		current="$(get_var "$file" "$var")"
		if [ -n "$current" ]; then
			printf '%s' "$current"
			return 0
		fi
	done
	"$generator"
}

first_non_empty_or_default() {
	local default_value="$1"
	shift
	local pair file var current
	for pair in "$@"; do
		file="${pair%%:*}"
		var="${pair#*:}"
		current="$(get_var "$file" "$var")"
		if [ -n "$current" ]; then
			printf '%s' "$current"
			return 0
		fi
	done
	printf '%s' "$default_value"
}

# If value is empty or one of the placeholders, generate a secure value; otherwise return as-is.
generate_if_empty_or_placeholder() {
	local value="$1"
	shift
	local p
	if [ -z "$value" ]; then
		generate_base64_32
		return 0
	fi
	for p in "$@"; do
		if [ "$value" = "$p" ]; then
			generate_base64_32
			return 0
		fi
	done
	printf '%s' "$value"
}

# Prefer ~/.config/podverse/.../local-secrets.env (via load_overrides), then repo env files, then generate.
resolve_secret_hex() {
	local var_name="$1"
	shift
	if local_secrets_override_value "$var_name"; then
		return 0
	fi
	printf -v "$var_name" '%s' "$(first_non_empty_or_generate generate_hex_32 "$@")"
}

resolve_secret_hex_or_read_placeholder() {
	local var_name="$1"
	shift
	local candidate
	if local_secrets_override_value "$var_name"; then
		return 0
	fi
	candidate="$(first_non_empty_or_generate generate_hex_32 "$@")"
	printf -v "$var_name" '%s' "$(generate_if_empty_or_placeholder "$candidate" "your_read_password" "your_read_write_password")"
}

resolve_secret_hex_or_postgres_placeholder() {
	local var_name="$1"
	shift
	local candidate
	if local_secrets_override_value "$var_name"; then
		return 0
	fi
	candidate="$(first_non_empty_or_generate generate_hex_32 "$@")"
	printf -v "$var_name" '%s' "$(generate_if_empty_or_placeholder "$candidate" "your_postgres_password")"
}

resolve_secret_uuid() {
	local var_name="$1"
	shift
	if local_secrets_override_value "$var_name"; then
		return 0
	fi
	printf -v "$var_name" '%s' "$(first_non_empty_or_generate generate_uuid "$@")"
}

resolve_secret_mq() {
	local var_name="$1"
	shift
	local candidate
	if local_secrets_override_value "$var_name"; then
		return 0
	fi
	candidate="$(first_non_empty_or_generate generate_hex_32 "$@")"
	printf -v "$var_name" '%s' "$(generate_if_empty_or_placeholder "$candidate" "your_mq_password")"
}

resolve_secret_keyval() {
	local var_name="$1"
	shift
	local candidate
	if local_secrets_override_value "$var_name"; then
		return 0
	fi
	candidate="$(first_non_empty_or_generate generate_hex_32 "$@")"
	printf -v "$var_name" '%s' "$(generate_if_empty_or_placeholder "$candidate" "your_redis_password" "# required" " # required")"
}

generate_base64_32() {
	if command -v openssl >/dev/null 2>&1; then
		openssl rand -base64 32 | tr -d '\n'
		return 0
	fi
	node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
}

generate_hex_32() {
	if command -v openssl >/dev/null 2>&1; then
		openssl rand -hex 32 | tr -d '\n'
		return 0
	fi
	node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
}

generate_uuid() {
	if command -v uuidgen >/dev/null 2>&1; then
		uuidgen | tr '[:upper:]' '[:lower:]' | tr -d '\n'
		return 0
	fi
	node -e "console.log(require('node:crypto').randomUUID())"
}

load_overrides() {
	if [ ! -d "$OVERRIDES_DIR" ]; then
		return 0
	fi
	local file
	for file in "$OVERRIDES_DIR"/*.env; do
		[ -f "$file" ] || continue
		# lightning.env moved to value-for-value.env. A leftover home file is not read.
		case "$file" in
			*/lightning.env) continue ;;
		esac
		set -a
		# shellcheck disable=SC1090
		. "$file"
		set +a
	done
}

apply_override() {
	local var="$1"
	shift
	local value="${!var:-}"
	local file

	[ -n "$value" ] || return 0
	for file in "$@"; do
		upsert_var "$file" "$var" "$value"
	done
}

# Host app env keeps the published URL. API and workers containers share podverse_local_network,
# so the local published address is rewritten to the directory-filter container DNS name.
# In sandbox mode both app and infra env files run in the container and use the Docker DNS name.
write_directory_filter_env_files() {
	local engine="$1"
	local host_url="$2"
	local api_key="$3"
	local infra_url="$host_url"
	local file

	if [ "$infra_url" = "http://127.0.0.1:7700" ] || [ "$infra_url" = "http://localhost:7700" ]; then
		infra_url="http://${DIRECTORY_FILTER_HOST:-podverse_local_directory_filter}:7700"
	fi
	if [ "$SANDBOX_MODE" -eq 1 ]; then
		host_url="$infra_url"
	fi

	for file in "$API_APP_ENV" "$WORKERS_APP_ENV"; do
		upsert_var "$file" "DIRECTORY_FILTER_ENGINE" "$engine"
		upsert_var "$file" "DIRECTORY_FILTER_URL" "$host_url"
		upsert_var "$file" "DIRECTORY_FILTER_API_KEY" "$api_key"
	done
	for file in "$API_INFRA_ENV" "$WORKERS_INFRA_ENV"; do
		upsert_var "$file" "DIRECTORY_FILTER_ENGINE" "$engine"
		upsert_var "$file" "DIRECTORY_FILTER_URL" "$infra_url"
		upsert_var "$file" "DIRECTORY_FILTER_API_KEY" "$api_key"
	done
}

# A missing DIRECTORY_FILTER_ENGINE assignment defaults to meilisearch. A present empty value is
# the column match. off turns browse text search off. apply_override cannot clear a value, so
# this writes the trio itself, including an empty URL and API key for column and off.
apply_directory_filter_local_default() {
	local assigned=0
	local override_file engine url

	if [ -d "$OVERRIDES_DIR" ]; then
		for override_file in "$OVERRIDES_DIR"/*.env; do
			[ -f "$override_file" ] || continue
			if grep -q -E '^DIRECTORY_FILTER_ENGINE=' "$override_file"; then
				assigned=1
			fi
		done
	fi

	if [ "$assigned" -eq 1 ]; then
		engine="$(printf '%s' "${DIRECTORY_FILTER_ENGINE-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	else
		engine="meilisearch"
	fi

	if [ "$engine" = "meilisearch" ]; then
		url="$(printf '%s' "${DIRECTORY_FILTER_URL-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
		if [ -z "$url" ]; then
			url="http://127.0.0.1:7700"
		fi
		write_directory_filter_env_files "$engine" "$url" "$MEILI_MASTER_KEY"
	else
		write_directory_filter_env_files "$engine" "" ""
	fi
}

# Local HTTP MCP. The API keeps LOCAL_API_PORT. MCP uses 3010 unless mcp.env sets another port.
# The bearer token is shared across work trees through local-secrets.env.
apply_mcp_local_env() {
	local file="$MCP_APP_ENV"
	local transport http_host http_port origins auth_mode api_base openapi_url mcp_release

	[ -f "$file" ] || return 0

	transport="$(printf '%s' "${MCP_TRANSPORT-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	[ -n "$transport" ] || transport="http"
	http_host="$(printf '%s' "${MCP_HTTP_HOST-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	[ -n "$http_host" ] || http_host="0.0.0.0"
	http_port="$(printf '%s' "${MCP_HTTP_PORT-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	[ -n "$http_port" ] || http_port="3010"
	origins="$(printf '%s' "${MCP_ALLOWED_ORIGINS-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	[ -n "$origins" ] || origins="*"
	auth_mode="$(printf '%s' "${PODVERSE_AUTH_MODE-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	[ -n "$auth_mode" ] || auth_mode="auto"

	api_base="$(printf '%s' "${PODVERSE_API_BASE_URL-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	if [ -z "$api_base" ]; then
		api_base="${LOCAL_API_PROTOCOL_EFFECTIVE}://${LOCAL_API_HOST_EFFECTIVE}${LOCAL_API_PORT_PART}${LOCAL_API_BASE_PATH}"
	fi
	api_base="${api_base%/}"

	openapi_url="$(printf '%s' "${OPENAPI_URL-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
	if [ -z "$openapi_url" ]; then
		openapi_url="${api_base}/docs.yaml"
	fi

	upsert_var "$file" "MCP_TRANSPORT" "$transport"
	upsert_var "$file" "MCP_HTTP_HOST" "$http_host"
	upsert_var "$file" "MCP_HTTP_PORT" "$http_port"
	upsert_var "$file" "MCP_ALLOWED_ORIGINS" "$origins"
	upsert_var "$file" "PODVERSE_AUTH_MODE" "$auth_mode"
	upsert_var "$file" "PODVERSE_API_BASE_URL" "$api_base"
	upsert_var "$file" "OPENAPI_URL" "$openapi_url"

	# Same release tag the local API process already has. Rewritten on every setup.
	mcp_release="$(get_var "$API_APP_ENV" "API_RELEASE")"
	upsert_var "$file" "MCP_RELEASE" "$mcp_release"

	apply_override "PODVERSE_API_KEY" "$file"
	apply_override "PODVERSE_BEARER_TOKEN" "$file"
	apply_override "ALLOWED_METHODS" "$file"
	apply_override "ALLOWED_TAGS" "$file"
	apply_override "MCP_ALLOWED_HOSTS" "$file"
	apply_override "OPENAPI_FILE_PATH" "$file"
	apply_override "MCP_TOOLS_PAGE_SIZE" "$file"
	apply_override "PODVERSE_API_TIMEOUT_MS" "$file"
	apply_override "PODVERSE_MAX_RESPONSE_BYTES" "$file"

	resolve_secret_hex MCP_AUTH_TOKEN "$file:MCP_AUTH_TOKEN"
	upsert_var "$file" "MCP_AUTH_TOKEN" "$MCP_AUTH_TOKEN"
}

normalize_api_prefix() {
	local value="${1:-/api}"
	if [ -z "$value" ]; then
		printf '/api'
		return 0
	fi
	value="/${value#/}"
	value="${value%/}"
	printf '%s' "$value"
}

normalize_api_version() {
	local value="${1:-/v2}"
	if [ -z "$value" ]; then
		printf '/v2'
		return 0
	fi
	printf '/%s' "${value#/}"
}

HOME_LOCAL_SECRETS="$(local_secrets_home_file)"
if [ -f "$HOME_LOCAL_SECRETS" ]; then
	set -a
	# shellcheck disable=SC1090
	. "$HOME_LOCAL_SECRETS"
	set +a
fi

load_overrides

if [ "$SANDBOX_MODE" -eq 1 ]; then
	# Container-mode generated env files talk to backing services by Docker DNS name and
	# in-network ports. The launcher also injects these values, so dotenv cannot override them.
	SANDBOX_DB_HOST="${DB_HOST:-podverse_local_db}"
	SANDBOX_DB_PORT="${DB_PORT:-5432}"
	SANDBOX_KEYVALDB_HOST="${KEYVALDB_HOST:-podverse_local_keyvaldb}"
	SANDBOX_KEYVALDB_PORT="${KEYVALDB_PORT:-6379}"
	SANDBOX_MQ_HOST="${MESSAGE_QUEUE_HOST:-podverse_local_mq}"
	SANDBOX_MQ_PORT="${MESSAGE_QUEUE_PORT:-5672}"

	for file in "$API_APP_ENV" "$WORKERS_APP_ENV" "$API_INFRA_ENV" "$WORKERS_INFRA_ENV"; do
		upsert_var "$file" "DB_HOST" "$SANDBOX_DB_HOST"
		upsert_var "$file" "DB_PORT" "$SANDBOX_DB_PORT"
		upsert_var "$file" "KEYVALDB_HOST" "$SANDBOX_KEYVALDB_HOST"
		upsert_var "$file" "KEYVALDB_PORT" "$SANDBOX_KEYVALDB_PORT"
		upsert_var "$file" "MESSAGE_QUEUE_HOST" "$SANDBOX_MQ_HOST"
		upsert_var "$file" "MESSAGE_QUEUE_PORT" "$SANDBOX_MQ_PORT"
	done
	for file in "$MANAGEMENT_API_APP_ENV" "$MANAGEMENT_API_INFRA_ENV"; do
		upsert_var "$file" "DB_HOST" "$SANDBOX_DB_HOST"
		upsert_var "$file" "DB_PORT" "$SANDBOX_DB_PORT"
		upsert_var "$file" "KEYVALDB_HOST" "$SANDBOX_KEYVALDB_HOST"
		upsert_var "$file" "KEYVALDB_PORT" "$SANDBOX_KEYVALDB_PORT"
	done
else
	# Keep infra docker env files container-friendly on initial setup.
	set_if_empty_or_equals "$API_INFRA_ENV" "DB_HOST" "podverse_local_db" "localhost"
	set_if_empty_or_equals "$API_INFRA_ENV" "DB_PORT" "5432" "5432"
	set_if_empty_or_equals "$API_INFRA_ENV" "KEYVALDB_HOST" "podverse_local_keyvaldb" "localhost"
	set_if_empty_or_equals "$API_INFRA_ENV" "KEYVALDB_PORT" "6379" "6379"
	set_if_empty_or_equals "$API_INFRA_ENV" "MESSAGE_QUEUE_HOST" "podverse_local_mq" "localhost"
	set_if_empty_or_equals "$API_APP_ENV" "MESSAGE_QUEUE_PORT" "5684" "5672"

	set_if_empty_or_equals "$WORKERS_INFRA_ENV" "DB_HOST" "podverse_local_db" "localhost"
	set_if_empty_or_equals "$WORKERS_INFRA_ENV" "DB_PORT" "5432" "5432"
	set_if_empty_or_equals "$WORKERS_INFRA_ENV" "KEYVALDB_HOST" "podverse_local_keyvaldb" "localhost"
	set_if_empty_or_equals "$WORKERS_INFRA_ENV" "KEYVALDB_PORT" "6379" "6379"
	set_if_empty_or_equals "$WORKERS_INFRA_ENV" "MESSAGE_QUEUE_HOST" "podverse_local_mq" "localhost"
	set_if_empty_or_equals "$WORKERS_INFRA_ENV" "MESSAGE_QUEUE_PORT" "5672" "5672"
	set_if_empty_or_equals "$WORKERS_APP_ENV" "MESSAGE_QUEUE_PORT" "5684" "5672"

	# Management API: like api/workers, only the infra .env (Docker) uses the compose DB hostname;
	# apps/management-api/.env is for `npm run dev` on the host and must use localhost.
	set_if_empty_or_equals "$MANAGEMENT_API_INFRA_ENV" "DB_HOST" "podverse_local_db" "localhost"
	set_if_empty_or_equals "$MANAGEMENT_API_INFRA_ENV" "DB_PORT" "5432" "5999"
	set_if_empty_or_equals "$MANAGEMENT_API_INFRA_ENV" "KEYVALDB_HOST" "podverse_local_keyvaldb" "localhost"
	set_if_empty_or_equals "$MANAGEMENT_API_INFRA_ENV" "KEYVALDB_PORT" "6379" "6379"
	set_if_empty "$MANAGEMENT_API_APP_ENV" "KEYVALDB_HOST" "localhost"
	set_if_empty "$MANAGEMENT_API_APP_ENV" "KEYVALDB_PORT" "6379"
	set_if_empty_or_equals "$MANAGEMENT_API_APP_ENV" "DB_HOST" "localhost" "podverse_local_db"
	set_if_empty_or_equals "$MANAGEMENT_API_APP_ENV" "DB_PORT" "5432" "5999"
fi

# Ensure DB names so Postgres creates podverse_app / podverse_management on first run (pgAdmin and apps expect these).
set_if_empty "$DB_ENV" "DB_APP_NAME" "podverse_app"
set_if_empty "$DB_ENV" "DB_MANAGEMENT_NAME" "podverse_management"

DB_APP_NAME="$(first_non_empty_or_default "podverse_app" "$DB_ENV:DB_APP_NAME")"
DB_APP_OWNER_USER="$(first_non_empty_or_default "podverse_app_owner" "$DB_ENV:DB_APP_OWNER_USER")"
resolve_secret_hex DB_APP_OWNER_PASSWORD "$DB_ENV:DB_APP_OWNER_PASSWORD"
DB_APP_MIGRATOR_USER="$(first_non_empty_or_default "podverse_app_migrator" "$DB_ENV:DB_APP_MIGRATOR_USER")"
resolve_secret_hex DB_APP_MIGRATOR_PASSWORD "$DB_ENV:DB_APP_MIGRATOR_PASSWORD"
DB_APP_READ_WRITE_USER="$(first_non_empty_or_default "podverse_app_read_write" "$DB_ENV:DB_APP_READ_WRITE_USER")"
DB_APP_READ_USER="$(first_non_empty_or_default "podverse_app_read" "$DB_ENV:DB_APP_READ_USER")"
DB_MANAGEMENT_NAME="$(first_non_empty_or_default "podverse_management" "$DB_ENV:DB_MANAGEMENT_NAME")"
DB_MANAGEMENT_OWNER_USER="$(first_non_empty_or_default "podverse_management_owner" "$DB_ENV:DB_MANAGEMENT_OWNER_USER")"
resolve_secret_hex_or_postgres_placeholder DB_MANAGEMENT_OWNER_PASSWORD "$DB_ENV:DB_MANAGEMENT_OWNER_PASSWORD"
DB_MANAGEMENT_MIGRATOR_USER="$(first_non_empty_or_default "podverse_management_migrator" "$DB_ENV:DB_MANAGEMENT_MIGRATOR_USER")"
resolve_secret_hex DB_MANAGEMENT_MIGRATOR_PASSWORD "$DB_ENV:DB_MANAGEMENT_MIGRATOR_PASSWORD"
DB_MANAGEMENT_READ_WRITE_USER="$(first_non_empty_or_default "podverse_management_read_write" "$DB_ENV:DB_MANAGEMENT_READ_WRITE_USER")"
DB_MANAGEMENT_READ_USER="$(first_non_empty_or_default "podverse_management_read" "$DB_ENV:DB_MANAGEMENT_READ_USER")"
# DB read/read-write passwords: home local-secrets.env, then repo db.env, then generate (hex-only).
resolve_secret_hex_or_read_placeholder DB_APP_READ_PASSWORD "$DB_ENV:DB_APP_READ_PASSWORD"
resolve_secret_hex_or_read_placeholder DB_APP_READ_WRITE_PASSWORD "$DB_ENV:DB_APP_READ_WRITE_PASSWORD"
resolve_secret_hex_or_read_placeholder DB_MANAGEMENT_READ_PASSWORD "$DB_ENV:DB_MANAGEMENT_READ_PASSWORD"
resolve_secret_hex_or_read_placeholder DB_MANAGEMENT_READ_WRITE_PASSWORD "$DB_ENV:DB_MANAGEMENT_READ_WRITE_PASSWORD"
resolve_secret_mq ARTEMIS_PASSWORD "$MQ_ENV:ARTEMIS_PASSWORD" "$API_APP_ENV:MESSAGE_QUEUE_PASSWORD" "$WORKERS_APP_ENV:MESSAGE_QUEUE_PASSWORD" "$API_INFRA_ENV:MESSAGE_QUEUE_PASSWORD" "$WORKERS_INFRA_ENV:MESSAGE_QUEUE_PASSWORD"
resolve_secret_keyval KEYVALDB_PASSWORD "$KEYVALDB_ENV:KEYVALDB_PASSWORD" "$API_APP_ENV:KEYVALDB_PASSWORD" "$WORKERS_APP_ENV:KEYVALDB_PASSWORD" "$API_INFRA_ENV:KEYVALDB_PASSWORD" "$WORKERS_INFRA_ENV:KEYVALDB_PASSWORD"
resolve_secret_keyval MEILI_MASTER_KEY "$DIRECTORY_FILTER_ENV:MEILI_MASTER_KEY"
# Podcast Index keys are never auto-generated; only populated from override (e.g. podcast-index.env in ~/.config).
# API and management-api use different JWT secrets (so Podverse and Boilerplate each have distinct API vs management JWTs).
resolve_secret_uuid AUTH_JWT_SECRET_API "$API_APP_ENV:AUTH_JWT_SECRET" "$API_INFRA_ENV:AUTH_JWT_SECRET"
resolve_secret_uuid AUTH_JWT_SECRET_MANAGEMENT "$MANAGEMENT_API_APP_ENV:AUTH_JWT_SECRET" "$MANAGEMENT_API_INFRA_ENV:AUTH_JWT_SECRET"

# Core infra secrets (DB_APP_NAME comes from env-templates: podverse_app / podverse_management)
upsert_var "$DB_ENV" "DB_APP_OWNER_USER" "$DB_APP_OWNER_USER"
upsert_var "$DB_ENV" "DB_APP_OWNER_PASSWORD" "$DB_APP_OWNER_PASSWORD"
upsert_var "$DB_ENV" "DB_APP_MIGRATOR_USER" "$DB_APP_MIGRATOR_USER"
upsert_var "$DB_ENV" "DB_APP_MIGRATOR_PASSWORD" "$DB_APP_MIGRATOR_PASSWORD"
upsert_var "$DB_ENV" "DB_APP_READ_WRITE_USER" "$DB_APP_READ_WRITE_USER"
upsert_var "$DB_ENV" "DB_APP_READ_WRITE_PASSWORD" "$DB_APP_READ_WRITE_PASSWORD"
upsert_var "$DB_ENV" "DB_APP_READ_USER" "$DB_APP_READ_USER"
upsert_var "$DB_ENV" "DB_APP_READ_PASSWORD" "$DB_APP_READ_PASSWORD"

upsert_var "$DB_ENV" "DB_MANAGEMENT_NAME" "$DB_MANAGEMENT_NAME"
upsert_var "$DB_ENV" "DB_MANAGEMENT_OWNER_USER" "$DB_MANAGEMENT_OWNER_USER"
upsert_var "$DB_ENV" "DB_MANAGEMENT_OWNER_PASSWORD" "$DB_MANAGEMENT_OWNER_PASSWORD"
upsert_var "$DB_ENV" "DB_MANAGEMENT_MIGRATOR_USER" "$DB_MANAGEMENT_MIGRATOR_USER"
upsert_var "$DB_ENV" "DB_MANAGEMENT_MIGRATOR_PASSWORD" "$DB_MANAGEMENT_MIGRATOR_PASSWORD"
upsert_var "$DB_ENV" "DB_MANAGEMENT_READ_WRITE_USER" "$DB_MANAGEMENT_READ_WRITE_USER"
upsert_var "$DB_ENV" "DB_MANAGEMENT_READ_WRITE_PASSWORD" "$DB_MANAGEMENT_READ_WRITE_PASSWORD"
upsert_var "$DB_ENV" "DB_MANAGEMENT_READ_USER" "$DB_MANAGEMENT_READ_USER"
upsert_var "$DB_ENV" "DB_MANAGEMENT_READ_PASSWORD" "$DB_MANAGEMENT_READ_PASSWORD"

set_if_empty "$MQ_ENV" "ARTEMIS_USER" "user"
upsert_var "$MQ_ENV" "ARTEMIS_PASSWORD" "$ARTEMIS_PASSWORD"

upsert_var "$KEYVALDB_ENV" "KEYVALDB_PASSWORD" "$KEYVALDB_PASSWORD"

# Master key for the local directory filter container. The API switch is the override below.
upsert_var "$DIRECTORY_FILTER_ENV" "MEILI_MASTER_KEY" "$MEILI_MASTER_KEY"
apply_directory_filter_local_default

# Shared app-level sync (App DB: names + passwords so app matches init script)
for file in "$API_APP_ENV" "$WORKERS_APP_ENV" "$API_INFRA_ENV" "$WORKERS_INFRA_ENV"; do
	upsert_var "$file" "DB_APP_NAME" "$DB_APP_NAME"
	upsert_var "$file" "DB_APP_READ_USER" "$DB_APP_READ_USER"
	upsert_var "$file" "DB_APP_READ_PASSWORD" "$DB_APP_READ_PASSWORD"
	upsert_var "$file" "DB_APP_READ_WRITE_USER" "$DB_APP_READ_WRITE_USER"
	upsert_var "$file" "DB_APP_READ_WRITE_PASSWORD" "$DB_APP_READ_WRITE_PASSWORD"
done
for file in "$MANAGEMENT_API_APP_ENV" "$MANAGEMENT_API_INFRA_ENV"; do
	upsert_var "$file" "DB_MANAGEMENT_NAME" "$DB_MANAGEMENT_NAME"
	upsert_var "$file" "DB_MANAGEMENT_READ_USER" "$DB_MANAGEMENT_READ_USER"
	upsert_var "$file" "DB_MANAGEMENT_READ_PASSWORD" "$DB_MANAGEMENT_READ_PASSWORD"
	upsert_var "$file" "DB_MANAGEMENT_READ_WRITE_USER" "$DB_MANAGEMENT_READ_WRITE_USER"
	upsert_var "$file" "DB_MANAGEMENT_READ_WRITE_PASSWORD" "$DB_MANAGEMENT_READ_WRITE_PASSWORD"
	upsert_var "$file" "DB_APP_NAME" "$DB_APP_NAME"
	upsert_var "$file" "DB_APP_READ_USER" "$DB_APP_READ_USER"
	upsert_var "$file" "DB_APP_READ_PASSWORD" "$DB_APP_READ_PASSWORD"
	upsert_var "$file" "DB_APP_READ_WRITE_USER" "$DB_APP_READ_WRITE_USER"
	upsert_var "$file" "DB_APP_READ_WRITE_PASSWORD" "$DB_APP_READ_WRITE_PASSWORD"
done

for file in "$API_APP_ENV" "$WORKERS_APP_ENV" "$API_INFRA_ENV" "$WORKERS_INFRA_ENV"; do
	upsert_var "$file" "KEYVALDB_PASSWORD" "$KEYVALDB_PASSWORD"
	upsert_var "$file" "MESSAGE_QUEUE_USERNAME" "user"
	upsert_var "$file" "MESSAGE_QUEUE_PASSWORD" "$ARTEMIS_PASSWORD"
done
for file in "$MANAGEMENT_API_APP_ENV" "$MANAGEMENT_API_INFRA_ENV"; do
	upsert_var "$file" "KEYVALDB_PASSWORD" "$KEYVALDB_PASSWORD"
done

for file in "$API_APP_ENV" "$WORKERS_APP_ENV" "$API_INFRA_ENV" "$WORKERS_INFRA_ENV"; do
	upsert_var "$file" "AUTH_JWT_SECRET" "$AUTH_JWT_SECRET_API"
done
for file in "$MANAGEMENT_API_APP_ENV" "$MANAGEMENT_API_INFRA_ENV"; do
	upsert_var "$file" "AUTH_JWT_SECRET" "$AUTH_JWT_SECRET_MANAGEMENT"
done

resolve_secret_hex AUTH_SECOND_FACTOR_KEY "$API_APP_ENV:AUTH_SECOND_FACTOR_KEY" "$API_INFRA_ENV:AUTH_SECOND_FACTOR_KEY"
resolve_secret_hex MANAGEMENT_AUTH_SECOND_FACTOR_KEY "$MANAGEMENT_API_APP_ENV:MANAGEMENT_AUTH_SECOND_FACTOR_KEY" "$MANAGEMENT_API_INFRA_ENV:MANAGEMENT_AUTH_SECOND_FACTOR_KEY"
for file in "$API_APP_ENV" "$API_INFRA_ENV"; do
	set_if_empty "$file" "AUTH_SECOND_FACTOR_MODE" "optional"
	upsert_var "$file" "AUTH_SECOND_FACTOR_KEY" "$AUTH_SECOND_FACTOR_KEY"
done
for file in "$MANAGEMENT_API_APP_ENV" "$MANAGEMENT_API_INFRA_ENV"; do
	set_if_empty "$file" "MANAGEMENT_AUTH_SECOND_FACTOR_MODE" "optional"
	upsert_var "$file" "MANAGEMENT_AUTH_SECOND_FACTOR_KEY" "$MANAGEMENT_AUTH_SECOND_FACTOR_KEY"
done

for file in "$WORKERS_APP_ENV" "$WORKERS_INFRA_ENV"; do
	set_if_empty "$file" "WEBPUSH_VAPID_SUBJECT" "mailto:contact@example.com"
done

# Manual/private override values (each block from one override file)
# From add-by-rss.env
apply_override "ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY" "${API_AND_WORKERS_ENV_FILES[@]}"

# From podcast-index.env (API + Workers; override generated placeholders with real keys here)
for v in PODCAST_INDEX_AUTH_KEY PODCAST_INDEX_SECRET_KEY; do
	apply_override "$v" "${API_AND_WORKERS_ENV_FILES[@]}"
done

# From dev-env.env (../org-shared/dev-env). Host API and workers only: the stand-in directory listens on the
# host. Set: corpus jobs use the stand-in directory, search uses the public directory, fill empty
# Podcast Index keys with values the stand-in ignores, fetch feeds from localhost, and keep
# http://localhost MetaBoost tags. Empty: restore the public directory and drop those values.
ORG_DEV_ENV_PLACEHOLDER_KEY="org-dev-env"
PODCAST_INDEX_PUBLIC_BASE_URL="https://api.podcastindex.org/api/1.0"
for file in "$API_APP_ENV" "$WORKERS_APP_ENV"; do
	if [ -n "${ORG_DEV_ENV_DIRECTORY_URL:-}" ]; then
		upsert_var "$file" "PODCAST_INDEX_BASE_URL" "$ORG_DEV_ENV_DIRECTORY_URL"
		upsert_var "$file" "PODCAST_INDEX_PUBLIC_BASE_URL" "$PODCAST_INDEX_PUBLIC_BASE_URL"
		set_if_empty "$file" "PODCAST_INDEX_AUTH_KEY" "$ORG_DEV_ENV_PLACEHOLDER_KEY"
		set_if_empty "$file" "PODCAST_INDEX_SECRET_KEY" "$ORG_DEV_ENV_PLACEHOLDER_KEY"
		upsert_var "$file" "OUTBOUND_ALLOW_LOOPBACK" "true"
		upsert_var "$file" "PARSER_ALLOW_INSECURE_HTTP_METABOOST" "true"
	elif [ "$(get_var "$file" "OUTBOUND_ALLOW_LOOPBACK")" = "true" ]; then
		upsert_var "$file" "PODCAST_INDEX_BASE_URL" "$PODCAST_INDEX_PUBLIC_BASE_URL"
		upsert_var "$file" "PODCAST_INDEX_PUBLIC_BASE_URL" ""
		set_if_empty_or_equals "$file" "PODCAST_INDEX_AUTH_KEY" "" "$ORG_DEV_ENV_PLACEHOLDER_KEY"
		set_if_empty_or_equals "$file" "PODCAST_INDEX_SECRET_KEY" "" "$ORG_DEV_ENV_PLACEHOLDER_KEY"
		upsert_var "$file" "OUTBOUND_ALLOW_LOOPBACK" ""
		upsert_var "$file" "PARSER_ALLOW_INSECURE_HTTP_METABOOST" ""
	fi
done

# Shared local API endpoint (from api.env override when set):
# define once and derive web sidecar + mobile platform-specific URLs.
LOCAL_API_PROTOCOL_EFFECTIVE="$(first_non_empty_or_default "http" "$WEB_APP_SIDECAR_ENV:NEXT_PUBLIC_API_PROTOCOL" "$WEB_SIDECAR_INFRA_ENV:NEXT_PUBLIC_API_PROTOCOL")"
LOCAL_API_HOST_EFFECTIVE="$(first_non_empty_or_default "localhost" "$WEB_APP_SIDECAR_ENV:NEXT_PUBLIC_API_HOST" "$WEB_SIDECAR_INFRA_ENV:NEXT_PUBLIC_API_HOST")"
LOCAL_API_PORT_EFFECTIVE="$(first_non_empty_or_default "3000" "$WEB_APP_SIDECAR_ENV:NEXT_PUBLIC_API_PORT" "$WEB_SIDECAR_INFRA_ENV:NEXT_PUBLIC_API_PORT")"
LOCAL_API_PREFIX_EFFECTIVE="$(normalize_api_prefix "$(first_non_empty_or_default "/api" "$WEB_APP_SIDECAR_ENV:NEXT_PUBLIC_API_PREFIX" "$WEB_SIDECAR_INFRA_ENV:NEXT_PUBLIC_API_PREFIX")")"
LOCAL_API_VERSION_EFFECTIVE="$(normalize_api_version "$(first_non_empty_or_default "/v2" "$WEB_APP_SIDECAR_ENV:NEXT_PUBLIC_API_VERSION" "$WEB_SIDECAR_INFRA_ENV:NEXT_PUBLIC_API_VERSION")")"

if [ -n "${LOCAL_API_PROTOCOL:-}" ]; then
	LOCAL_API_PROTOCOL_EFFECTIVE="$LOCAL_API_PROTOCOL"
fi
if [ -n "${LOCAL_API_HOST:-}" ]; then
	LOCAL_API_HOST_EFFECTIVE="$LOCAL_API_HOST"
fi
if [ -n "${LOCAL_API_PORT:-}" ]; then
	LOCAL_API_PORT_EFFECTIVE="$LOCAL_API_PORT"
fi
if [ -n "${LOCAL_API_PREFIX:-}" ]; then
	LOCAL_API_PREFIX_EFFECTIVE="$(normalize_api_prefix "$LOCAL_API_PREFIX")"
fi
if [ -n "${LOCAL_API_VERSION:-}" ]; then
	LOCAL_API_VERSION_EFFECTIVE="$(normalize_api_version "$LOCAL_API_VERSION")"
fi

NEXT_PUBLIC_API_PROTOCOL="$LOCAL_API_PROTOCOL_EFFECTIVE"
NEXT_PUBLIC_API_HOST="$LOCAL_API_HOST_EFFECTIVE"
NEXT_PUBLIC_API_PORT="$LOCAL_API_PORT_EFFECTIVE"
NEXT_PUBLIC_API_PREFIX="$LOCAL_API_PREFIX_EFFECTIVE"
NEXT_PUBLIC_API_VERSION="$LOCAL_API_VERSION_EFFECTIVE"
for v in NEXT_PUBLIC_API_PROTOCOL NEXT_PUBLIC_API_HOST NEXT_PUBLIC_API_PORT NEXT_PUBLIC_API_PREFIX NEXT_PUBLIC_API_VERSION; do
	apply_override "$v" "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"
done

LOCAL_API_PORT_PART=""
if [ -n "$LOCAL_API_PORT_EFFECTIVE" ]; then
	LOCAL_API_PORT_PART=":${LOCAL_API_PORT_EFFECTIVE}"
fi
LOCAL_API_BASE_PATH="${LOCAL_API_PREFIX_EFFECTIVE}${LOCAL_API_VERSION_EFFECTIVE}"
LOCAL_API_ANDROID_HOST="$LOCAL_API_HOST_EFFECTIVE"
case "$LOCAL_API_HOST_EFFECTIVE" in
localhost|127.0.0.1)
	LOCAL_API_ANDROID_HOST="10.0.2.2"
	;;
esac

apply_mcp_local_env

EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS="${LOCAL_API_PROTOCOL_EFFECTIVE}://${LOCAL_API_HOST_EFFECTIVE}${LOCAL_API_PORT_PART}${LOCAL_API_BASE_PATH}"
EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID="${LOCAL_API_PROTOCOL_EFFECTIVE}://${LOCAL_API_ANDROID_HOST}${LOCAL_API_PORT_PART}${LOCAL_API_BASE_PATH}"
for v in EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID; do
	apply_override "$v" "${MOBILE_ENV_FILES[@]}"
done
# From mobile-firebase.env. Empty values are left alone, so a file-less build stays file-less.
apply_override "GOOGLE_SERVICES_INFO_PLIST" "${MOBILE_ENV_FILES[@]}"
apply_override "GOOGLE_SERVICES_JSON" "${MOBILE_ENV_FILES[@]}"

# From app.env (LOG_DIR, ACCOUNT_SIGNUP_MODE)
apply_override "LOG_DIR" "${API_ENV_FILES[@]}" "${WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
apply_override "ACCOUNT_SIGNUP_MODE" "${API_ENV_FILES[@]}"
# Sync API's effective ACCOUNT_SIGNUP_MODE to web/sidecar so both use the same .config value (app.env or template default).
# The client copies are the fallback when GET /config fails.
ACCOUNT_SIGNUP_MODE_EFFECTIVE="$(first_non_empty_or_default "admin_only_email" "$API_APP_ENV:ACCOUNT_SIGNUP_MODE" "$API_INFRA_ENV:ACCOUNT_SIGNUP_MODE")"
for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
	upsert_var "$file" "NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE" "$ACCOUNT_SIGNUP_MODE_EFFECTIVE"
done
for file in "${MOBILE_ENV_FILES[@]}"; do
	upsert_var "$file" "EXPO_PUBLIC_ACCOUNT_SIGNUP_MODE" "$ACCOUNT_SIGNUP_MODE_EFFECTIVE"
done

# From rate-limit.env
for v in AUTH_LOGIN_MAX_PER_MINUTE ACCOUNT_CREATE_MAX_PER_10_MINUTES ACCOUNT_SEND_VERIFICATION_EMAIL_MAX_PER_10_MINUTES ACCOUNT_VERIFY_EMAIL_MAX_PER_10_MINUTES ACCOUNT_SEND_CHANGE_EMAIL_MAX_PER_10_MINUTES ACCOUNT_VERIFY_EMAIL_CHANGE_MAX_PER_10_MINUTES ACCOUNT_SEND_RESET_PASSWORD_EMAIL_MAX_PER_10_MINUTES ACCOUNT_RESET_PASSWORD_MAX_PER_10_MINUTES ACCOUNT_SET_PASSWORD_MAX_PER_10_MINUTES ACCOUNT_DOWNLOAD_DATA_MAX_PER_DAY ACCOUNT_OPML_EXPORT_MAX_PER_HOUR ACCOUNT_OPML_IMPORT_ENQUEUE_MAX_PER_HOUR ACCOUNT_ADD_BY_RSS_PARSE_ENQUEUE_MAX_PER_HOUR ACCOUNT_ADD_BY_RSS_CHAPTERS_TRANSCRIPT_MAX_PER_MINUTE ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_MAX_PER_MINUTE ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_ANON_MAX_PER_MINUTE CHANNEL_ADD_BY_RSS_MATCH_MAX_PER_MINUTE CHANNEL_ADD_BY_RSS_MATCH_ANON_MAX_PER_MINUTE LEGACY_PODCAST_LOOKUP_MAX_PER_MINUTE LEGACY_PODCAST_LOOKUP_INSTALL_MAX_PER_MINUTE LEGACY_EPISODE_LOOKUP_MAX_PER_MINUTE LEGACY_EPISODE_LOOKUP_INSTALL_MAX_PER_MINUTE ACCOUNT_CHANNEL_SEEN_READ_MAX_PER_MINUTE STATS_TRACK_MAX_PER_MINUTE STATS_LISTEN_DAILY_STORED_CAP STATS_LISTEN_MIN_INTERVAL_SECONDS STATS_LISTEN_DAILY_POPULARITY_CAP STATS_OPEN_DAILY_CAP STATS_ALL_TIME_RECOUNT_DAYS STATS_FLAG_TOO_SOON_MINUTES STATS_FLAG_STORED_CAP_WITHIN_HOURS MQ_RSS_ON_DEMAND_MAX_PER_HOUR; do
	apply_override "$v" "${API_ENV_FILES[@]}"
done
# Shared OPML soft cap for API + workers (separate from HTTP enqueue 429 knobs).
apply_override "OPML_IMPORT_MAX_FEEDS_PER_HOUR" "${API_AND_WORKERS_ENV_FILES[@]}"
# PLAYLIST_TAG_MAX_PER_PLAYLIST: empty uses 5. Not copied to the website or the workers.
# PLAYLIST_TAG_NAME_MAX_LENGTH: empty uses 50. Not copied to the website or the workers. A character value above 50 is not written.
set_if_empty "$API_APP_ENV" "PLAYLIST_TAG_MAX_PER_PLAYLIST" "5"
set_if_empty "$API_INFRA_ENV" "PLAYLIST_TAG_MAX_PER_PLAYLIST" "5"
set_if_empty "$API_APP_ENV" "PLAYLIST_TAG_NAME_MAX_LENGTH" "50"
set_if_empty "$API_INFRA_ENV" "PLAYLIST_TAG_NAME_MAX_LENGTH" "50"

# From storage.env (workers image shrink + management-api object storage browser share the same bucket contract)
for v in BUCKET_PROVIDER BUCKET_ACCESS_KEY BUCKET_SECRET_KEY BUCKET_REGION BUCKET_NAME BUCKET_CDN_BASE_URL BUCKET_ENDPOINT BUCKET_FORCE_PATH_STYLE; do
	apply_override "$v" "${WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
done

# From notifications.env (VAPID keys filled manually by dev; not auto-generated)
for v in GOOGLE_FIREBASE_NOTIFICATIONS_ENABLED GOOGLE_FIREBASE_ADMIN_JSON_KEY_PATH WEBPUSH_ENABLED WEBPUSH_VAPID_SUBJECT WEBPUSH_VAPID_PUBLIC_KEY WEBPUSH_VAPID_PRIVATE_KEY; do
	apply_override "$v" "${API_ENV_FILES[@]}" "${WORKERS_ENV_FILES[@]}"
done
if [ -n "${WEBPUSH_VAPID_PUBLIC_KEY:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_WEBPUSH_VAPID_PUBLIC_KEY" "$WEBPUSH_VAPID_PUBLIC_KEY"
	done
fi

# From mailer.env + paypal.env
for v in MAILER_HOST MAILER_PORT MAILER_USERNAME MAILER_PASSWORD MAILER_FROM; do
	apply_override "$v" "${API_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
done
for v in BILLING_PAYPAL_ENABLED PAYPAL_CLIENT_ID PAYPAL_CLIENT_SECRET PAYPAL_ENVIRONMENT PAYPAL_WEBHOOK_ID; do
	apply_override "$v" "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
done
paypal_enabled="$(printf '%s' "${BILLING_PAYPAL_ENABLED:-}" | tr '[:upper:]' '[:lower:]')"
if [ -z "${BILLING_PAYPAL_ENABLED:-}" ]; then
	for file in "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "BILLING_PAYPAL_ENABLED" ""
	done
fi
if [ "$paypal_enabled" = "true" ] && [ -n "${PAYPAL_CLIENT_ID:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_PAYPAL_CLIENT_ID" "$PAYPAL_CLIENT_ID"
	done
else
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_PAYPAL_CLIENT_ID" ""
	done
fi

# From billing.env (API webhooks, workers reconcile, and management resync)
for v in BILLING_WEBHOOK_PUBLIC_BASE_URL BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS BILLING_SANDBOX_GRANT_ALL BILLING_ALLOW_TEST_ADAPTER BILLING_STRIKE_ENABLED STRIKE_API_KEY STRIKE_WEBHOOK_SECRET STRIKE_ENVIRONMENT; do
	apply_override "$v" "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
done
if [ -z "${BILLING_STRIKE_ENABLED:-}" ]; then
	for file in "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "BILLING_STRIKE_ENABLED" ""
	done
fi

# From billing-apple.env (Apple App Store Server API credentials)
for v in BILLING_APPLE_IAP_ENABLED APPLE_IAP_ISSUER_ID APPLE_IAP_KEY_ID APPLE_IAP_PRIVATE_KEY_PATH APPLE_IAP_BUNDLE_ID APPLE_IAP_APP_APPLE_ID APPLE_IAP_ENVIRONMENT; do
	apply_override "$v" "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
done
if [ -z "${BILLING_APPLE_IAP_ENABLED:-}" ]; then
	for file in "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "BILLING_APPLE_IAP_ENABLED" ""
	done
fi

# From billing-google-play.env (Google Play Developer API + RTDN credentials)
for v in BILLING_GOOGLE_PLAY_ENABLED GOOGLE_PLAY_PACKAGE_NAME GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH GOOGLE_PLAY_RTDN_PUSH_AUDIENCE GOOGLE_PLAY_RTDN_PUSH_SERVICE_ACCOUNT_EMAIL; do
	apply_override "$v" "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
done
if [ -z "${BILLING_GOOGLE_PLAY_ENABLED:-}" ]; then
	for file in "${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "BILLING_GOOGLE_PLAY_ENABLED" ""
	done
fi
if [ "$SANDBOX_MODE" -eq 1 ]; then
	sanitize_sandbox_file_backed_billing_adapter \
		"BILLING_APPLE_IAP_ENABLED" "APPLE_IAP_PRIVATE_KEY_PATH" "Apple IAP" \
		"${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
	sanitize_sandbox_file_backed_billing_adapter \
		"BILLING_GOOGLE_PLAY_ENABLED" "GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH" "Google Play" \
		"${API_AND_WORKERS_ENV_FILES[@]}" "${MANAGEMENT_API_ENV_FILES[@]}"
fi

# From socials.env (API/email template social links)
for v in SOCIAL_FACEBOOK_IMAGE_URL SOCIAL_FACEBOOK_PAGE_URL SOCIAL_GITHUB_IMAGE_URL SOCIAL_GITHUB_PAGE_URL SOCIAL_TWITTER_IMAGE_URL SOCIAL_TWITTER_PAGE_URL SOCIAL_REDDIT_IMAGE_URL SOCIAL_REDDIT_PAGE_URL; do
	apply_override "$v" "${API_ENV_FILES[@]}"
done

# From socials.env (web contact + social links)
for v in NEXT_PUBLIC_CONTACT_EMAIL NEXT_PUBLIC_SOCIAL_ACTIVITY_PUB NEXT_PUBLIC_SOCIAL_DISCORD NEXT_PUBLIC_SOCIAL_GITHUB NEXT_PUBLIC_SOCIAL_MATRIX NEXT_PUBLIC_SOCIAL_X; do
	apply_override "$v" "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"
done
# Same contact address, for the mobile error-log email action.
# EXPO_PUBLIC_CONTACT_EMAIL is the fallback when GET /config fails.
if [ -n "${NEXT_PUBLIC_CONTACT_EMAIL:-}" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_CONTACT_EMAIL" "$NEXT_PUBLIC_CONTACT_EMAIL"
fi
# Same social links the website footer uses. About on mobile reads these.
# An unset or invalid value keeps that link's built-in Podverse address.
if [ -n "${NEXT_PUBLIC_SOCIAL_GITHUB+set}" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_SOCIAL_GITHUB" "$NEXT_PUBLIC_SOCIAL_GITHUB"
fi
if [ -n "${NEXT_PUBLIC_SOCIAL_DISCORD+set}" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_SOCIAL_DISCORD" "$NEXT_PUBLIC_SOCIAL_DISCORD"
fi
if [ -n "${NEXT_PUBLIC_SOCIAL_ACTIVITY_PUB+set}" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_SOCIAL_ACTIVITY_PUB" "$NEXT_PUBLIC_SOCIAL_ACTIVITY_PUB"
fi
if [ -n "${NEXT_PUBLIC_SOCIAL_MATRIX+set}" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_SOCIAL_MATRIX" "$NEXT_PUBLIC_SOCIAL_MATRIX"
fi
if [ -n "${NEXT_PUBLIC_SOCIAL_X+set}" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_SOCIAL_X" "$NEXT_PUBLIC_SOCIAL_X"
fi

# From web-image.env (optional image proxy + Next.js image optimizer toggles for web sidecars)
for v in NEXT_PUBLIC_IMAGE_PROXY_ENABLED NEXT_PUBLIC_NEXT_IMAGE_OPTIMIZATION_ENABLED; do
	apply_override "$v" "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"
done

# From catalog.env: one value per setting for the API, workers, and web sidecars. A key the
# override defines is authoritative, so a blank value there restores the full site.
for v in CATALOG_MUSIC_DISABLED CATALOG_ADD_BY_RSS_DISABLED CATALOG_PODCAST_INDEX_ID_ALLOWLIST; do
	if [ -n "${!v+set}" ]; then
		for file in "${API_AND_WORKERS_ENV_FILES[@]}"; do
			upsert_var "$file" "$v" "${!v}"
		done
		for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
			upsert_var "$file" "NEXT_PUBLIC_$v" "${!v}"
		done
	fi
done

# From brand.env: api/web = BRAND_NAME; mgmt api/mgmt web = MANAGEMENT_BRAND_NAME. Do not set NEXT_PUBLIC_BRAND_NAME in overrides.
apply_override "BRAND_NAME" "${API_AND_WORKERS_ENV_FILES[@]}"

# Website NEXT_PUBLIC_BRAND_NAME copies are the fallback when GET /config fails.
if [ -n "${BRAND_NAME:-}" ]; then
	upsert_var "$API_APP_ENV" "USER_AGENT" "${BRAND_NAME} Bot Local/API/5"
	upsert_var "$API_INFRA_ENV" "USER_AGENT" "${BRAND_NAME} Bot Local/API/5"
	upsert_var "$WORKERS_APP_ENV" "USER_AGENT" "${BRAND_NAME} Bot Local/Workers/5"
	upsert_var "$WORKERS_INFRA_ENV" "USER_AGENT" "${BRAND_NAME} Bot Local/Workers/5"
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_BRAND_NAME" "$BRAND_NAME"
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_PROXY_USER_AGENT" "${BRAND_NAME} Bot Local/Web-API/5"
	done
fi
if [ -n "${MANAGEMENT_BRAND_NAME:-}" ]; then
	upsert_var "$MANAGEMENT_API_APP_ENV" "BRAND_NAME" "$MANAGEMENT_BRAND_NAME"
	upsert_var "$MANAGEMENT_API_INFRA_ENV" "BRAND_NAME" "$MANAGEMENT_BRAND_NAME"
	upsert_var "$MANAGEMENT_API_APP_ENV" "USER_AGENT" "${MANAGEMENT_BRAND_NAME} Bot Local/Management-API/5"
	upsert_var "$MANAGEMENT_API_INFRA_ENV" "USER_AGENT" "${MANAGEMENT_BRAND_NAME} Bot Local/Management-API/5"
	for file in "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_NAME" "$MANAGEMENT_BRAND_NAME"
	done
fi

# From brand.env: BRAND_DOMAIN -> NEXT_PUBLIC_BRAND_DOMAIN for web and management-web sidecars.
# The mobile share host is the website this environment serves, not the public brand host.
if [ -n "${BRAND_DOMAIN:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_DOMAIN" "$BRAND_DOMAIN"
	done
fi

web_protocol="$(get_var "$API_APP_ENV" "WEB_PROTOCOL")"
web_domain="$(get_var "$API_APP_ENV" "WEB_DOMAIN")"
web_protocol="${web_protocol%:}"
web_domain="${web_domain%/}"
if [ -n "$web_protocol" ] && [ -n "$web_domain" ]; then
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_MOBILE_WEB_BASE_URL" "${web_protocol}://${web_domain}"
fi

# From brand.env: BRAND_LOGO_DARK/LIGHT -> NEXT_PUBLIC_BRAND_LOGO_DARK/LIGHT for web sidecars.
if [ -n "${BRAND_LOGO_DARK:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_LOGO_DARK" "$BRAND_LOGO_DARK"
	done
fi
if [ -n "${BRAND_LOGO_LIGHT:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_LOGO_LIGHT" "$BRAND_LOGO_LIGHT"
	done
fi

# From brand.env: square brand marks -> NEXT_PUBLIC_BRAND_LOGO_SQUARE* for web sidecars.
if [ -n "${BRAND_LOGO_SQUARE:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_LOGO_SQUARE" "$BRAND_LOGO_SQUARE"
	done
fi
if [ -n "${BRAND_LOGO_SQUARE_100X100:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_LOGO_SQUARE_100X100" "$BRAND_LOGO_SQUARE_100X100"
	done
fi

# From brand.env: primary brand accent and 3:1 brand banner URL (API, etc.)
apply_override "BRAND_COLOR_PRIMARY" "${API_ENV_FILES[@]}"
apply_override "BRAND_BANNER_IMAGE_3X1_URL" "${API_ENV_FILES[@]}"

# From legal.env: registered legal name and address (API)
for v in LEGAL_NAME LEGAL_ADDRESS TERMS_OF_SERVICE_VERSION TERMS_OF_SERVICE_CONTENT_DIR CONTACT_EMAIL STATS_TRACK_EVENT_RETENTION_DAYS TASTE_PROFILE_AGREEMENT_VERSION TASTE_PROFILE_AGREEMENT_CONTENT_DIR VALUE_FOR_VALUE_AGREEMENT_VERSION VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR; do
	apply_override "$v" "${API_ENV_FILES[@]}"
done

# The local user-content seed accepts this version. It must match the API.
apply_override "TASTE_PROFILE_AGREEMENT_VERSION" "${WORKERS_ENV_FILES[@]}"

# Website copies of the legal name, the terms version, the taste-profile version, and the value-for-value version are the fallback when GET /config fails.
if [ -n "${LEGAL_NAME:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_LEGAL_NAME" "$LEGAL_NAME"
	done
fi

if [ -n "${TERMS_OF_SERVICE_VERSION:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_TERMS_OF_SERVICE_VERSION" "$TERMS_OF_SERVICE_VERSION"
	done
fi

if [ -n "${TASTE_PROFILE_AGREEMENT_VERSION:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_TASTE_PROFILE_AGREEMENT_VERSION" "$TASTE_PROFILE_AGREEMENT_VERSION"
	done
fi

if [ -n "${VALUE_FOR_VALUE_AGREEMENT_VERSION:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION" "$VALUE_FOR_VALUE_AGREEMENT_VERSION"
	done
fi

# Retention windows (all worker-side; see apps/workers/ENV.md)
for v in STATS_TRACK_EVENT_RETENTION_DAYS NOTIFICATION_RETENTION_DAYS SCHEDULED_JOB_RETENTION_DAYS ON_DEMAND_PARSER_EVENT_RETENTION_DAYS; do
	apply_override "$v" "${WORKERS_ENV_FILES[@]}"
done

# The website reads stats retention from GET /config. This copy is the fallback when that request fails.
if [ -n "${STATS_TRACK_EVENT_RETENTION_DAYS:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		[ -f "$file" ] && upsert_var "$file" "NEXT_PUBLIC_STATS_TRACK_EVENT_RETENTION_DAYS" "$STATS_TRACK_EVENT_RETENTION_DAYS"
	done
fi

# When brand UI theme tint is not set, align with BRAND_COLOR_PRIMARY (set NEXT_PUBLIC_BRAND_THEME_COLOR in brand.env to override)
if [ -n "${BRAND_COLOR_PRIMARY:-}" ] && [ -z "${NEXT_PUBLIC_BRAND_THEME_COLOR:-}" ]; then
	NEXT_PUBLIC_BRAND_THEME_COLOR="$BRAND_COLOR_PRIMARY"
fi

# From brand.env: app icons, theme, document-head icons (path-absolute = public/favicon/; override with https://…)
for v in NEXT_PUBLIC_BRAND_APP_ICON_192_URL NEXT_PUBLIC_BRAND_APP_ICON_512_URL NEXT_PUBLIC_BRAND_THEME_COLOR NEXT_PUBLIC_BRAND_FAVICON_ICO_URL NEXT_PUBLIC_BRAND_FAVICON_SVG_URL NEXT_PUBLIC_BRAND_FAVICON_PNG_96_URL NEXT_PUBLIC_BRAND_APPLE_TOUCH_ICON_URL; do
	apply_override "$v" "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"
done

# From brand.env: app/shell background -> NEXT_PUBLIC_BRAND_BACKGROUND_COLOR in sidecar
if [ -n "${BRAND_BACKGROUND_COLOR:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_BRAND_BACKGROUND_COLOR" "$BRAND_BACKGROUND_COLOR"
	done
fi

# From locale.env: one place for DEFAULT_LOCALE and SUPPORTED_LOCALES; setup applies to web and management-web (NEXT_PUBLIC_FEATURES_*).
if [ -n "${DEFAULT_LOCALE:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE" "$DEFAULT_LOCALE"
	done
fi
if [ -n "${SUPPORTED_LOCALES:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES" "$SUPPORTED_LOCALES"
	done
fi

# From theme.env: default and supported UI themes; applies to web and management-web sidecars (NEXT_PUBLIC_*).
if [ -n "${DEFAULT_UI_THEME:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_DEFAULT_THEME" "$DEFAULT_UI_THEME"
	done
fi
if [ -n "${SUPPORTED_UI_THEMES:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_SUPPORTED_THEMES" "$SUPPORTED_UI_THEMES"
	done
fi
if [ -n "${CUSTOM_THEMES_URL:-}" ]; then
	for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}" "${MANAGEMENT_WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
		upsert_var "$file" "NEXT_PUBLIC_CUSTOM_THEMES_URL" "$CUSTOM_THEMES_URL"
	done
fi

# From metaboost.env
for v in NEXT_PUBLIC_APP_VALUE_METABOOST_STANDARD NEXT_PUBLIC_APP_VALUE_METABOOST_NODE; do
	apply_override "$v" "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"
done
for v in METABOOST_SIGNING_KEY_PEM METABOOST_APP_ASSERTION_ISS; do
	apply_override "$v" "${API_ENV_FILES[@]}"
done

# From value-for-value.env
# Unset leaves a Boost rail on. 0 turns that rail off.
for v in NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_NAME NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_ADDRESS NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_KEY NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_VALUE NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_NAME NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_ADDRESS; do
	apply_override "$v" "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"
done
for file in "${WEB_ENV_FILES_APP_AND_SIDECAR[@]}"; do
	upsert_var "$file" "NEXT_PUBLIC_BOOST_LIGHTNING_ENABLED" "${BOOST_LIGHTNING_ENABLED:-}"
	upsert_var "$file" "NEXT_PUBLIC_BOOST_PAYPAL_ENABLED" "${BOOST_PAYPAL_ENABLED:-}"
	upsert_var "$file" "NEXT_PUBLIC_BOOST_PATREON_ENABLED" "${BOOST_PATREON_ENABLED:-}"
	upsert_var "$file" "NEXT_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED" "${BOOST_BUYMEACOFFEE_ENABLED:-}"
	upsert_var "$file" "NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT" "${LOCAL_BOOST_SKIP_PAYMENT:-}"
done
upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_BOOST_LIGHTNING_ENABLED" "${BOOST_LIGHTNING_ENABLED:-}"
upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_BOOST_PAYPAL_ENABLED" "${BOOST_PAYPAL_ENABLED:-}"
upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_BOOST_PATREON_ENABLED" "${BOOST_PATREON_ENABLED:-}"
upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED" "${BOOST_BUYMEACOFFEE_ENABLED:-}"
upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT" "${LOCAL_BOOST_SKIP_PAYMENT:-}"
upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_NWC_RELAY_URL" "${EXPO_PUBLIC_NWC_RELAY_URL:-}"

# Docker-only: infra env used by Compose gets production NODE_ENV and service-name URLs.
# Run after all overrides so infra files always get these values when used by Compose.
upsert_var "$API_INFRA_ENV" "NODE_ENV" "production"
upsert_var "$WORKERS_INFRA_ENV" "NODE_ENV" "production"
upsert_var "$MANAGEMENT_API_INFRA_ENV" "NODE_ENV" "production"
# Web and management-web (Next.js) main container: RUNTIME_CONFIG_URL (Docker service names
# on host Compose; same-container localhost slot URLs in sandbox mode, refreshed below).
if [ "$SANDBOX_MODE" -eq 1 ]; then
	upsert_var "$WEB_INFRA_ENV" "RUNTIME_CONFIG_URL" "http://localhost:${WEB_SIDECAR_PORT:-3001}"
	upsert_var "$MANAGEMENT_WEB_INFRA_ENV" "RUNTIME_CONFIG_URL" "http://localhost:${MANAGEMENT_WEB_SIDECAR_PORT:-3101}"
	upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
	upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_PORT" "${API_PORT:-3000}"
	upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
	upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_PORT" "${MANAGEMENT_API_PORT:-3100}"
else
	upsert_var "$WEB_INFRA_ENV" "RUNTIME_CONFIG_URL" "http://podverse_local_web_runtime_config:3001"
	upsert_var "$MANAGEMENT_WEB_INFRA_ENV" "RUNTIME_CONFIG_URL" "http://podverse_local_management_web_runtime_config:3101"
	upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_HOST" "podverse_local_api"
	upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_PORT" "3000"
	upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_HOST" "podverse_local_management_api"
	upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_PORT" "3100"
fi

# App sidecar .env is for npm run dev only; use localhost, never Docker container names.
[ -f "$WEB_APP_SIDECAR_ENV" ] && upsert_var "$WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
[ -f "$MANAGEMENT_WEB_APP_SIDECAR_ENV" ] && upsert_var "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"

# .env.local: RUNTIME_CONFIG_URL plus Observability/Extensions from sidecar env catalog.
eval "$SLOT_ENV_SHELL"
write_next_app_env_local "http://localhost:${WEB_SIDECAR_PORT:-3001}" "$WEB_APP_SIDECAR_ENV" "$WEB_APP_ENV"
write_next_app_env_local "http://localhost:${MANAGEMENT_WEB_SIDECAR_PORT:-3101}" "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "$MANAGEMENT_WEB_APP_ENV"

# Always record KEYVALDB_DB and web dev ports on host app envs; for linked worktrees (slot > 0)
# also overlay slot-isolated DB names and host ports so parallel worktrees never collide.
upsert_var "$API_APP_ENV" "KEYVALDB_DB" "${KEYVALDB_DB:-0}"
upsert_var "$WORKERS_APP_ENV" "KEYVALDB_DB" "${KEYVALDB_DB:-0}"
upsert_var "$MANAGEMENT_API_APP_ENV" "KEYVALDB_DB" "${KEYVALDB_DB:-0}"
upsert_var "$WEB_APP_ENV" "WEB_PORT" "${WEB_PORT:-3002}"
upsert_var "$WEB_APP_SIDECAR_ENV" "WEB_SIDECAR_PORT" "${WEB_SIDECAR_PORT:-3001}"
upsert_var "$MANAGEMENT_WEB_APP_ENV" "MANAGEMENT_WEB_PORT" "${MANAGEMENT_WEB_PORT:-3102}"
upsert_var "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "MANAGEMENT_WEB_SIDECAR_PORT" "${MANAGEMENT_WEB_SIDECAR_PORT:-3101}"

if [ "${WORKTREE_SLOT:-0}" != "0" ] || [ "$SANDBOX_MODE" -eq 1 ]; then
	upsert_var "$API_APP_ENV" "DB_APP_NAME" "$DB_APP_NAME"
	upsert_var "$API_APP_ENV" "API_PORT" "$API_PORT"
	upsert_var "$API_APP_ENV" "API_PUBLIC_BASE_URL" "http://localhost:${API_PORT}"
	upsert_var "$API_APP_ENV" "API_ALLOWED_CORS_ORIGINS" "http://localhost:${WEB_PORT}"
	upsert_var "$API_APP_ENV" "COOKIE_DOMAIN" "localhost"
	upsert_var "$API_APP_ENV" "WEB_DOMAIN" "localhost:${WEB_PORT}"
	upsert_var "$API_APP_ENV" "WEB_ICON_IMAGE_PATH" "http://localhost:${WEB_PORT}/favicon/web-app-manifest-192x192.png"
	upsert_var "$WORKERS_APP_ENV" "DB_APP_NAME" "$DB_APP_NAME"
	upsert_var "$WORKERS_APP_ENV" "WEB_DOMAIN" "localhost:${WEB_PORT}"
	upsert_var "$WORKERS_APP_ENV" "WEB_ICON_IMAGE_PATH" "http://localhost:${WEB_PORT}/favicon/web-app-manifest-192x192.png"
	upsert_var "$MANAGEMENT_API_APP_ENV" "DB_APP_NAME" "$DB_APP_NAME"
	upsert_var "$MANAGEMENT_API_APP_ENV" "DB_MANAGEMENT_NAME" "$DB_MANAGEMENT_NAME"
	upsert_var "$MANAGEMENT_API_APP_ENV" "API_PORT" "$MANAGEMENT_API_PORT"
	upsert_var "$MANAGEMENT_API_APP_ENV" "API_ALLOWED_CORS_ORIGINS" "http://localhost:${MANAGEMENT_WEB_PORT}"
	upsert_var "$MANAGEMENT_API_APP_ENV" "COOKIE_DOMAIN" "localhost"
	upsert_var "$MANAGEMENT_API_APP_ENV" "APP_WEB_DOMAIN" "localhost:${WEB_PORT}"
	upsert_var "$MANAGEMENT_API_APP_ENV" "MANAGEMENT_WEB_DOMAIN" "localhost:${MANAGEMENT_WEB_PORT}"
	upsert_var "$WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
	upsert_var "$WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_API_HOST" "localhost"
	upsert_var "$WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_API_PORT" "$API_PORT"
	upsert_var "$WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_SSR_API_PORT" "$API_PORT"
	upsert_var "$WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_WEB_DOMAIN" "localhost:${WEB_PORT}"
	upsert_var "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
	upsert_var "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_API_HOST" "localhost"
	upsert_var "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_API_PORT" "$MANAGEMENT_API_PORT"
	upsert_var "$MANAGEMENT_WEB_APP_SIDECAR_ENV" "NEXT_PUBLIC_SSR_API_PORT" "$MANAGEMENT_API_PORT"
	upsert_var "$MCP_APP_ENV" "MCP_HTTP_HOST" "0.0.0.0"
	upsert_var "$MCP_APP_ENV" "MCP_HTTP_PORT" "$MCP_HTTP_PORT"
	upsert_var "$MCP_APP_ENV" "PODVERSE_API_BASE_URL" "http://localhost:${API_PORT}/api/v2"
	upsert_var "$MCP_APP_ENV" "OPENAPI_URL" "http://localhost:${API_PORT}/api/v2/docs.yaml"

	local_api_base="${LOCAL_API_PROTOCOL_EFFECTIVE}://${LOCAL_API_HOST_EFFECTIVE}:${API_PORT}${LOCAL_API_BASE_PATH}"
	local_api_android_host="$LOCAL_API_HOST_EFFECTIVE"
	case "$LOCAL_API_HOST_EFFECTIVE" in
	localhost | 127.0.0.1) local_api_android_host="10.0.2.2" ;;
	esac
	local_api_android_base="${LOCAL_API_PROTOCOL_EFFECTIVE}://${local_api_android_host}:${API_PORT}${LOCAL_API_BASE_PATH}"
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS" "$local_api_base"
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID" "$local_api_android_base"
	upsert_var "$MOBILE_APP_ENV" "EXPO_PUBLIC_MOBILE_WEB_BASE_URL" "${web_protocol:-http}://localhost:${WEB_PORT}"

	if [ "$SANDBOX_MODE" -eq 1 ]; then
		for file in "$API_INFRA_ENV" "$WORKERS_INFRA_ENV"; do
			upsert_var "$file" "WEB_DOMAIN" "localhost:${WEB_PORT}"
			upsert_var "$file" "WEB_ICON_IMAGE_PATH" "http://localhost:${WEB_PORT}/favicon/web-app-manifest-192x192.png"
		done
		upsert_var "$API_INFRA_ENV" "API_PORT" "$API_PORT"
		upsert_var "$API_INFRA_ENV" "API_PUBLIC_BASE_URL" "http://localhost:${API_PORT}"
		upsert_var "$API_INFRA_ENV" "API_ALLOWED_CORS_ORIGINS" "http://localhost:${WEB_PORT}"
		upsert_var "$API_INFRA_ENV" "COOKIE_DOMAIN" "localhost"
		upsert_var "$MANAGEMENT_API_INFRA_ENV" "API_PORT" "$MANAGEMENT_API_PORT"
		upsert_var "$MANAGEMENT_API_INFRA_ENV" "API_ALLOWED_CORS_ORIGINS" "http://localhost:${MANAGEMENT_WEB_PORT}"
		upsert_var "$MANAGEMENT_API_INFRA_ENV" "COOKIE_DOMAIN" "localhost"
		upsert_var "$MANAGEMENT_API_INFRA_ENV" "APP_WEB_DOMAIN" "localhost:${WEB_PORT}"
		upsert_var "$MANAGEMENT_API_INFRA_ENV" "MANAGEMENT_WEB_DOMAIN" "localhost:${MANAGEMENT_WEB_PORT}"
		upsert_var "$WEB_INFRA_ENV" "RUNTIME_CONFIG_URL" "http://localhost:${WEB_SIDECAR_PORT:-3001}"
		upsert_var "$MANAGEMENT_WEB_INFRA_ENV" "RUNTIME_CONFIG_URL" "http://localhost:${MANAGEMENT_WEB_SIDECAR_PORT:-3101}"
		upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
		upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_PORT" "$API_PORT"
		upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_API_HOST" "localhost"
		upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_API_PORT" "$API_PORT"
		upsert_var "$WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_WEB_DOMAIN" "localhost:${WEB_PORT}"
		upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_HOST" "localhost"
		upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_SSR_API_PORT" "$MANAGEMENT_API_PORT"
		upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_API_HOST" "localhost"
		upsert_var "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "NEXT_PUBLIC_API_PORT" "$MANAGEMENT_API_PORT"
	fi
fi

sync_main_next_env_from_sidecar_catalog "$WEB_SIDECAR_INFRA_ENV" "$WEB_INFRA_ENV"
sync_main_next_env_from_sidecar_catalog "$MANAGEMENT_WEB_SIDECAR_INFRA_ENV" "$MANAGEMENT_WEB_INFRA_ENV"

bash "$SCRIPT_DIR/persist-local-secrets.sh"

echo "Applied local env values from generated defaults and overrides (worktree slot ${WORKTREE_SLOT:-0})."
