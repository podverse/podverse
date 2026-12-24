#!/usr/bin/env bash
# Run one platform of the nightly mobile Maestro phone suite on a self-hosted macOS runner.
# Starts API, test-assets, and Metro E2E services, ensures the simulator/emulator and E2E build,
# copies HTML/failures reports into the nightly artifact directory, and always tears services down.

set -uo pipefail

PLATFORM="${NIGHTLY_PLATFORM:-}"
if [[ "$PLATFORM" != "ios" && "$PLATFORM" != "android" ]]; then
  echo "Usage: NIGHTLY_PLATFORM=ios|android bash scripts/ci/run-nightly-mobile.sh" >&2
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
REPORT_COPY_DIR="$ARTIFACT_DIR/reports/mobile"
LOG_DIR="$ARTIFACT_DIR/logs"
REPORT_ROOT="$REPO_ROOT/.artifacts/mobile-e2e-reports"
METRO_PID_FILE="$REPO_ROOT/.artifacts/nightly/mobile-metro-${PLATFORM}.pid"
PRE_RUN_REPORTS="$ARTIFACT_DIR/.pre-run-reports.txt"

rm -rf "$ARTIFACT_DIR"
mkdir -p "$REPORT_COPY_DIR" "$LOG_DIR" "$REPO_ROOT/.artifacts/nightly"
: > "$PRE_RUN_REPORTS"

export CI="${CI:-true}"
export NO_COLOR=1

OVERALL_RC=0
SUITE_RC=1
SUITE_RAN=0
RUN_ERROR=""
FINALIZED=0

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

finalize_report() {
  if [[ "$FINALIZED" -eq 1 ]]; then
    return 0
  fi
  FINALIZED=1

  if [[ "$SUITE_RAN" -eq 1 && -d "$REPORT_ROOT" ]]; then
    local newest=""
    local candidate=""
    while IFS= read -r candidate; do
      [[ -n "$candidate" ]] || continue
      local name=""
      name="$(basename "$candidate")"
      if ! grep -Fxq "$name" "$PRE_RUN_REPORTS"; then
        newest="$candidate"
        break
      fi
    done < <(ls -1dt "$REPORT_ROOT"/20* 2> /dev/null || true)
    if [[ -n "$newest" && -d "$newest" ]]; then
      echo "Copying mobile E2E report ${newest#$REPO_ROOT/} into ${REPORT_COPY_DIR#$REPO_ROOT/}"
      cp -R "$newest/." "$REPORT_COPY_DIR/" 2> /dev/null || true
    fi
  fi

  node - "$PLATFORM" "$ARTIFACT_DIR" "$REPORT_COPY_DIR" "$SUITE_RC" "$SUITE_RAN" "$RUN_ERROR" << 'NODE'
const fs = require('node:fs');
const path = require('node:path');
const [platform, artifactDir, reportCopyDir, suiteRcRaw, suiteRanRaw, runErrorRaw] = process.argv.slice(2);
const suiteRc = Number(suiteRcRaw);
const suiteRan = suiteRanRaw === '1';
const runError = String(runErrorRaw ?? '').trim();
const slotId = `${platform}-phone`;
const failuresPath = path.join(reportCopyDir, 'failures.json');

let doc = null;
if (fs.existsSync(failuresPath)) {
  try {
    doc = JSON.parse(fs.readFileSync(failuresPath, 'utf8'));
  } catch {
    doc = null;
  }
}
if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
  doc = { runId: path.basename(reportCopyDir), partial: true, slots: {} };
}
if (!doc.slots || typeof doc.slots !== 'object' || Array.isArray(doc.slots)) {
  doc.slots = {};
}

let slot = doc.slots[slotId];
if (!slot || typeof slot !== 'object') {
  const legacyKey = platform;
  if (doc.slots[legacyKey] && typeof doc.slots[legacyKey] === 'object') {
    slot = doc.slots[legacyKey];
    delete doc.slots[legacyKey];
  } else {
    slot = { failed: [] };
  }
  doc.slots[slotId] = slot;
}
if (!Array.isArray(slot.failed)) slot.failed = [];

let flowCount = 0;
const flowsDir = path.join(reportCopyDir, slotId, 'flows');
if (fs.existsSync(flowsDir)) {
  try {
    flowCount = fs
      .readdirSync(flowsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory()).length;
  } catch {
    flowCount = 0;
  }
}

const missingReport = !fs.existsSync(failuresPath);
const needsSyntheticFailure =
  missingReport ||
  (!suiteRan && suiteRc !== 0) ||
  (suiteRc !== 0 && slot.failed.length === 0 && flowCount === 0) ||
  (suiteRan && suiteRc === 0 && flowCount === 0 && slot.failed.length === 0);

if (needsSyntheticFailure) {
  const message =
    runError ||
    (!suiteRan
      ? `Mobile E2E ${platform} did not run (exit ${suiteRc}).`
      : suiteRc !== 0
        ? `Mobile E2E ${platform} exited with code ${suiteRc}.`
        : `Mobile E2E ${platform} did not produce a report.`);
  slot.failed.push({
    flow: 'Mobile E2E runner',
    slug: 'mobile-e2e-runner',
    error: message,
  });
  doc.partial = true;
}

