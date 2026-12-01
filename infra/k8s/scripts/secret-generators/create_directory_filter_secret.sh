#!/usr/bin/env bash
# VERSION: 1
# Filename: create_directory_filter_secret.sh
# Helper to create the encrypted directory filter engine secret.
# One value is written to MEILI_MASTER_KEY and DIRECTORY_FILTER_API_KEY.

set -euo pipefail

# ------------------------------------------------------------------
# CONFIGURATION
# ------------------------------------------------------------------
AUTO_GEN=false
OUTPUT_FILE_OVERRIDE=""

# Parse flags
while [[ $# -gt 0 ]]; do
	case "${1}" in
	--auto-gen)
		AUTO_GEN=true
		shift
		;;
	--output-file)
		OUTPUT_FILE_OVERRIDE="${2:?--output-file requires a value}"
		shift 2
		;;
	*)
		break
		;;
	esac
done

# 64 hex characters (32 bytes). Production mode requires at least 16 bytes.
generate_password() {
	openssl rand -hex 32 | tr -d '\n'
}

echo "Running create_directory_filter_secret.sh"

# ENVIRONMENT INPUT
if [ "$AUTO_GEN" = true ]; then
	ENVIRONMENT="${1:-alpha}"
	echo "Auto-generating with environment: $ENVIRONMENT"
else
	read -r -p "Enter environment [alpha]: " ENVIRONMENT
fi
ENVIRONMENT="${ENVIRONMENT:-alpha}"

# Secret referenced by the directory filter StatefulSet.
SECRET_NAME="podverse-directory-filter-opaque"
NAMESPACE="podverse-${ENVIRONMENT}"
OUTPUT_FILE="./secrets/podverse-${ENVIRONMENT}-directory-filter-opaque.enc.yaml"

# Allow orchestrator to override output path
if [ -n "$OUTPUT_FILE_OVERRIDE" ]; then
	OUTPUT_FILE="$OUTPUT_FILE_OVERRIDE"
fi

# ------------------------------------------------------------------
# INPUTS
# ------------------------------------------------------------------
if [ "$AUTO_GEN" = true ]; then
	echo "Auto-generating secrets..."
	MEILI_MASTER_KEY=$(generate_password)
	echo "  MEILI_MASTER_KEY: [generated]"
	echo "  DIRECTORY_FILTER_API_KEY: [same value]"
else
	echo ""
	echo "--- SENSITIVE INPUTS ---"
	read -r -s -p "Enter Directory Filter Master Key: " MEILI_MASTER_KEY
	echo ""
	if [ -z "$MEILI_MASTER_KEY" ]; then
		echo "Error: Master key required."
		exit 1
	fi
	if [ "${#MEILI_MASTER_KEY}" -lt 16 ]; then
		echo "Error: Master key must be at least 16 characters."
		exit 1
	fi
fi

# --- GENERATION ---
mkdir -p "$(dirname "$OUTPUT_FILE")"
echo "Generating and encrypting secret..."

TMP_FILE_BASE="$(mktemp -t "${SECRET_NAME}.XXXXXX")"
TMP_FILE="${TMP_FILE_BASE}.yaml"
mv "$TMP_FILE_BASE" "$TMP_FILE"

kubectl create secret generic "${SECRET_NAME}" \
	--namespace "${NAMESPACE}" \
	--from-literal=MEILI_MASTER_KEY="${MEILI_MASTER_KEY}" \
	--from-literal=DIRECTORY_FILTER_API_KEY="${MEILI_MASTER_KEY}" \
	--dry-run=client -o yaml >"$TMP_FILE"

sops --encrypt --encrypted-regex '^(data|stringData)$' \
	--input-type=yaml "$TMP_FILE" >"${OUTPUT_FILE}"

rm -f "$TMP_FILE"

echo "----------------------------------------------------"
echo "SUCCESS: Encrypted secret created at ${OUTPUT_FILE}"
echo "----------------------------------------------------"
echo "You can verify the values (if you have the key) by running:"
echo "sops -d ${OUTPUT_FILE}"
echo ""
echo "You can apply the values (if you have the key) by running:"
echo "sops -d ${OUTPUT_FILE} | kubectl apply -f -"
