#!/usr/bin/env bash
# Run only the narrow suites/selectors resolved by the plan 08a selector for a
# on-demand E2E run. Starts disposable stacks, invokes the plan 05 provider-neutral
# device-cloud adapter for mobile flows, downloads reports/artifacts, normalizes the shared
# plan 02 summary, and always tears down services and tunnels.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

SELECTION_DIR="${ON_DEMAND_E2E_SELECTION_DIR:-.artifacts/on-demand-e2e}"
SELECTION_FILE="${ON_DEMAND_E2E_SELECTION_FILE:-$SELECTION_DIR/selection.json}"
RUN_DIR="${ON_DEMAND_E2E_RUN_ARTIFACT_DIR:-.artifacts/on-demand-e2e/run}"
FINGERPRINT_DIR="${ON_DEMAND_E2E_FINGERPRINT_DIR:-$RUN_DIR/fingerprints}"
LOG_DIR="$RUN_DIR/logs"
FRAGMENTS_TSV="$RUN_DIR/fragments.tsv"
MOBILE_SCRIPT="$REPO_ROOT/scripts/ci/run-nightly-mobile-cloud.sh"
CLEANUP_SCRIPT="$REPO_ROOT/scripts/ci/cleanup-nightly-services.sh"
NORMALIZE_SCRIPT="$REPO_ROOT/org-shared/scripts/testing/test-report/normalize.mjs"
SUMMARY_SCRIPT="$REPO_ROOT/org-shared/scripts/testing/test-report/summary.mjs"
BROWSERSTACK_LOCAL_BINARY="${DEVICE_CLOUD_TUNNEL_BINARY:-.artifacts/browserstack/BrowserStackLocal}"
case "$BROWSERSTACK_LOCAL_BINARY" in
  /*) ;;
  *) BROWSERSTACK_LOCAL_BINARY="$REPO_ROOT/$BROWSERSTACK_LOCAL_BINARY" ;;
esac
CACHE_DIR="${DEVICE_CLOUD_APP_CACHE_DIR:-$REPO_ROOT/.artifacts/device-cloud/app-cache}"
case "$SELECTION_FILE" in
  /*) ;;
  *) SELECTION_FILE="$REPO_ROOT/$SELECTION_FILE" ;;
esac
case "$RUN_DIR" in
  /*) ;;
  *) RUN_DIR="$REPO_ROOT/$RUN_DIR" ;;
esac
case "$FINGERPRINT_DIR" in
  /*) ;;
  *) FINGERPRINT_DIR="$REPO_ROOT/$FINGERPRINT_DIR" ;;
esac

export CI="${CI:-true}"
export NO_COLOR=1
export PLAYWRIGHT_HTML_OPEN=never
export E2E_STEP_SCREENSHOTS="${E2E_STEP_SCREENSHOTS:-true}"

STARTED_AT="${ON_DEMAND_E2E_STARTED_AT:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}"
REPO_NAME="${ON_DEMAND_E2E_REPO:-${GITHUB_REPOSITORY:-podverse/podverse}}"
WORKFLOW_NAME="${ON_DEMAND_E2E_WORKFLOW:-${GITHUB_WORKFLOW:-On-demand E2E}}"
RUN_ID="${ON_DEMAND_E2E_RUN_ID:-${GITHUB_RUN_ID:-local}}"
RUN_URL="${ON_DEMAND_E2E_RUN_URL:-${GITHUB_SERVER_URL:-https://github.com}/$REPO_NAME/actions/runs/$RUN_ID}"
SHA="${ON_DEMAND_E2E_SHA:-${GITHUB_SHA:-unknown}}"
REF_NAME="${ON_DEMAND_E2E_REF:-${GITHUB_REF:-unknown}}"
BRANCH="${ON_DEMAND_E2E_BRANCH:-${REF_NAME#refs/heads/}}"
if [[ -z "$RUN_URL" || "$RUN_URL" == "https://github.com//actions/runs/"* ]]; then
  RUN_URL="https://github.com/$REPO_NAME/actions/runs/$RUN_ID"
fi

RUN_NONCE="${ON_DEMAND_E2E_RUN_NONCE:-$(od -An -N8 -tx1 /dev/urandom 2> /dev/null | tr -d ' \n' || echo "$$")}"
LOCAL_IDENTIFIER_PREFIX="on-demand-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}-${RUN_NONCE}"

OVERALL_RC=0
SETUP_FAILED=0
SETUP_ERROR=""
CLEANUP_DONE=0

if [[ ! -f "$SELECTION_FILE" ]]; then
  echo "Missing selector result: ${SELECTION_FILE}" >&2
  exit 2
fi
if ! command -v jq > /dev/null 2>&1; then
  echo "jq is required for run-on-demand-e2e.sh." >&2
  exit 2
fi
if [[ ! -f "$NORMALIZE_SCRIPT" ]]; then
  echo "Missing normalized report script: ${NORMALIZE_SCRIPT}; check out submodules." >&2
  exit 2
fi

mkdir -p "$RUN_DIR" "$LOG_DIR" "$FINGERPRINT_DIR"
find "$RUN_DIR" -mindepth 1 -maxdepth 1 ! -name "$(basename "$FINGERPRINT_DIR")" ! -name logs -exec rm -rf {} + 2> /dev/null || true
mkdir -p "$LOG_DIR" "$FINGERPRINT_DIR"
: > "$FRAGMENTS_TSV"

run_logged() {
  local name="$1"
  shift
  local log_file="$LOG_DIR/${name}.log"
  echo "--- ${name}"
  ("$@") 2>&1 | tee "$log_file"
  local rc=${PIPESTATUS[0]}
  if [[ "$rc" -ne 0 ]]; then
    echo "--- ${name} failed (exit ${rc}); log: logs/${name}.log" >&2
  fi
  return "$rc"
}

write_generic_failure() {
  local suite_id="$1"
  local test_name="$2"
  local message="$3"
  local out_path="$4"
  node - "$suite_id" "$test_name" "$message" "$out_path" << 'NODE'
const fs = require('node:fs');
const path = require('node:path');
const [suiteId, testName, message, outPath] = process.argv.slice(2);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const fragment = {
  suiteId,
  status: 'failed',
  platform: 'linux',
  runner: 'github-actions',
  counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
  failures: [{ testName, errorType: 'error', message }],
};
fs.writeFileSync(outPath, `${JSON.stringify(fragment, null, 2)}\n`, 'utf8');
NODE
}

relative_to_run() {
  local value="$1"
  case "$value" in
    "$RUN_DIR"/*) printf '%s\n' "${value#"$RUN_DIR"/}" ;;
    *) printf '%s\n' "$value" ;;
  esac
}

record_fragment() {
  local adapter="$1"
  local suite_id="$2"
  local file_path="$3"
  local relative
  relative="$(relative_to_run "$file_path")"
  printf '%s\t%s\t%s\n' "$adapter" "$suite_id" "$relative" >> "$FRAGMENTS_TSV"
}

playwright_script_for_spec() {
  local spec="$1"
  case "$spec" in
    *cookie-consent-enabled*) printf '%s\n' 'test:e2e:cookie-consent-enabled' ;;
    *sign-up-legal-consent*) printf '%s\n' 'test:e2e:signup-enabled' ;;
    *custom-themes-native*) printf '%s\n' 'test:e2e:custom-themes-native' ;;
    *custom-themes-remote*) printf '%s\n' 'test:e2e:custom-themes-remote' ;;
    *custom-themes-combo*) printf '%s\n' 'test:e2e:custom-themes-combo' ;;
    *catalog-restricted*) printf '%s\n' 'test:e2e:catalog-restricted' ;;
    *) printf '%s\n' 'test:e2e' ;;
  esac
}

cleanup() {
  local status=$?
  trap - EXIT
  if [[ "$CLEANUP_DONE" -eq 0 ]]; then
    CLEANUP_DONE=1
    if [[ -f "$CLEANUP_SCRIPT" ]]; then
      bash "$CLEANUP_SCRIPT" --scope all > /dev/null 2>&1 || true
    fi
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

run_playwright_group() {
  local suite="$1"
  local workspace="$2"
  local script_name="$3"
  local group_index="$4"
  shift 4
  local -a specs=("$@")
  local out_dir="$RUN_DIR/$suite/report-$group_index"
  local log_file="$LOG_DIR/playwright-${suite}-${group_index}.log"
  mkdir -p "$out_dir"
  local spec_env
  spec_env="$(
    IFS=,
    printf '%s' "${specs[*]}"
  )"
  echo "--- playwright-${suite}-${group_index} (${script_name})"
  (
    unset BROWSERSTACK_USERNAME BROWSERSTACK_ACCESS_KEY EXPO_TOKEN
    env CI="$CI" \
      PLAYWRIGHT_HTML_OUTPUT_DIR="$out_dir" \
      PLAYWRIGHT_HTML_OPEN=never \
      E2E_STEP_SCREENSHOTS="$E2E_STEP_SCREENSHOTS" \
      E2E_REPORT_SPEC="$spec_env" \
      npm run "$script_name" -w "$workspace" -- \
      --reporter=../../scripts/e2e-html-steps-reporter.ts "${specs[@]}"
  ) 2>&1 | tee "$log_file"
  local rc=${PIPESTATUS[0]}
  if [[ "$rc" -ne 0 ]]; then
    echo "--- playwright-${suite}-${group_index} failed (exit ${rc}); log: logs/$(basename "$log_file")" >&2
    OVERALL_RC=1
  fi
  local sidecar="$out_dir/playwright.json"
  if [[ -f "$sidecar" ]]; then
    record_fragment playwright "$suite" "$sidecar"
    if [[ "$rc" -ne 0 ]]; then
      if ! node -e '
const fs = require("node:fs");
const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const unexpected = Number(data?.stats?.unexpected ?? 0);
process.exit(unexpected > 0 ? 0 : 1);
' "$sidecar"; then
        local fallback="$out_dir/runner-fallback.json"
        write_generic_failure "$suite" "Playwright runner ${suite}" \
          "Playwright exited ${rc} without reporting a failed test; see logs/playwright-${suite}-${group_index}.log" \
          "$fallback"
        record_fragment generic "$suite" "$fallback"
      fi
    fi
  else
    local fallback="$out_dir/runner-fallback.json"
    write_generic_failure "$suite" "Playwright suite ${suite}" \
      "Playwright did not write playwright.json; see logs/playwright-${suite}-${group_index}.log" \
      "$fallback"
    record_fragment generic "$suite" "$fallback"
  fi
}

run_web_phase() {
  local suite="$1"
  local workspace="$2"
  local -a specs=()
  local spec=""
  while IFS= read -r spec; do
    [[ -n "$spec" ]] && specs+=("$spec")
  done < <(jq -r --arg suite "$suite" '.suites[]? | select(.suite == $suite) | .selectors[]' "$SELECTION_FILE")
  if [[ "${#specs[@]}" -eq 0 ]]; then
    return 0
  fi
  if [[ "$SETUP_FAILED" -eq 1 ]]; then
    local fallback="$RUN_DIR/$suite/setup-fallback.json"
    write_generic_failure "$suite" "On-demand E2E setup" "$SETUP_ERROR" "$fallback"
    record_fragment generic "$suite" "$fallback"
    OVERALL_RC=1
    return 0
  fi
  if [[ "$suite" == "web" ]]; then
    if ! run_logged "seed-${suite}" env EMBED_DEMO_WEB_ORIGIN=http://localhost:4032 node tools/web/seed-e2e.mjs; then
      local seed_fallback="$RUN_DIR/$suite/setup-fallback.json"
      write_generic_failure "$suite" "On-demand E2E ${suite} seed" \
        "web E2E seed failed; see logs/seed-${suite}.log" "$seed_fallback"
      record_fragment generic "$suite" "$seed_fallback"
      OVERALL_RC=1
      return 0
    fi
  else
    if ! run_logged "seed-${suite}" node tools/management-web/seed-e2e.mjs; then
      local seed_fallback="$RUN_DIR/$suite/setup-fallback.json"
      write_generic_failure "$suite" "On-demand E2E ${suite} seed" \
        "management-web E2E seed failed; see logs/seed-${suite}.log" "$seed_fallback"
      record_fragment generic "$suite" "$seed_fallback"
      OVERALL_RC=1
      return 0
    fi
  fi

  local -a scripts=(test:e2e)
  if [[ "$suite" == "web" ]]; then
    scripts+=(test:e2e:signup-enabled test:e2e:cookie-consent-enabled
      test:e2e:custom-themes-native test:e2e:custom-themes-remote test:e2e:custom-themes-combo
      test:e2e:catalog-restricted)
  fi
  local group_index=0
  local script_name=""
  for script_name in "${scripts[@]}"; do
    local -a group=()
    local selected_spec=""
    for selected_spec in "${specs[@]}"; do
      if [[ "$(playwright_script_for_spec "$selected_spec")" == "$script_name" ]]; then
        group+=("$selected_spec")
      fi
    done
    if [[ "${#group[@]}" -eq 0 ]]; then
      continue
    fi
    group_index=$((group_index + 1))
    run_playwright_group "$suite" "$workspace" "$script_name" "$group_index" "${group[@]}"
  done
}

run_mobile_platform() {
  local platform="$1"
  local -a flows=()
  local flow=""
  while IFS= read -r flow; do
    [[ -n "$flow" ]] && flows+=("$flow")
  done < <(jq -r --arg platform "$platform" \
    '.suites[]? | select(.suite == "mobile" and .platform == $platform) | .selectors[]' \
    "$SELECTION_FILE")
  if [[ "${#flows[@]}" -eq 0 ]]; then
    return 0
  fi
  local artifact_dir="$RUN_DIR/mobile-$platform"
  local log_file="$LOG_DIR/mobile-${platform}.log"
  mkdir -p "$artifact_dir"
  local flows_csv
  flows_csv="$(
    IFS=,
    printf '%s' "${flows[*]}"
  )"
  local fingerprint=""
  if [[ -f "$FINGERPRINT_DIR/$platform.txt" ]]; then
    fingerprint="$(tr -d '[:space:]' < "$FINGERPRINT_DIR/$platform.txt")"
  fi
  echo "--- mobile-${platform}"
  (
    env NIGHTLY_PLATFORM="$platform" \
      NIGHTLY_ARTIFACT_DIR="$artifact_dir" \
      NIGHTLY_MOBILE_FLOWS="$flows_csv" \
      DEVICE_CLOUD_NATIVE_FINGERPRINT="$fingerprint" \
      DEVICE_CLOUD_PROJECT="${DEVICE_CLOUD_PROJECT:-podverse-on-demand}" \
      DEVICE_CLOUD_TUNNEL_BINARY="$BROWSERSTACK_LOCAL_BINARY" \
      DEVICE_CLOUD_APP_CACHE_DIR="$CACHE_DIR" \
      DEVICE_CLOUD_LOCAL_IDENTIFIER="${LOCAL_IDENTIFIER_PREFIX}-${platform}" \
      DEVICE_CLOUD_TIMEOUT_SLOWEST="${DEVICE_CLOUD_TIMEOUT_SLOWEST:-120000}" \
      EAS_CLI_VERSION="${EAS_CLI_VERSION:-28.5.0}" \
      bash "$MOBILE_SCRIPT"
  ) 2>&1 | tee "$log_file"
  local rc=${PIPESTATUS[0]}
  if [[ "$rc" -ne 0 ]]; then
    echo "--- mobile-${platform} failed (exit ${rc}); log: logs/$(basename "$log_file")" >&2
    OVERALL_RC=1
  fi
  local failures_file="$artifact_dir/reports/mobile/failures.json"
  if [[ -f "$failures_file" ]]; then
    record_fragment mobile-failures "mobile-${platform}" "$failures_file"
  else
    local fallback="$artifact_dir/reports/mobile/failures-missing.json"
    write_generic_failure "mobile-${platform}" "Mobile ${platform} runner" \
      "The device-cloud mobile runner did not produce failures.json; see logs/mobile-${platform}.log" \
      "$fallback"
    record_fragment generic "mobile-${platform}" "$fallback"
    OVERALL_RC=1
  fi
}

write_manifest() {
  node - "$RUN_DIR" "$FRAGMENTS_TSV" << 'NODE'
const fs = require('node:fs');
const path = require('node:path');
const [runDir, tsvPath] = process.argv.slice(2);
const fragments = [];
if (fs.existsSync(tsvPath)) {
  for (const line of fs.readFileSync(tsvPath, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const [adapter, suiteId, relativePath] = line.split('\t');
    if (!adapter || !relativePath) continue;
    fragments.push({ adapter, suiteId: suiteId || null, path: relativePath });
  }
}
fs.writeFileSync(
  path.join(runDir, 'manifest.json'),
  `${JSON.stringify({ job: 'on-demand-e2e', fragments }, null, 2)}\n`,
  'utf8'
);
NODE
}

normalize_run_report() {
  local finished_at
  finished_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  local -a fragment_args=()
  local adapter="" suite_id="" relative=""
  while IFS=$'\t' read -r adapter suite_id relative; do
    [[ -n "$adapter" && -n "$relative" ]] || continue
    if [[ -n "$suite_id" ]]; then
      fragment_args+=(--fragment "$adapter:$suite_id:$RUN_DIR/$relative")
    else
      fragment_args+=(--fragment "$adapter:$RUN_DIR/$relative")
    fi
  done < "$FRAGMENTS_TSV"
  if [[ "${#fragment_args[@]}" -eq 0 ]]; then
    local fallback="$RUN_DIR/empty-fallback.json"
    write_generic_failure "on-demand-e2e" "On-demand E2E run" "The On-demand E2E run produced no report fragments." "$fallback"
    fragment_args+=(--fragment "generic:on-demand-e2e:$fallback")
  fi
  local -a quarantine_args=()
  if [[ -f "$REPO_ROOT/scripts/testing/quarantine.json" ]]; then
    quarantine_args+=(--quarantine "$REPO_ROOT/scripts/testing/quarantine.json")
  fi
  if ! node "$NORMALIZE_SCRIPT" \
    --tier full \
    --repo "$REPO_NAME" \
    --ref "$REF_NAME" \
    --sha "$SHA" \
    --workflow "$WORKFLOW_NAME" \
    --run-id "$RUN_ID" \
    --run-url "$RUN_URL" \
    --branch "$BRANCH" \
    --started-at "$STARTED_AT" \
    --finished-at "$finished_at" \
    --platform linux \
    --runner github-actions \
    --out "$RUN_DIR/test-run-summary.json" \
    ${quarantine_args[@]+"${quarantine_args[@]}"} \
    "${fragment_args[@]}" 2>&1 | tee "$LOG_DIR/normalize.log"; then
    local normalize_rc=${PIPESTATUS[0]}
    echo "--- normalize failed (exit ${normalize_rc})" >&2
    local fallback="$RUN_DIR/normalize-fallback.json"
    write_generic_failure "on-demand-e2e" "On-demand E2E report normalization" \
      "Failed to normalize On-demand E2E report fragments; see logs/normalize.log" "$fallback"
    node "$NORMALIZE_SCRIPT" \
      --tier full \
      --repo "$REPO_NAME" \
      --ref "$REF_NAME" \
      --sha "$SHA" \
      --workflow "$WORKFLOW_NAME" \
      --run-id "$RUN_ID" \
      --run-url "$RUN_URL" \
      --branch "$BRANCH" \
      --started-at "$STARTED_AT" \
      --finished-at "$finished_at" \
      --platform linux \
      --runner github-actions \
      --out "$RUN_DIR/test-run-summary.json" \
      ${quarantine_args[@]+"${quarantine_args[@]}"} \
      --fragment "generic:on-demand-e2e:$fallback" \
      2>&1 | tee "$LOG_DIR/normalize-fallback.log" || true
    OVERALL_RC=1
  fi
  if [[ -f "$RUN_DIR/test-run-summary.json" ]]; then
    node "$SUMMARY_SCRIPT" --summary "$RUN_DIR/test-run-summary.json" \
      --out "$RUN_DIR/test-run-summary.md" > "$LOG_DIR/summary.log" 2>&1 || true
  fi
}

needs_web_stack="$(jq -r '[.suites[]? | select(.suite == "web" or .suite == "management-web")] | length > 0' "$SELECTION_FILE")"
if [[ "$needs_web_stack" == "true" ]]; then
  if ! run_logged e2e-deps make e2e_deps; then
    SETUP_FAILED=1
    SETUP_ERROR="make e2e_deps failed; see logs/e2e-deps.log"
    OVERALL_RC=1
  fi
  # Web/management-web use local Playwright on the free Linux runner.
  run_web_phase web @podverse/web
  run_web_phase management-web @podverse/management-web
  if [[ "$SETUP_FAILED" -eq 0 ]]; then
    bash "$CLEANUP_SCRIPT" --scope web > /dev/null 2>&1 || true
  fi
fi

# Mobile flows use the provider-neutral device-cloud adapter, one standard device per platform.
while IFS= read -r platform; do
  [[ -n "$platform" ]] || continue
  run_mobile_platform "$platform"
done < <(jq -r '.suites[]? | select(.suite == "mobile") | .platform' "$SELECTION_FILE" | sort -u)

write_manifest
normalize_run_report
exit "$OVERALL_RC"
