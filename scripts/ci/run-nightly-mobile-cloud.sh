#!/usr/bin/env bash
# Run one platform of the nightly mobile Maestro phone suite on BrowserStack cloud.
# Starts the disposable API, test-assets, and Metro stack on the runner, resolves a cached
# internal EAS dev-client binary, and invokes the provider-neutral device-cloud adapter through
# the shared OpenBao provider wrapper. Always tears services/tunnel down and writes a fallback
# report fragment when the adapter did not produce one.

set -uo pipefail

PLATFORM="${NIGHTLY_PLATFORM:-}"
if [[ "$PLATFORM" != "ios" && "$PLATFORM" != "android" ]]; then
  echo "Usage: NIGHTLY_PLATFORM=ios|android bash scripts/ci/run-nightly-mobile-cloud.sh" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

ARTIFACT_DIR="${NIGHTLY_ARTIFACT_DIR:-.artifacts/nightly/mobile-$PLATFORM}"
case "$ARTIFACT_DIR" in
  /*) ;;
  *) ARTIFACT_DIR="$REPO_ROOT/$ARTIFACT_DIR" ;;
esac
LOG_DIR="$ARTIFACT_DIR/logs"
TMP_DIR="$ARTIFACT_DIR/.tmp"
REPORT_COPY_DIR="$ARTIFACT_DIR/reports/mobile"
MANIFEST_FILE="$ARTIFACT_DIR/manifest.json"
MANIFEST="$REPO_ROOT/scripts/ci/device-cloud-manifest.json"
ADAPTER="$REPO_ROOT/scripts/ci/device-cloud.mjs"
INTERNAL_HELPER="$REPO_ROOT/scripts/ci/mobile-internal-build.mjs"
WRAPPER="$REPO_ROOT/org-shared/scripts/testing/openbao-provider-wrapper.mjs"
METRO_PID_FILE="$REPO_ROOT/.artifacts/nightly/mobile-metro-${PLATFORM}.pid"
CACHE_FILE="$REPO_ROOT/.artifacts/device-cloud/app-${PLATFORM}.json"
TUNNEL_BINARY="${BROWSERSTACK_LOCAL_BINARY:-$REPO_ROOT/.artifacts/tools/BrowserStackLocal}"
LOCAL_IDENTIFIER="podverse-nightly-${PLATFORM}-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}-$(date +%s)"
APP_URL=''
APP_FILE=''
APP_SOURCE=''
APP_FINGERPRINT=''
EAS_BUILD_ID=''
OVERALL_RC=1
RUN_ERROR=''
FINALIZED=0

rm -rf "$ARTIFACT_DIR"
mkdir -p "$LOG_DIR" "$TMP_DIR" "$REPORT_COPY_DIR" "$REPO_ROOT/.artifacts/nightly" "$(dirname "$CACHE_FILE")"

export CI="${CI:-true}"
export NO_COLOR=1
export EXPO_NO_METRO_LAZY=1
export EXPO_PUBLIC_MOBILE_E2E=1
export EXPO_PUBLIC_BOOST_LIGHTNING_ENABLED=1
export EXPO_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT=
export EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=http://bs-local.com:4230/api/v2
export EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID=http://bs-local.com:4230/api/v2

run_logged() {
  local name="$1"
  shift
  local log_file="$LOG_DIR/${name}.log"
  echo "--- ${name}"
  ("$@") 2>&1 | tee "$log_file"
  local rc=${PIPESTATUS[0]}
  if [[ "$rc" -ne 0 ]]; then
    echo "--- ${name} failed (exit ${rc}); log: ${log_file#$REPO_ROOT/}" >&2
  fi
  return "$rc"
}

finalize_fallback() {
  if [[ "$FINALIZED" -eq 1 ]]; then
    return 0
  fi
  FINALIZED=1
  if [[ -f "$MANIFEST_FILE" ]]; then
    return 0
  fi
  local message="${RUN_ERROR:-Device-cloud mobile ${PLATFORM} did not produce a report.}"
  node - "$PLATFORM" "$ARTIFACT_DIR" "$message" << 'NODE'
const fs = require('node:fs');
const path = require('node:path');
const [platform, artifactDir, message] = process.argv.slice(2);
const reportsDir = path.join(artifactDir, 'reports', 'mobile');
fs.mkdirSync(reportsDir, { recursive: true });
const slotId = `${platform}-phone`;
const suiteId = `mobile-${platform}`;
const failures = {
  runId: 'device-cloud-runner',
  partial: true,
  flows: [],
  slots: {
    [slotId]: {
      suiteId,
      platform,
      runner: 'device-cloud',
      status: 'failed',
      durationMs: 0,
      counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
      failed: [
        {
          flow: 'Device-cloud mobile runner',
          slug: 'device-cloud-mobile-runner',
          errorType: 'error',
          error: String(message).slice(0, 1000),
        },
      ],
      reports: ['reports/mobile/index.html', 'reports/mobile/failures.json'],
    },
  },
};
fs.writeFileSync(
  path.join(reportsDir, 'failures.json'),
  `${JSON.stringify(failures, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(reportsDir, 'index.html'),
  '<!doctype html><html><body><h1>Device-cloud mobile failure</h1><p>See failures.json.</p></body></html>\n',
  'utf8',
);
const result = {
  schemaVersion: 1,
  provider: 'browserstack',
  suite: 'mobile',
  platform,
  device: null,
  status: 'failed',
  buildId: null,
  durationSeconds: 0,
  counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
  flows: [],
  failures: failures.slots[slotId].failed,
  artifactErrors: [],
  error: String(message),
};
fs.writeFileSync(
  path.join(artifactDir, 'device-cloud-result.json'),
  `${JSON.stringify(result, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(artifactDir, 'manifest.json'),
  `${JSON.stringify(
    {
      job: `mobile-${platform}`,
      platform,
      provider: 'browserstack',
      fragments: [
        { adapter: 'mobile-failures', suiteId, path: 'reports/mobile/failures.json' },
      ],
    },
    null,
    2,
  )}\n`,
  'utf8',
);
NODE
}

cleanup() {
  local status=$?
  trap - EXIT INT TERM
  finalize_fallback > /dev/null 2>&1 || true
  bash "$REPO_ROOT/scripts/ci/cleanup-nightly-services.sh" --scope mobile > /dev/null 2>&1 || true
  rm -rf "$TMP_DIR" > /dev/null 2>&1 || true
  if [[ "$status" -eq 0 && "$OVERALL_RC" -ne 0 ]]; then
    status="$OVERALL_RC"
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start_services() {
  run_logged mobile-deps make mobile_e2e_deps || return 1
  run_logged mobile-seed make mobile_e2e_seed || return 1
  run_logged mobile-api npm run mobile:e2e:api:bg || return 1
  run_logged mobile-test-assets npm run mobile:e2e:test-assets:bg || return 1
  echo "--- mobile-metro"
  nohup env \
    EXPO_NO_METRO_LAZY=1 \
    EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=http://bs-local.com:4230/api/v2 \
    EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID=http://bs-local.com:4230/api/v2 \
    npm run mobile:dev:e2e >> "$LOG_DIR/mobile-metro.log" 2>&1 &
  echo $! > "$METRO_PID_FILE"
  return 0
}

wait_for_api_health() {
  local attempt=0
  while ((attempt < 60)); do
    local health=''
    health="$(curl -sf http://127.0.0.1:4230/api/v2/health 2> /dev/null || true)"
    if printf '%s' "$health" | grep -q '"fixturesEnabled"[[:space:]]*:[[:space:]]*true'; then
      echo "Mobile E2E API health OK (fixtures enabled)."
      return 0
    fi
    attempt=$((attempt + 1))
    sleep 2
  done
  echo "Mobile E2E API did not become healthy with fixtures; see logs/mobile-api.log" >&2
  return 1
}

wait_for_test_assets_health() {
  local attempt=0
  while ((attempt < 30)); do
    if curl -sf --range 0-0 --output /dev/null \
      http://127.0.0.1:2111/e2e/audio/e2e-addbyrss-fresh-60s-440hz.mp3 2> /dev/null; then
      echo "Mobile E2E test-assets health OK."
      return 0
    fi
    attempt=$((attempt + 1))
    sleep 2
  done
  echo "Mobile E2E test-assets did not become healthy; see logs/mobile-test-assets.log" >&2
  return 1
}

wait_for_metro() {
  local attempt=0
  while ((attempt < 90)); do
    if curl -sf http://127.0.0.1:8081/status 2> /dev/null | grep -q 'packager-status:running'; then
      echo "Mobile E2E Metro is listening on :8081."
      return 0
    fi
    if [[ -f "$METRO_PID_FILE" ]]; then
      local pid=""
      pid="$(tr -d '[:space:]' < "$METRO_PID_FILE" 2> /dev/null || true)"
      if [[ -n "$pid" ]] && ! kill -0 "$pid" 2> /dev/null; then
        break
      fi
    fi
    attempt=$((attempt + 1))
    sleep 2
  done
  echo "Mobile E2E Metro did not start on :8081; see logs/mobile-metro.log" >&2
  return 1
}

wait_for_services() {
  wait_for_api_health || return 1
  wait_for_test_assets_health || return 1
  wait_for_metro || return 1
  return 0
}

resolve_fingerprint() {
  if [[ -n "${NIGHTLY_NATIVE_FINGERPRINT:-}" ]]; then
    printf '%s\n' "$NIGHTLY_NATIVE_FINGERPRINT"
    return 0
  fi
  local json=''
  if ! json="$(cd "$REPO_ROOT/apps/mobile" && EXPO_NO_DOTENV=1 ./node_modules/.bin/fingerprint fingerprint:generate 2> /dev/null)"; then
    return 1
  fi
  printf '%s' "$json" | jq -r '.hash // empty'
}

run_expo_wrapped() {
  local log_file="$1"
  shift
  node "$WRAPPER" --manifest "$MANIFEST" --provider expo -- "$@" 2> "$log_file"
}

resolve_app() {
  local fingerprint
  fingerprint="$(resolve_fingerprint || true)"
  if [[ ! "$fingerprint" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Could not resolve a valid native fingerprint for ${PLATFORM}." >&2
    return 1
  fi
  APP_FINGERPRINT="$fingerprint"
  if node "$INTERNAL_HELPER" check-cache \
    --platform "$PLATFORM" --fingerprint "$fingerprint" --cache-file "$CACHE_FILE" \
    > "$TMP_DIR/app-cache.json" 2> "$LOG_DIR/app-cache.log"; then
    if [[ "$(jq -r '.usable' "$TMP_DIR/app-cache.json")" == 'true' ]]; then
      APP_URL="$(jq -r '.appUrl' "$TMP_DIR/app-cache.json")"
      APP_SOURCE='cache'
      echo "Reusing cached BrowserStack app upload for ${PLATFORM}."
      return 0
    fi
  fi

  echo "Resolving finished internal EAS build for ${PLATFORM} fingerprint ${fingerprint}..."
  if ! run_expo_wrapped "$LOG_DIR/resolve-eas-build.log" \
    bash -c 'cd "$1" && EXPO_NO_DOTENV=1 npx --yes eas-cli@latest build:list --platform "$2" --status finished --build-profile internal --fingerprint-hash "$3" --limit 1 --json --non-interactive' \
    _ "$REPO_ROOT/apps/mobile" "$PLATFORM" "$fingerprint" > "$TMP_DIR/eas-builds.json"; then
    echo "EAS internal build lookup failed for ${PLATFORM}; see logs/resolve-eas-build.log" >&2
    return 1
  fi
  if ! node "$INTERNAL_HELPER" select-build \
    --platform "$PLATFORM" --fingerprint "$fingerprint" \
    --builds-file "$TMP_DIR/eas-builds.json" --output-file "$TMP_DIR/app-build.json" \
    > /dev/null 2> "$LOG_DIR/select-build.log"; then
    cat "$LOG_DIR/select-build.log" >&2
    return 1
  fi
  EAS_BUILD_ID="$(jq -r '.id' "$TMP_DIR/app-build.json")"
  local artifact_url extension
  artifact_url="$(jq -r '.artifactUrl' "$TMP_DIR/app-build.json")"
  extension="${artifact_url%%[?#]*}"
  extension="${extension##*.}"
  if [[ "$extension" != 'ipa' && "$extension" != 'apk' ]]; then
    echo "Unexpected EAS internal artifact extension for ${PLATFORM}: ${extension}" >&2
    return 1
  fi
  APP_FILE="$REPO_ROOT/.artifacts/device-cloud/podverse-internal-${PLATFORM}.${extension}"
  if ! curl -fsSL -o "$APP_FILE" "$artifact_url" 2> "$LOG_DIR/download-eas-app.log"; then
    echo "Failed to download EAS internal ${PLATFORM} artifact; see logs/download-eas-app.log" >&2
    return 1
  fi
  APP_SOURCE='eas'
  echo "Downloaded EAS internal ${PLATFORM} build ${EAS_BUILD_ID}."
  return 0
}

run_device_cloud() {
  local -a args=(
    run
    --manifest "$MANIFEST"
    --suite mobile
    --platform "$PLATFORM"
    --device-ref "${PLATFORM}-standard"
    --root "$REPO_ROOT"
    --all-flows
    --suite-dir "$REPO_ROOT/apps/mobile/e2e"
    --local true
    --local-identifier "$LOCAL_IDENTIFIER"
    --tunnel-binary "$TUNNEL_BINARY"
    --project "podverse-nightly-${PLATFORM}"
    --timeout-file "$REPO_ROOT/apps/mobile/e2e/shared/timeouts.env"
    --timeout TIMEOUT_SLOWEST=120000
    --output-dir "$ARTIFACT_DIR"
    --poll-interval-ms "${DEVICE_CLOUD_POLL_INTERVAL_MS:-10000}"
    --timeout-ms "${DEVICE_CLOUD_TIMEOUT_MS:-3600000}"
  )
  if [[ -n "$APP_URL" ]]; then
    args+=(--app-url "$APP_URL")
  else
    args+=(--app-file "$APP_FILE")
  fi
  node "$WRAPPER" --manifest "$MANIFEST" --provider browserstack -- \
    node "$ADAPTER" "${args[@]}" > "$LOG_DIR/device-cloud.log" 2>&1
  local rc=$?
  if [[ -f "$ARTIFACT_DIR/device-cloud-result.json" && -z "$APP_URL" ]]; then
    if jq -e '.app.url and .app.expiry' "$ARTIFACT_DIR/device-cloud-result.json" > /dev/null 2>&1; then
      node "$INTERNAL_HELPER" write-cache \
        --platform "$PLATFORM" --fingerprint "$APP_FINGERPRINT" \
        --result-file "$ARTIFACT_DIR/device-cloud-result.json" \
        --cache-file "$CACHE_FILE" --eas-build-id "$EAS_BUILD_ID" \
        > /dev/null 2> "$LOG_DIR/write-app-cache.log" || true
    fi
  fi
  return "$rc"
}

if ! start_services; then
  RUN_ERROR="Failed to start mobile E2E services for ${PLATFORM}."
elif ! wait_for_services; then
  RUN_ERROR="Mobile E2E services did not become healthy for ${PLATFORM}."
elif ! resolve_app; then
  RUN_ERROR="Failed to resolve the internal EAS app for ${PLATFORM}."
else
  run_device_cloud
  OVERALL_RC=$?
  if [[ "$OVERALL_RC" -ne 0 ]]; then
    RUN_ERROR="Device-cloud mobile ${PLATFORM} failed (exit ${OVERALL_RC}); see logs/device-cloud.log"
  fi
fi

finalize_fallback
exit "$OVERALL_RC"
