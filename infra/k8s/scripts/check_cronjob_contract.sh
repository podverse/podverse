#!/usr/bin/env bash
# Every base CronJob has a podverse-schedule label, an active deadline, and a concurrency policy.
# Every Podverse image under base/cron is named in the alpha cron overlay images list.
# A base/cron workers image includes wait-postgres and wait-app-migrations.
# A base/cron management-api image includes wait-postgres and wait-management-migrations.
# CronJob names that match a cron base patch take those init containers from the patch.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
TARGET_DIR="${1:-$ROOT/infra/k8s/base}"

if [[ ! -d "$TARGET_DIR" ]]; then
  echo "ERROR: target directory not found: $TARGET_DIR" >&2
  exit 1
fi

if ! command -v yq >/dev/null 2>&1; then
  echo "ERROR: yq is required" >&2
  exit 1
fi

if ! command -v jq >/dev/null 2>&1; then
  echo "ERROR: jq is required" >&2
  exit 1
fi

# Nix ships kislyuk yq (a jq wrapper). GitHub-hosted runners ship mikefarah yq v4.
# Both accept this filter; only the output flags differ.
yq_help="$(yq --help 2>&1 || true)"
if [[ "$yq_help" == *"mikefarah/yq"* ]]; then
  YQ_FLAVOR="mikefarah"
elif [[ "$yq_help" == *"kislyuk/yq"* ]]; then
  YQ_FLAVOR="kislyuk"
else
  echo "ERROR: unrecognized yq. Need mikefarah yq v4 or kislyuk yq." >&2
  exit 1
fi

read_cronjobs() {
  local file="$1"
  # kislyuk yq is jq: objects have type "object". mikefarah yq reports "!!map".
  local kind_select='select(type == "object" and .kind == "CronJob")'
  if [[ "$YQ_FLAVOR" == "mikefarah" ]]; then
    kind_select='select(type == "!!map" and .kind == "CronJob")'
  fi
  local filter="$kind_select | {
      \"name\": .metadata.name,
      \"schedule\": .metadata.labels[\"podverse-schedule\"],
      \"suspend\": .spec.suspend,
      \"deadline\": .spec.jobTemplate.spec.activeDeadlineSeconds,
      \"concurrency\": .spec.concurrencyPolicy,
      \"image\": .spec.jobTemplate.spec.template.spec.containers[0].image,
      \"inits\": ((.spec.jobTemplate.spec.template.spec.initContainers // []) | map(.name))
    }"
  if [[ "$YQ_FLAVOR" == "mikefarah" ]]; then
    yq -o=json -I=0 "$filter" "$file"
  else
    yq -c "$filter" "$file"
  fi
}

yaml_to_json() {
  local file="$1"
  if [[ "$YQ_FLAVOR" == "mikefarah" ]]; then
    yq -o=json -I=0 '.' "$file"
  else
    yq -c '.' "$file"
  fi
}

# Patches own initContainers for the CronJob names they target. Each entry is
# {regex, apply, inits}. apply is true when the patch sets that list.
schema_wait_patches='[]'