const failedCount = slot.failed.length;
const total = Math.max(flowCount, failedCount);
slot.counts = {
  total,
  passed: Math.max(0, total - failedCount),
  failed: failedCount,
  skipped: 0,
  quarantined: 0,
};
slot.platform = platform;
slot.runner = 'self-hosted';
slot.reports = ['reports/mobile/index.html', 'reports/mobile/failures.json'];

const normalizedPath = path.join(reportCopyDir, 'failures-nightly.json');
fs.writeFileSync(normalizedPath, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');

const manifest = {
  job: `mobile-${platform}`,
  platform,
  fragments: [
    {
      adapter: 'mobile-failures',
      suiteId: null,
      path: 'reports/mobile/failures-nightly.json',
    },
  ],
};
fs.writeFileSync(path.join(artifactDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
NODE
}

cleanup() {
  local status=$?
  trap - EXIT
  finalize_report > /dev/null 2>&1 || true
  bash "$REPO_ROOT/scripts/ci/cleanup-nightly-services.sh" --scope mobile > /dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start_services() {
  run_logged mobile-deps make mobile_e2e_deps || return 1
  run_logged mobile-api npm run mobile:e2e:api:bg || return 1
  run_logged mobile-test-assets npm run mobile:e2e:test-assets:bg || return 1

  echo "--- mobile-metro"
  nohup npm run mobile:dev:e2e >> "$LOG_DIR/mobile-metro.log" 2>&1 &
  local metro_pid=$!
  echo "$metro_pid" > "$METRO_PID_FILE"
  return 0
}

wait_for_api_health() {
  local attempt=0
  while ((attempt < 60)); do
    if bash "$REPO_ROOT/scripts/mobile/e2e-api.sh" health > /dev/null 2>&1; then
      echo "Mobile E2E API health OK."
      return 0
    fi
    attempt=$((attempt + 1))
    sleep 2
  done
  echo "Mobile E2E API did not become healthy; see logs/mobile-api.log" >&2
  return 1
}

wait_for_test_assets_health() {
  local attempt=0
  while ((attempt < 30)); do
    if bash "$REPO_ROOT/scripts/mobile/e2e-test-assets.sh" health > /dev/null 2>&1; then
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
  local metro_port="${MOBILE_METRO_PORT:-8081}"
  local attempt=0
  while ((attempt < 90)); do
    if lsof -nP -iTCP:"$metro_port" -sTCP:LISTEN > /dev/null 2>&1; then
      echo "Mobile E2E Metro is listening on :${metro_port}."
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
  echo "Mobile E2E Metro did not start on :${metro_port}; see logs/mobile-metro.log" >&2
  return 1
}

wait_for_services() {
  wait_for_api_health || return 1
  wait_for_test_assets_health || return 1
  wait_for_metro || return 1
  return 0
}

ensure_device_and_app() {
  run_logged "ensure-device-${PLATFORM}" bash scripts/mobile/ensure-devices.sh "e2e-${PLATFORM}" || return 1

  local app_status=0
  local stamp_status=0
  if [[ "$PLATFORM" == 'ios' ]]; then
    bash scripts/mobile/ensure-devices.sh check-e2e-app-ios > /dev/null 2>&1 || app_status=$?
  else
    bash scripts/mobile/ensure-devices.sh check-e2e-app-android > /dev/null 2>&1 || app_status=$?
  fi
  bash scripts/mobile/e2e-native-stamp.sh check "$PLATFORM" > /dev/null 2>&1 || stamp_status=$?

  if [[ "$app_status" -ne 0 || "$stamp_status" -ne 0 || ! -d "$REPO_ROOT/apps/mobile/$PLATFORM" ]]; then
    if [[ ! -d "$REPO_ROOT/apps/mobile/$PLATFORM" ]]; then
      run_logged "prebuild-${PLATFORM}" npm run mobile:prebuild || return 1
    fi
    echo "Installing mobile E2E ${PLATFORM} app (app check=${app_status}, stamp check=${stamp_status})..."
    if [[ "$PLATFORM" == 'ios' ]]; then
      run_logged "install-ios" npm run mobile:e2e:ios || return 1
    else
      run_logged "install-android" npm run mobile:e2e:android || return 1
    fi
  fi
  return 0
}

run_suite() {
  ls -1 "$REPORT_ROOT" 2> /dev/null > "$PRE_RUN_REPORTS" || true
  SUITE_RAN=1
  run_logged "mobile-test-${PLATFORM}" npm run mobile:e2e:test:all -- --platform "$PLATFORM"
  SUITE_RC=$?
  if [[ "$SUITE_RC" -ne 0 ]]; then
    OVERALL_RC=1
    RUN_ERROR="Mobile E2E ${PLATFORM} exited with code ${SUITE_RC}; see logs/mobile-test-${PLATFORM}.log"
  fi
  return 0
}

if ! start_services; then
  RUN_ERROR="Failed to start mobile E2E services for ${PLATFORM}."
  OVERALL_RC=1
elif ! wait_for_services; then
  RUN_ERROR="Mobile E2E services did not become healthy for ${PLATFORM}."
  OVERALL_RC=1
elif ! ensure_device_and_app; then
  RUN_ERROR="Failed to prepare the ${PLATFORM} E2E device or app build."
  OVERALL_RC=1
else
  run_suite
fi

finalize_report
exit "$OVERALL_RC"
