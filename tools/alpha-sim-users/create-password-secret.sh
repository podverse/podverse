#!/usr/bin/env bash
# Store ALPHA_SIM_PASSWORD on the alpha-sim-users Secret.
# Run from the repo root: bash tools/alpha-sim-users/create-password-secret.sh
# The password is read from the terminal and is not a script argument.
set -euo pipefail

namespace="${1:-podverse-alpha}"

read_secret() {
  local label="$1"
  local value=""
  read -r -s -p "${label}" value
  printf '\n'
  printf '%s' "${value}"
}

password="$(read_secret 'ALPHA_SIM_PASSWORD: ')"
confirm="$(read_secret 'Repeat ALPHA_SIM_PASSWORD: ')"

if [[ "${password}" != "${confirm}" ]]; then
  printf '%s\n' 'The two entries did not match.' >&2
  exit 1
fi

if [[ "${#password}" -lt 8 ]]; then
  printf '%s\n' 'The password must be at least 8 characters.' >&2
  exit 1
fi

if [[ "${password}" =~ ^[a-z]+$ ]]; then
  printf '%s\n' 'The password must include one character that is not a lowercase letter.' >&2
  exit 1
fi

tmp="$(mktemp)"
chmod 600 "${tmp}"
trap 'rm -f "${tmp}"' EXIT
printf '%s' "${password}" >"${tmp}"
unset password confirm

kubectl create secret generic alpha-sim-users \
  --namespace "${namespace}" \
  --from-file="ALPHA_SIM_PASSWORD=${tmp}" \
  --dry-run=client -o yaml | kubectl apply -f -

printf '%s\n' "Updated secret alpha-sim-users in ${namespace}. The value was not printed."
