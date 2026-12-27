#!/usr/bin/env bash
# Run one platform of the nightly mobile Maestro phone suite through the provider-neutral
# device-cloud adapter on a GitHub-hosted Linux runner. Starts a disposable Postgres/API/
# test-assets/Metro stack, resolves the cached internal dev-client binary by native
# fingerprint, loads provider credentials through the OpenBao wrapper, downloads reports and
# artifacts, and always tears services, containers, and the tunnel down.

set -uo pipefail

PLATFORM="${NIGHTLY_PLATFORM:-}"
if [[ "$PLATFORM" != "ios" && "$PLATFORM" != "android" ]]; then
  echo "Usage: NIGHTLY_PLATFORM=ios|android bash scripts/ci/run-nightly-mobile-cloud.sh" >&2
  exit 2
fi
SHARD_SPEC="${NIGHTLY_MOBILE_SHARD:-1/1}"
if [[ ! "$SHARD_SPEC" =~ ^[1-9][0-9]*/[1-9][0-9]*$ ]]; then
  echo "NIGHTLY_MOBILE_SHARD must use <index>/<total> with positive integers; got: $SHARD_SPEC" >&2
  exit 2
fi
SHARD_INDEX="${SHARD_SPEC%%/*}"
SHARD_TOTAL="${SHARD_SPEC##*/}"
if (( SHARD_INDEX > SHARD_TOTAL )); then
  echo "NIGHTLY_MOBILE_SHARD index ${SHARD_INDEX} exceeds total ${SHARD_TOTAL}." >&2
  exit 2
fi
SHARD_SLUG="${SHARD_SPEC//\//-}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

