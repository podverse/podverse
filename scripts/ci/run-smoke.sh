#!/usr/bin/env bash
# Execute the curated smoke manifest and write normalized test reports.
# Usage: bash scripts/ci/run-smoke.sh (or: npm run test:smoke)
#
# Environment overrides:
#   SMOKE_MANIFEST      manifest path (default scripts/testing/smoke-suite.json)
#   SMOKE_ARTIFACT_DIR  output directory (default .artifacts/smoke)
#   SMOKE_JOB           manifest job to run (default smoke; mobile is plan 05)
#   SMOKE_SKIP_BUILD=1  reuse packages already built by the workflow
#   SMOKE_SKIP_DEPS=1   reuse test deps already started by the workflow
#   SMOKE_SHA / SMOKE_BRANCH / SMOKE_PLATFORM / SMOKE_RUNNER
#                       report metadata overrides (defaults from GITHUB_* env)

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

MANIFEST="${SMOKE_MANIFEST:-scripts/testing/smoke-suite.json}"
JOB="${SMOKE_JOB:-smoke}"
ARTIFACT_DIR="${SMOKE_ARTIFACT_DIR:-.artifacts/smoke}"
case "$ARTIFACT_DIR" in
  /*) ;;
  *) ARTIFACT_DIR="$REPO_ROOT/$ARTIFACT_DIR" ;;
esac
if [[ "$ARTIFACT_DIR" == "/" || "$ARTIFACT_DIR" == "$REPO_ROOT" ]]; then
  echo "Error: Refusing to use unsafe SMOKE_ARTIFACT_DIR: ${ARTIFACT_DIR}" >&2
  exit 1
fi
FRAGMENT_DIR="$ARTIFACT_DIR/fragments"
REPORT_DIR="$ARTIFACT_DIR/reports"
LOG_DIR="$ARTIFACT_DIR/logs"
SUMMARY_JSON="$ARTIFACT_DIR/test-run-summary.json"
SUMMARY_MD="$ARTIFACT_DIR/test-run-summary.md"

relative_to_repo() {
  local path="$1"
  case "$path" in
    "$REPO_ROOT"/*) printf '%s\n' "${path#"$REPO_ROOT"/}" ;;
    /*) printf '%s\n' "$path" ;;
    *) printf '%s\n' "$path" ;;
  esac
}

if ! command -v node > /dev/null 2>&1; then
  echo "Error: node is required for the smoke gate. Use ./scripts/nix/with-env." >&2
  exit 1
fi

if ! command -v jq > /dev/null 2>&1; then
  echo "Error: jq is required for the smoke manifest." >&2
  exit 1
fi

if [[ ! -f "$MANIFEST" ]]; then
  echo "Error: Smoke manifest not found: ${MANIFEST}" >&2
  exit 1
fi

if ! jq -e \
  --arg job "$JOB" \
  '.schemaVersion == 1 and
   .tier == "smoke" and
   (.suites | type == "array") and
   ([.suites[] | select(.job == $job)] | length > 0) and
   (([.suites[] | select(.job == $job) | .id] | length) ==
    ([.suites[] | select(.job == $job) | .id] | unique | length))' \
  "$MANIFEST" > /dev/null; then
  echo "Error: Invalid smoke manifest ${MANIFEST} for job ${JOB}." >&2
  exit 1
fi

rm -rf "$ARTIFACT_DIR"
mkdir -p "$FRAGMENT_DIR" "$REPORT_DIR" "$LOG_DIR"

export CI="${CI:-true}"
export NO_COLOR=1
export PLAYWRIGHT_HTML_OPEN=never
export E2E_STEP_SCREENSHOTS="${E2E_STEP_SCREENSHOTS:-true}"

PLATFORM="${SMOKE_PLATFORM:-}"
if [[ -z "$PLATFORM" ]]; then
  if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then
    PLATFORM="linux"
  else
    PLATFORM="local"
  fi
fi
RUNNER="${SMOKE_RUNNER:-}"
if [[ -z "$RUNNER" ]]; then
  if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then
    RUNNER="github-actions"
  else
    RUNNER="local"
  fi
fi
REPO_NAME="${GITHUB_REPOSITORY:-podverse/podverse}"
REF_NAME="${GITHUB_REF:-local}"
if [[ -n "${SMOKE_SHA:-}" ]]; then
  SHA="$SMOKE_SHA"
elif [[ -n "${GITHUB_SHA:-}" ]]; then
  SHA="$GITHUB_SHA"
else
  SHA="$(git rev-parse HEAD 2> /dev/null || echo local)"
fi
WORKFLOW_NAME="${GITHUB_WORKFLOW:-smoke}"
RUN_ID="${GITHUB_RUN_ID:-local}"
if [[ -n "${SMOKE_BRANCH:-}" ]]; then
  BRANCH="$SMOKE_BRANCH"
else
  BRANCH="${REF_NAME#refs/heads/}"
fi

FRAGMENT_ARGS=()
OVERALL_RC=0
STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

record_fragment() {
  local adapter="$1"
  local suite_id="$2"
  local path="$3"
  FRAGMENT_ARGS+=(--fragment "${adapter}:${suite_id}:$(relative_to_repo "$path")")
}

write_generic_fragment() {
  local suite_id="$1"
  local suite_status="$2"
  local duration_ms="$3"
  local log_rel="$4"
  local message="$5"
  local out_name="$6"
  local out_path="$FRAGMENT_DIR/$out_name"
  node - "$suite_id" "$suite_status" "$duration_ms" "$log_rel" "$message" "$out_path" "$PLATFORM" "$RUNNER" << 'NODE'
const fs = require('node:fs');
const [
  suiteId,
  status,
  durationRaw,
  logRel,
  message,
  outPath,
  platform,
  runner,
] = process.argv.slice(2);
const passed = status === 'passed';
const fragment = {
  suiteId,
  status: passed ? 'passed' : 'failed',
  platform,
  runner,
  durationMs: Number(durationRaw) || 0,
  reports: logRel ? [logRel] : [],
  counts: { total: 1, passed: passed ? 1 : 0, failed: passed ? 0 : 1, skipped: 0, quarantined: 0 },
  failures: passed
    ? []
    : [{ testName: `${suiteId} smoke command`, errorType: 'error', message }],
};
fs.writeFileSync(outPath, `${JSON.stringify(fragment, null, 2)}\n`, 'utf8');
NODE
  record_fragment generic "$suite_id" "$out_path"
}

run_command_suite() {
  local suite_id="$1"
  local command="$2"
  local log_file="$LOG_DIR/${suite_id}.log"
  local log_rel
  log_rel="$(relative_to_repo "$log_file")"
  local start_time end_time duration_ms rc=0

  echo "--- suite: ${suite_id} (command)"
  start_time="$(date +%s)"
  bash -c "$command" 2>&1 | tee "$log_file"
  rc=${PIPESTATUS[0]}
  end_time="$(date +%s)"
  duration_ms=$(((end_time - start_time) * 1000))

  if [[ "$rc" -ne 0 ]]; then
    OVERALL_RC=1
    echo "--- suite: ${suite_id} failed (exit ${rc}); log: ${log_rel}" >&2
    write_generic_fragment \
      "$suite_id" \
      "failed" \
      "$duration_ms" \
      "$log_rel" \
      "Command failed (exit ${rc}): ${command}" \
      "${suite_id}-generic.json"
  else
    write_generic_fragment \
      "$suite_id" \
      "passed" \
      "$duration_ms" \
      "$log_rel" \
      "" \
      "${suite_id}-generic.json"
  fi
}

run_playwright_suite() {
  local suite_id="$1"
  local workspace="$2"
  local script="$3"
  local setup="$4"
  local report_dir="$REPORT_DIR/$suite_id"
  local json_out="$report_dir/playwright.json"
  local sidecar_out="$report_dir/playwright-sidecar.json"
  local log_file="$LOG_DIR/${suite_id}.log"
  local log_rel
  log_rel="$(relative_to_repo "$log_file")"
  local start_time end_time duration_ms rc=0

  mkdir -p "$report_dir"

  if [[ -n "$setup" ]]; then
    local setup_log="$LOG_DIR/${suite_id}-seed.log"
    echo "--- setup: ${suite_id}"
    bash -c "$setup" 2>&1 | tee "$setup_log"
    local setup_rc=${PIPESTATUS[0]}
    if [[ "$setup_rc" -ne 0 ]]; then
      OVERALL_RC=1
      echo "--- setup: ${suite_id} failed (exit ${setup_rc}); log: $(relative_to_repo "$setup_log")" >&2
      write_generic_fragment \
        "$suite_id" \
        "failed" \
        "0" \
        "$(relative_to_repo "$setup_log")" \
        "Smoke seed failed (exit ${setup_rc}); see $(relative_to_repo "$setup_log")" \
        "${suite_id}-seed-fallback.json"
      return
    fi
  fi

  local -a specs=()
  while IFS= read -r spec; do
    [[ -n "$spec" ]] && specs+=("$spec")
  done < <(jq -r --arg id "$suite_id" '.suites[] | select(.id == $id) | .specs[]?' "$MANIFEST")
  if [[ "${#specs[@]}" -eq 0 ]]; then
    OVERALL_RC=1
    echo "Error: Playwright smoke suite ${suite_id} has no specs in ${MANIFEST}." >&2
    write_generic_fragment \
      "$suite_id" \
      "failed" \
      "0" \
      "" \
      "Smoke manifest suite ${suite_id} has no specs" \
      "${suite_id}-manifest-fallback.json"
    return
  fi

  echo "--- suite: ${suite_id} (playwright)"
  start_time="$(date +%s)"
  PLAYWRIGHT_HTML_OUTPUT_DIR="$report_dir" \
    PLAYWRIGHT_JSON_OUTPUT_NAME="$json_out" \
    E2E_JSON_REPORT_PATH="$sidecar_out" \
    E2E_STEP_SCREENSHOTS="$E2E_STEP_SCREENSHOTS" \
    PLAYWRIGHT_HTML_OPEN=never \
    CI="$CI" \
    npm run "$script" -w "$workspace" -- \
    --reporter=../../scripts/e2e-html-steps-reporter.ts \
    --add-reporter=json \
    "${specs[@]}" 2>&1 | tee "$log_file"
  rc=${PIPESTATUS[0]}
  end_time="$(date +%s)"
  duration_ms=$(((end_time - start_time) * 1000))

  if [[ -f "$json_out" ]]; then
    record_fragment playwright "$suite_id" "$json_out"
    if [[ "$rc" -ne 0 ]]; then
      if ! node -e '
const fs = require("node:fs");
const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const unexpected = Number(data?.stats?.unexpected ?? 0);
process.exit(unexpected > 0 ? 0 : 1);
' "$json_out"; then
        OVERALL_RC=1
        echo "--- suite: ${suite_id} failed (exit ${rc}); log: ${log_rel}" >&2
        write_generic_fragment \
          "$suite_id" \
          "failed" \
          "$duration_ms" \
          "$log_rel" \
          "Playwright exited ${rc} without reporting a failed test; see ${log_rel}" \
          "${suite_id}-runner-fallback.json"
      fi
    fi
  else
    OVERALL_RC=1
    echo "--- suite: ${suite_id} failed (exit ${rc}); no Playwright JSON; log: ${log_rel}" >&2
    write_generic_fragment \
      "$suite_id" \
      "failed" \
      "$duration_ms" \
      "$log_rel" \
      "Playwright did not write playwright.json; see ${log_rel}" \
      "${suite_id}-fallback.json"
  fi
}

if [[ "${SMOKE_SKIP_BUILD:-0}" != "1" ]]; then
  echo "--- Building packages"
  if ! npm run build:packages; then
    echo "Error: npm run build:packages failed before the smoke suite." >&2
    exit 1
  fi
fi

if [[ "${SMOKE_SKIP_DEPS:-0}" != "1" ]]; then
  echo "--- Preparing test dependencies"
  if ! make test_deps; then
    echo "Error: make test_deps failed before the smoke suite." >&2
    exit 1
  fi
fi

while IFS= read -r suite_id; do
  [[ -n "$suite_id" ]] || continue
  suite_kind="$(jq -r --arg id "$suite_id" '.suites[] | select(.id == $id) | .kind' "$MANIFEST")"
  case "$suite_kind" in
    command)
      suite_command="$(jq -r --arg id "$suite_id" '.suites[] | select(.id == $id) | .command' "$MANIFEST")"
      run_command_suite "$suite_id" "$suite_command"
      ;;
    playwright)
      suite_workspace="$(jq -r --arg id "$suite_id" '.suites[] | select(.id == $id) | .workspace' "$MANIFEST")"
      suite_script="$(jq -r --arg id "$suite_id" '.suites[] | select(.id == $id) | .script' "$MANIFEST")"
      suite_setup="$(jq -r --arg id "$suite_id" '.suites[] | select(.id == $id) | .setup // ""' "$MANIFEST")"
      run_playwright_suite "$suite_id" "$suite_workspace" "$suite_script" "$suite_setup"
      ;;
    *)
      OVERALL_RC=1
      echo "Error: Unsupported smoke suite kind '${suite_kind}' for ${suite_id}." >&2
      write_generic_fragment \
        "$suite_id" \
        "failed" \
        "0" \
        "" \
        "Unsupported smoke suite kind: ${suite_kind}" \
        "${suite_id}-kind-fallback.json"
      ;;
  esac
done < <(jq -r --arg job "$JOB" '.suites[] | select(.job == $job) | .id' "$MANIFEST")

if [[ "${#FRAGMENT_ARGS[@]}" -eq 0 ]]; then
  OVERALL_RC=1
  write_generic_fragment "smoke" "failed" "0" "" "No smoke fragments were recorded" "smoke-fallback.json"
fi

FINISHED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
QUARANTINE_ARGS=()
if [[ -f scripts/testing/quarantine.json ]]; then
  QUARANTINE_ARGS+=(--quarantine scripts/testing/quarantine.json)
fi

echo "--- Normalizing smoke report"
if ! node org-shared/scripts/testing/test-report/normalize.mjs \
  --tier smoke \
  --repo "$REPO_NAME" \
  --ref "$REF_NAME" \
  --sha "$SHA" \
  --workflow "$WORKFLOW_NAME" \
  --run-id "$RUN_ID" \
  --branch "$BRANCH" \
  --started-at "$STARTED_AT" \
  --finished-at "$FINISHED_AT" \
  --platform "$PLATFORM" \
  --runner "$RUNNER" \
  --out "$SUMMARY_JSON" \
  ${QUARANTINE_ARGS[@]+"${QUARANTINE_ARGS[@]}"} \
  "${FRAGMENT_ARGS[@]}"; then
  echo "Error: Failed to normalize the smoke report." >&2
  exit 1
fi

SUMMARY_ARGS=(--summary "$SUMMARY_JSON" --out "$SUMMARY_MD")
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  SUMMARY_ARGS+=(--github-step-summary)
fi
if ! node org-shared/scripts/testing/test-report/summary.mjs "${SUMMARY_ARGS[@]}"; then
  echo "Error: Failed to render the smoke summary." >&2
  exit 1
fi

SUMMARY_STATUS="$(node -e '
const fs = require("node:fs");
const summary = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
process.stdout.write(String(summary.status ?? "failed"));
' "$SUMMARY_JSON")"
if [[ "$SUMMARY_STATUS" != "passed" ]]; then
  OVERALL_RC=1
fi

if [[ -z "${GITHUB_STEP_SUMMARY:-}" ]]; then
  echo ""
  cat "$SUMMARY_MD"
fi
echo "Smoke report: ${SUMMARY_JSON#$REPO_ROOT/}"
echo "Smoke summary: ${SUMMARY_MD#$REPO_ROOT/}"

exit "$OVERALL_RC"