load_schema_wait_patches() {
  local kust="$ROOT/infra/k8s/base/cron/kustomization.yaml"
  if [[ ! -f "$kust" ]]; then
    return 0
  fi
  local kust_json targets target relpath regex patchfile patch_json entry
  kust_json="$(yaml_to_json "$kust")" || return 1
  targets="$(jq -c '.patches // [] | .[] | select(.target.kind == "CronJob" and (.target.name | type == "string")) | {name: .target.name, path: .path}' <<<"$kust_json")" || return 1
  schema_wait_patches='[]'
  while IFS= read -r target; do
    if [[ -z "$target" ]]; then
      continue
    fi
    relpath="$(jq -r '.path' <<<"$target")"
    regex="$(jq -r '.name' <<<"$target")"
    if [[ "$relpath" == /* ]]; then
      patchfile="$relpath"
    else
      patchfile="$ROOT/infra/k8s/base/cron/$relpath"
    fi
    if [[ ! -f "$patchfile" ]]; then
      echo "ERROR: cron schema-wait patch not found: $patchfile" >&2
      return 1
    fi
    patch_json="$(yaml_to_json "$patchfile")" || return 1
    entry="$(jq -c --arg regex "$regex" '
      [ .[] | select(.op == "add" and .path == "/spec/jobTemplate/spec/template/spec/initContainers") ] as $ops
      | if ($ops | length) == 0 then
          {regex: $regex, apply: false, inits: []}
        else
          {regex: $regex, apply: true, inits: [ $ops[-1].value[]? | .name | select(type == "string") ]}
        end
    ' <<<"$patch_json")" || return 1
    schema_wait_patches="$(jq -c --argjson entry "$entry" '. + [$entry]' <<<"$schema_wait_patches")" || return 1
  done <<<"$targets"
  return 0
}

load_schema_wait_patches

files=()
while IFS= read -r -d '' file; do
  files+=("$file")
done < <(find "$TARGET_DIR" -type f \( -name '*.yaml' -o -name '*.yml' \) -print0)

errors=0
count=0

for file in "${files[@]}"; do
  rel="$file"
  if [[ "$file" == "$ROOT/"* ]]; then
    rel="${file#"$ROOT"/}"
  fi

  if ! json="$(read_cronjobs "$file")"; then
    echo "ERROR: $rel: failed to parse YAML" >&2
    exit 1
  fi

  if [[ -z "$json" ]]; then
    continue
  fi

  while IFS= read -r obj; do
    if [[ -z "$obj" || "$obj" == "null" ]]; then
      continue
    fi
    count=$((count + 1))

    name="$(jq -r '.name // "<unnamed>"' <<<"$obj")"
    schedule="$(jq -r 'if .schedule == null then "" else .schedule end' <<<"$obj")"
    suspend="$(jq -r 'if .suspend == null then "" else (.suspend | tostring) end' <<<"$obj")"
    deadline="$(jq -r 'if .deadline == null then "" else (.deadline | tostring) end' <<<"$obj")"
    concurrency="$(jq -r 'if .concurrency == null then "" else .concurrency end' <<<"$obj")"

    if [[ "$schedule" != "scheduled" && "$schedule" != "manual" ]]; then
      echo "ERROR: $rel ($name): metadata.labels.podverse-schedule must be \"scheduled\" or \"manual\"" >&2
      errors=$((errors + 1))
    fi
    if [[ "$schedule" == "manual" && "$suspend" != "true" ]]; then
      echo "ERROR: $rel ($name): podverse-schedule manual requires spec.suspend true" >&2
      errors=$((errors + 1))
    fi
    if [[ "$schedule" == "scheduled" && "$suspend" == "true" ]]; then
      echo "ERROR: $rel ($name): podverse-schedule scheduled must not set spec.suspend true" >&2
      errors=$((errors + 1))
    fi
    if [[ -z "$deadline" ]]; then
      echo "ERROR: $rel ($name): spec.jobTemplate.spec.activeDeadlineSeconds is missing" >&2
      errors=$((errors + 1))
    fi
    if [[ -z "$concurrency" ]]; then
      echo "ERROR: $rel ($name): spec.concurrencyPolicy is missing" >&2
      errors=$((errors + 1))
    fi

    # Ops CronJobs stay on the checks above. base/cron workers and management-api
    # images must wait for the matching schema. A patch target supplies the names.
    if [[ "$rel" == infra/k8s/base/cron/* ]]; then
      container_image="$(jq -r 'if .image == null then "" else .image end' <<<"$obj")"
      file_inits="$(jq -c 'if (.inits | type) == "array" then .inits else [] end' <<<"$obj")"
      effective_inits="$(jq -n -c \
        --arg name "$name" \
        --argjson patches "$schema_wait_patches" \
        --argjson file "$file_inits" '
          reduce ($patches[] | select(.regex as $re | $name | test($re)) | select(.apply)) as $p
            ($file; $p.inits)
        ')"
      if [[ "$container_image" == "ghcr.io/podverse/podverse/workers" ]]; then
        if ! jq -n -e --argjson inits "$effective_inits" '
          ($inits | index("wait-postgres")) != null and ($inits | index("wait-app-migrations")) != null
        ' >/dev/null; then
          echo "ERROR: $rel ($name): workers image omits init container wait-postgres or wait-app-migrations" >&2
          errors=$((errors + 1))
        fi
      fi
      if [[ "$container_image" == "ghcr.io/podverse/podverse/management-api" ]]; then
        if ! jq -n -e --argjson inits "$effective_inits" '
          ($inits | index("wait-postgres")) != null and ($inits | index("wait-management-migrations")) != null
        ' >/dev/null; then
          echo "ERROR: $rel ($name): management-api image omits init container wait-postgres or wait-management-migrations" >&2
          errors=$((errors + 1))
        fi
      fi
    fi
  done <<<"$json"
done

if [[ "$count" -eq 0 ]]; then
  echo "ERROR: no CronJob manifests found under $TARGET_DIR" >&2
  exit 1
fi

# Podverse images in base/cron must be pinned by the alpha cron overlay. Checked against the
# repo overlay even when TARGET_DIR is narrowed, so a missing pin still fails CI.
CRON_DIR="$ROOT/infra/k8s/base/cron"
OVERLAY="$ROOT/infra/k8s/alpha/cron/kustomization.yaml"

if [[ ! -d "$CRON_DIR" ]]; then
  echo "ERROR: cron directory not found: $CRON_DIR" >&2
  exit 1
fi
if [[ ! -f "$OVERLAY" ]]; then
  echo "ERROR: alpha cron overlay not found: $OVERLAY" >&2
  exit 1
fi

read_overlay_image_names() {
  if [[ "$YQ_FLAVOR" == "mikefarah" ]]; then
    yq -o=json -I=0 '.images[].name' "$OVERLAY"
  else
    yq -r '.images[].name' "$OVERLAY"
  fi
}

if ! overlay_names="$(read_overlay_image_names)"; then
  echo "ERROR: failed to read images from $OVERLAY" >&2
  exit 1
fi

base_images=()
while IFS= read -r image; do
  [[ -z "$image" ]] && continue
  base_images+=("$image")
done < <(grep -h -oE 'ghcr\.io/podverse/podverse/[A-Za-z0-9_.-]+' "$CRON_DIR"/*.yaml "$CRON_DIR"/*.yml 2>/dev/null | sort -u)

if [[ "${#base_images[@]}" -eq 0 ]]; then
  echo "ERROR: no ghcr.io/podverse/podverse images found under $CRON_DIR" >&2
  exit 1
fi

for image in "${base_images[@]}"; do
  if ! grep -Fxq "$image" <<<"$overlay_names" && ! grep -Fxq "\"$image\"" <<<"$overlay_names"; then
    echo "ERROR: $OVERLAY images: is missing $image (used under infra/k8s/base/cron)" >&2
    errors=$((errors + 1))
  fi
done

if [[ "$errors" -ne 0 ]]; then
  echo "ERROR: CronJob contract check failed ($errors problem(s) in $count CronJob(s))" >&2
  exit 1
fi

echo "CronJob contract check passed ($count CronJobs under $TARGET_DIR)"