MANIFEST="scripts/ci/device-cloud-manifest.json"
WRAPPER="org-shared/scripts/testing/openbao-provider-wrapper.mjs"
MOBILE_DIR="$REPO_ROOT/apps/mobile"
ARTIFACT_DIR="${NIGHTLY_ARTIFACT_DIR:-.artifacts/nightly/mobile-$PLATFORM}"
case "$ARTIFACT_DIR" in
  /*) ;;
  *) ARTIFACT_DIR="$REPO_ROOT/$ARTIFACT_DIR" ;;
esac
LOG_DIR="$ARTIFACT_DIR/logs"
CACHE_DIR="${DEVICE_CLOUD_APP_CACHE_DIR:-$REPO_ROOT/.artifacts/device-cloud/app-cache}"
CACHE_FILE="$CACHE_DIR/$PLATFORM.json"
METRO_PID_FILE="$REPO_ROOT/.artifacts/nightly/mobile-metro-${PLATFORM}.pid"
BROWSERSTACK_LOCAL_BINARY="${DEVICE_CLOUD_TUNNEL_BINARY:-.artifacts/browserstack/BrowserStackLocal}"
case "$BROWSERSTACK_LOCAL_BINARY" in
  /*) ;;
  *) BROWSERSTACK_LOCAL_BINARY="$REPO_ROOT/$BROWSERSTACK_LOCAL_BINARY" ;;
esac
FINGERPRINT="${DEVICE_CLOUD_NATIVE_FINGERPRINT:-}"
PROJECT="${DEVICE_CLOUD_PROJECT:-podverse-nightly}"
LOCAL_IDENTIFIER="${DEVICE_CLOUD_LOCAL_IDENTIFIER:-pv-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}-${PLATFORM}-${SHARD_SLUG}}"
TIMEOUT_SLOWEST="${DEVICE_CLOUD_TIMEOUT_SLOWEST:-120000}"
ARTIFACT_MODE="${DEVICE_CLOUD_ARTIFACT_MODE:-failures-only}"
EAS_CLI_VERSION="${EAS_CLI_VERSION:-28.5.0}"
export EAS_CLI_VERSION
export CI="${CI:-true}"
export NO_COLOR=1

mkdir -p "$ARTIFACT_DIR" "$LOG_DIR" "$CACHE_DIR" "$REPO_ROOT/.artifacts/nightly"

OVERALL_RC=0
RUN_ERROR=""
APP_SOURCE=""
APP_URL=""
APP_FILE=""
EAS_BUILD_ID=""
SELECTED_BUILD_FILE="$ARTIFACT_DIR/eas-selected-build.json"

run_logged() {
  local name="$1"
  shift
  local log_file="$LOG_DIR/${name}.log"
  local started elapsed rc
  started="$(date +%s)"
  printf '[%s UTC] Starting %s\n' "$(date -u +%H:%M:%S)" "$name"
  ("$@") 2>&1 | tee "$log_file"
  rc=${PIPESTATUS[0]}
  elapsed=$(($(date +%s) - started))
  if [[ "$rc" -ne 0 ]]; then
    printf 'FAIL | %s | %ss\n' "$name" "$elapsed" >&2
    printf '::error title=%s::%s failed (exit %s); full log: %s\n' \
      "$name" "$name" "$rc" "${log_file#"$REPO_ROOT"/}" >&2
    echo "--- ${name} failed (exit ${rc}); log: ${log_file#"$REPO_ROOT"/}" >&2
  fi
  return "$rc"
}

run_grouped() {
  local name="$1"
  shift
  local log_file="$LOG_DIR/${name}.log"
  local started elapsed rc
  started="$(date +%s)"
  printf '[%s UTC] Starting %s\n' "$(date -u +%H:%M:%S)" "$name"
  printf '::group::%s\n' "$name"
  ("$@") 2>&1 | tee "$log_file"
  rc=${PIPESTATUS[0]}
  printf '::endgroup::\n'
  elapsed=$(($(date +%s) - started))
  if [[ "$rc" -eq 0 ]]; then
    printf 'PASS | %s | setup | %ss\n' "$name" "$elapsed"
  else
    printf 'FAIL | %s | setup | %ss\n' "$name" "$elapsed" >&2
    printf '::error title=%s::%s failed (exit %s); full log: %s\n' \
      "$name" "$name" "$rc" "${log_file#"$REPO_ROOT"/}" >&2
  fi
  return "$rc"
}

run_eas() {
  (
    cd "$MOBILE_DIR" \
      && EXPO_NO_DOTENV=1 node "$REPO_ROOT/$WRAPPER" \
        --manifest "$REPO_ROOT/$MANIFEST" --provider expo -- \
        bash -c 'exec npx --yes "eas-cli@$EAS_CLI_VERSION" "$@"' _ "$@"
  )
}

write_failure_report() {
  local message="$1"
  node --input-type=module - "$REPO_ROOT" "$PLATFORM" "$ARTIFACT_DIR" "$message" "$SHARD_SPEC" << 'NODE'
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, platform, outDir, message, shardSpec] = process.argv.slice(2);
const moduleUrl = pathToFileURL(path.join(root, 'scripts/ci/device-cloud.mjs')).href;
const mod = await import(moduleUrl);
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, 'scripts/ci/device-cloud-manifest.json'), 'utf8'),
);
const deviceRef = manifest.suites.mobile.platforms[platform]?.deviceRef;
const device = manifest.devices[deviceRef]?.device ?? platform;
const result = mod.createNormalizedRunResult({
  providerName: 'device-cloud',
  platform,
  device,
  errorMessage: message,
  finishedAt: new Date().toISOString(),
});
mod.writeDeviceCloudOutputs(outDir, result, { shard: mod.parseShardSpec(shardSpec) });
NODE
}

finalize_report() {
  if [[ ! -f "$ARTIFACT_DIR/manifest.json" ]]; then
    write_failure_report "${RUN_ERROR:-Device-cloud mobile runner did not produce a report.}" \
      || true
  fi
}

cleanup() {
  local status=$?
  trap - EXIT
  finalize_report > /dev/null 2>&1 || true
  bash "$REPO_ROOT/scripts/ci/cleanup-nightly-services.sh" --scope mobile > /dev/null 2>&1 \
    || true
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

wait_for_api_health() {
  local attempt
  for attempt in $(seq 1 60); do
    if bash "$REPO_ROOT/scripts/mobile/e2e-api.sh" health > /dev/null 2>&1; then
      local health_json
      health_json="$(curl -sf http://127.0.0.1:4230/api/v2/health 2> /dev/null || true)"
      if printf '%s' "$health_json" | grep -q '"fixturesEnabled"[[:space:]]*:[[:space:]]*true'; then
        echo "Mobile E2E API health OK."
        return 0
      fi
    fi
    sleep 2
  done
  echo "Mobile E2E API did not become healthy; see logs/mobile-api.log" >&2
  return 1
}

wait_for_test_assets_health() {
  local attempt
  for attempt in $(seq 1 30); do
    if bash "$REPO_ROOT/scripts/mobile/e2e-test-assets.sh" health > /dev/null 2>&1; then
      echo "Mobile E2E test-assets health OK."
      return 0
    fi
    sleep 2
  done
  echo "Mobile E2E test-assets did not become healthy; see logs/mobile-test-assets.log" >&2
  return 1
}

wait_for_metro() {
  local attempt
  for attempt in $(seq 1 90); do
    if curl -fsS --max-time 2 http://127.0.0.1:8081/status 2> /dev/null \
      | grep -q 'packager-status:running'; then
      echo "Mobile E2E Metro is listening on :8081."
      return 0
    fi
    if [[ -f "$METRO_PID_FILE" ]]; then
      local pid
      pid="$(tr -d '[:space:]' < "$METRO_PID_FILE" 2> /dev/null || true)"
      if [[ -n "$pid" ]] && ! kill -0 "$pid" 2> /dev/null; then
        break
      fi
    fi
    sleep 2
  done
  echo "Mobile E2E Metro did not start on :8081; see logs/mobile-metro.log" >&2
  return 1
}

start_services() {
  run_grouped "deps" make mobile_e2e_deps || return 1
  run_grouped "seed" make mobile_e2e_seed || return 1
  run_grouped "mobile-api" npm run mobile:e2e:api:bg || return 1
  run_grouped "mobile-test-assets" npm run mobile:e2e:test-assets:bg || return 1

  echo "--- mobile-metro"
  nohup env EXPO_NO_METRO_LAZY=1 \
    EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS="http://bs-local.com:4230/api/v2" \
    EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID="http://bs-local.com:4230/api/v2" \
    npm run mobile:dev:e2e >> "$LOG_DIR/mobile-metro.log" 2>&1 &
  echo "$!" > "$METRO_PID_FILE"
  return 0
}

wait_for_services() {
  wait_for_api_health || return 1
  wait_for_test_assets_health || return 1
  wait_for_metro || return 1
  return 0
}

resolve_fingerprint() {
  if [[ -n "$FINGERPRINT" ]]; then
    return 0
  fi
  local fp_json
  if ! fp_json="$(run_eas fingerprint:generate --platform "$PLATFORM" --build-profile internal \
    --json --non-interactive 2> "$LOG_DIR/fingerprint.log")"; then
    RUN_ERROR="Failed to compute the native fingerprint for EAS internal ${PLATFORM} builds."
    return 1
  fi
  FINGERPRINT="$(printf '%s' "$fp_json" | jq -r '.hash // empty' 2> /dev/null || true)"
  if [[ -z "$FINGERPRINT" ]]; then
    RUN_ERROR="EAS fingerprint output did not include a hash for ${PLATFORM}."
    return 1
  fi
  return 0
}

resolve_app() {
  local cache_json
  cache_json="$(node scripts/ci/mobile-internal-build.mjs check-cache \
    --platform "$PLATFORM" --fingerprint "$FINGERPRINT" --cache-file "$CACHE_FILE")"
  if [[ "$(printf '%s' "$cache_json" | jq -r '.usable')" == "true" ]]; then
    APP_SOURCE="cache"
    APP_URL="$(printf '%s' "$cache_json" | jq -r '.appUrl')"
    echo "Reusing cached BrowserStack app upload for ${PLATFORM} (expires $(printf '%s' "$cache_json" | jq -r '.expiry'))."
    return 0
  fi

  APP_SOURCE="eas"
  local builds_file="$ARTIFACT_DIR/eas-builds.json"
  if ! run_eas build:list --platform "$PLATFORM" --build-profile internal --status finished \
    --limit 50 --json --non-interactive > "$builds_file" 2> "$LOG_DIR/eas-build-list.log"; then
    RUN_ERROR="Failed to list finished internal EAS builds for ${PLATFORM}."
    return 1
  fi
  if ! node scripts/ci/mobile-internal-build.mjs select-build \
    --platform "$PLATFORM" --fingerprint "$FINGERPRINT" --builds-file "$builds_file" \
    --output-file "$SELECTED_BUILD_FILE" > "$LOG_DIR/select-build.log" 2>&1; then
    RUN_ERROR="No finished internal EAS build matches native fingerprint ${FINGERPRINT} for ${PLATFORM}. Run mobile-internal-build.yml first; refusing to test stale native code."
    return 1
  fi
  EAS_BUILD_ID="$(jq -r '.id' "$SELECTED_BUILD_FILE")"
  local artifact_url ext
  artifact_url="$(jq -r '.artifactUrl' "$SELECTED_BUILD_FILE")"
  local url_no_query="${artifact_url%%\?*}"
  ext="${url_no_query##*.}"
  case "$ext" in
    ipa | apk) ;;
    *)
      if [[ "$PLATFORM" == "ios" ]]; then ext="ipa"; else ext="apk"; fi
      ;;
  esac
  APP_FILE="$REPO_ROOT/.artifacts/mobile-builds/device-cloud-${PLATFORM}-${FINGERPRINT}.${ext}"
  mkdir -p "$(dirname "$APP_FILE")"
  echo "Downloading EAS internal build ${EAS_BUILD_ID} for ${PLATFORM} fingerprint ${FINGERPRINT}."
  if ! curl -fL --retry 3 --retry-delay 5 -o "$APP_FILE" "$artifact_url" \
    > "$LOG_DIR/eas-download.log" 2>&1; then
    RUN_ERROR="Failed to download EAS internal ${PLATFORM} build ${EAS_BUILD_ID}."
    return 1
  fi
  if [[ ! -s "$APP_FILE" ]]; then
    RUN_ERROR="Downloaded EAS internal ${PLATFORM} build is empty."
    return 1
  fi
  return 0
}

run_device_cloud() {
  local -a app_args
  if [[ "$APP_SOURCE" == "cache" ]]; then
    app_args=(--app-url "$APP_URL")
  else
    app_args=(--app-file "$APP_FILE")
  fi

  local -a flow_args
  local flows_raw="${NIGHTLY_MOBILE_FLOWS:-all}"
  if [[ "$flows_raw" == "all" || -z "$flows_raw" ]]; then
    flow_args=(--all-flows)
  else
    flow_args=()
    local flow
    for flow in ${flows_raw//,/ }; do
      [[ -n "$flow" ]] && flow_args+=(--flow "$flow")
    done
  fi

  local rc=0
  run_logged "device-cloud" node "$REPO_ROOT/$WRAPPER" --manifest "$REPO_ROOT/$MANIFEST" \
    --provider browserstack -- \
    node "$REPO_ROOT/scripts/ci/device-cloud.mjs" run \
    --manifest "$MANIFEST" --suite mobile --platform "$PLATFORM" \
    "${app_args[@]}" "${flow_args[@]}" \
    --local true --local-identifier "$LOCAL_IDENTIFIER" \
    --tunnel-binary "$BROWSERSTACK_LOCAL_BINARY" --project "$PROJECT" \
    --artifact-mode "$ARTIFACT_MODE" \
    --timeout "TIMEOUT_SLOWEST=${TIMEOUT_SLOWEST}" \
    --shard "$SHARD_SPEC" \
    --output-dir "$ARTIFACT_DIR" --poll-interval-ms "${DEVICE_CLOUD_POLL_INTERVAL_MS:-15000}" \
    --heartbeat-interval-ms "${DEVICE_CLOUD_HEARTBEAT_INTERVAL_MS:-60000}" \
    --timeout-ms "${DEVICE_CLOUD_RUN_TIMEOUT_MS:-14400000}" || rc=$?
  if [[ "$rc" -ne 0 ]]; then
    OVERALL_RC=1
    RUN_ERROR="Device-cloud mobile ${PLATFORM} suite failed (exit ${rc}); see logs/device-cloud.log"
  fi

  if [[ "$APP_SOURCE" == "eas" && -f "$ARTIFACT_DIR/device-cloud-result.json" ]]; then
    node scripts/ci/mobile-internal-build.mjs write-cache \
      --platform "$PLATFORM" --fingerprint "$FINGERPRINT" \
      --result-file "$ARTIFACT_DIR/device-cloud-result.json" --cache-file "$CACHE_FILE" \
      --eas-build-id "$EAS_BUILD_ID" > /dev/null 2>> "$LOG_DIR/app-cache.log" || true
  fi
  return 0
}

if ! resolve_fingerprint; then
  OVERALL_RC=1
elif ! resolve_app; then
  OVERALL_RC=1
elif [[ ! -x "$BROWSERSTACK_LOCAL_BINARY" ]]; then
  RUN_ERROR="BrowserStackLocal binary is missing or not executable: ${BROWSERSTACK_LOCAL_BINARY}"
  OVERALL_RC=1
elif ! start_services; then
  RUN_ERROR="${RUN_ERROR:-Failed to start mobile E2E services for ${PLATFORM}.}"
  OVERALL_RC=1
elif ! wait_for_services; then
  RUN_ERROR="${RUN_ERROR:-Mobile E2E services did not become healthy for ${PLATFORM}.}"
  OVERALL_RC=1
else
  run_device_cloud
fi

finalize_report
exit "$OVERALL_RC"
