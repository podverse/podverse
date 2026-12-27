#!/usr/bin/env bash
# Run one nightly web/API job slice, writing normalizer fragments and raw reports
# under NIGHTLY_ARTIFACT_DIR (default .artifacts/nightly/<job-id>) for the report job.
# Usage: bash scripts/ci/run-nightly-web-api.sh <unit|api-integration|web-e2e|web-variants-mgmt>
#   web-e2e requires NIGHTLY_SHARD=<index>/<total> (for example 1/4).

set -uo pipefail

MODE="${1:-}"
case "$MODE" in
  unit | api-integration | web-e2e | web-variants-mgmt) ;;
  *)
    echo "Usage: bash scripts/ci/run-nightly-web-api.sh <unit|api-integration|web-e2e|web-variants-mgmt>" >&2
    exit 2
    ;;
esac

JOB_ID="$MODE"
SHARD_INDEX=""
SHARD_TOTAL=""
if [[ "$MODE" == "web-e2e" ]]; then
  SHARD_SPEC="${NIGHTLY_SHARD:-}"
  if [[ "$SHARD_SPEC" =~ ^([1-9][0-9]*)/([1-9][0-9]*)$ ]]; then
    SHARD_INDEX="${BASH_REMATCH[1]}"
    SHARD_TOTAL="${BASH_REMATCH[2]}"
    if ((SHARD_INDEX > SHARD_TOTAL)); then
      echo "Error: NIGHTLY_SHARD index must be <= total (got: ${SHARD_SPEC})." >&2
      exit 2
    fi
  else
    echo "Error: web-e2e requires NIGHTLY_SHARD=<index>/<total> (got: ${SHARD_SPEC:-empty})." >&2
    exit 2
  fi
  JOB_ID="web-e2e-shard-${SHARD_INDEX}"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

ARTIFACT_DIR="${NIGHTLY_ARTIFACT_DIR:-.artifacts/nightly/${JOB_ID}}"
case "$ARTIFACT_DIR" in
  /*) ;;
  *) ARTIFACT_DIR="$REPO_ROOT/$ARTIFACT_DIR" ;;
esac
FRAGMENT_DIR="$ARTIFACT_DIR/fragments"
REPORT_DIR="$ARTIFACT_DIR/e2e-reports"
LOG_DIR="$ARTIFACT_DIR/logs"
FRAGMENT_TSV="$ARTIFACT_DIR/fragments.tsv"

rm -rf "$ARTIFACT_DIR"
mkdir -p "$FRAGMENT_DIR" "$REPORT_DIR" "$LOG_DIR"
: > "$FRAGMENT_TSV"

export CI="${CI:-true}"
export NO_COLOR=1
export PLAYWRIGHT_HTML_OPEN=never
export E2E_STEP_SCREENSHOTS="${E2E_STEP_SCREENSHOTS:-false}"

OVERALL_RC=0
MANIFEST_WRITTEN=0
FAILED_SUITES=""

relative_to_artifact() {
  local path="$1"
  case "$path" in
    "$ARTIFACT_DIR"/*) printf '%s\n' "${path#"$ARTIFACT_DIR"/}" ;;
    "$REPO_ROOT"/*) printf '%s\n' "${path#"$REPO_ROOT"/}" ;;
    *) printf '%s\n' "$path" ;;
  esac
}

record_fragment() {
  local adapter="$1"
  local suite_id="$2"
  local path="$3"
  local relative=""
  relative="$(relative_to_artifact "$path")"
  printf '%s\t%s\t%s\n' "$adapter" "$suite_id" "$relative" >> "$FRAGMENT_TSV"
}

write_manifest() {
  if [[ "$MANIFEST_WRITTEN" -eq 1 ]]; then
    return 0
  fi
  MANIFEST_WRITTEN=1
  node - "$FRAGMENT_TSV" "$ARTIFACT_DIR/manifest.json" "$JOB_ID" << 'NODE'
const fs = require('node:fs');
const [tsvPath, outPath, job] = process.argv.slice(2);
const fragments = [];
if (fs.existsSync(tsvPath)) {
  for (const line of fs.readFileSync(tsvPath, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const [adapter, suiteId, path] = line.split('\t');
    if (!adapter || !path) continue;
    fragments.push({ adapter, suiteId: suiteId || null, path });
  }
}
fs.writeFileSync(
  outPath,
  `${JSON.stringify({ job, fragments }, null, 2)}\n`,
  'utf8',
);
NODE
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
  record_fragment generic "$suite_id" "$out_path"
}

cleanup() {
  local status=$?
  trap - EXIT
  write_manifest > /dev/null 2>&1 || true
  bash "$REPO_ROOT/scripts/ci/cleanup-nightly-services.sh" --scope web-api > /dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

utc_timestamp() {
  date -u +%H:%M:%S
}

stage_banner() {
  printf '[%s UTC] Starting %s\n' "$(utc_timestamp)" "$1"
}

emit_pass_summary() {
  local suite="$1"
  local counts="$2"
  local duration="$3"
  printf 'PASS | %s | %s | %ss\n' "$suite" "$counts" "$duration"
}

emit_failure_summary() {
  local suite="$1"
  local counts="$2"
  local duration="$3"
  printf 'FAIL | %s | %s | %ss\n' "$suite" "$counts" "$duration" >&2
}

emit_error() {
  local title="$1"
  local message="$2"
  printf '::error title=%s::%s\n' "$title" "$message" >&2
}

print_log_tail() {
  local log_file="$1"
  local relative="${log_file#"$REPO_ROOT"/}"
  echo "--- failure tail: ${relative} (last 40 lines) ---" >&2
  if [[ -f "$log_file" ]]; then
    tail -n 40 "$log_file" >&2 || true
  fi
}

report_failure() {
  local suite="$1"
  local rc="$2"
  local counts="$3"
  local duration="$4"
  local log_file="$5"
  OVERALL_RC=1
  FAILED_SUITES="${FAILED_SUITES:+$FAILED_SUITES }$suite"
  emit_failure_summary "$suite" "$counts" "$duration"
  emit_error "$suite" "${suite} failed (exit ${rc}); full log: ${log_file#"$REPO_ROOT"/}"
  print_log_tail "$log_file"
}

RUN_RC=0
RUN_DURATION=0
RUN_LOG=""

run_captured_in() {
  local cwd="$1"
  local name="$2"
  shift 2
  local log_file="$LOG_DIR/${name}.log"
  local started elapsed
  started="$(date +%s)"
  (cd "$cwd" && "$@") > "$log_file" 2>&1
  RUN_RC=$?
  elapsed=$(($(date +%s) - started))
  RUN_DURATION="$elapsed"
  RUN_LOG="$log_file"
  return "$RUN_RC"
}

run_captured() {
  local name="$1"
  shift
  run_captured_in "$REPO_ROOT" "$name" "$@"
}

run_named_step() {
  local name="$1"
  shift
  run_captured "$name" "$@"
  local rc=$RUN_RC
  local duration=$RUN_DURATION
  local log_file=$RUN_LOG
  if [[ "$rc" -eq 0 ]]; then
    emit_pass_summary "$name" "n/a" "$duration"
  else
    report_failure "$name" "$rc" "n/a" "$duration" "$log_file"
  fi
  return "$rc"
}

vitest_counts() {
  local out_file="$1"
  node - "$out_file" << 'NODE'
const fs = require('node:fs');
const [outPath] = process.argv.slice(2);
try {
  const data = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  const total = Number(data.numTotalTests ?? 0);
  const passed = Number(data.numPassedTests ?? 0);
  const failed = Number(data.numFailedTests ?? 0);
  const skipped = Number(data.numPendingTests ?? 0) + Number(data.numTodoTests ?? 0);
  process.stdout.write(`${passed} passed, ${failed} failed, ${skipped} skipped (${total} total)`);
} catch {
  process.stdout.write('n/a');
}
NODE
}

playwright_counts() {
  local sidecar="$1"
  node - "$sidecar" << 'NODE'
const fs = require('node:fs');
const [sidecarPath] = process.argv.slice(2);
try {
  const data = JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
  const stats = data?.stats ?? {};
  const expected = Number(stats.expected ?? 0);
  const flaky = Number(stats.flaky ?? 0);
  const unexpected = Number(stats.unexpected ?? 0);
  const skipped = Number(stats.skipped ?? 0);
  process.stdout.write(`${expected + flaky} passed, ${unexpected} failed, ${skipped} skipped`);
} catch {
  process.stdout.write('n/a');
}
NODE
}

vitest_bin_for() {
  local workspace="$1"
  if [[ -x "$REPO_ROOT/$workspace/node_modules/.bin/vitest" ]]; then
    printf '%s\n' "$REPO_ROOT/$workspace/node_modules/.bin/vitest"
  else
    printf '%s\n' "$REPO_ROOT/node_modules/.bin/vitest"
  fi
}

run_vitest_workspace() {
  local label="$1"
  local workspace="$2"
  local out_file="$3"
  local config="${4:-}"
  local pass_with_no_tests="${5:-0}"
  local bin=""
  bin="$(vitest_bin_for "$workspace")"
  local -a cmd=("$bin" run --reporter=default --reporter=json "--outputFile.json=$out_file")
  if [[ "$pass_with_no_tests" == '1' ]]; then
    cmd+=(--passWithNoTests)
  fi
  if [[ -n "$config" ]]; then
    cmd+=(--config "$config")
  fi
  run_captured_in "$REPO_ROOT/$workspace" "$label" "${cmd[@]}"
  local rc=$RUN_RC
  local duration=$RUN_DURATION
  local log_file=$RUN_LOG
  local counts="n/a"
  if [[ -f "$out_file" ]]; then
    counts="$(vitest_counts "$out_file")"
  fi
  if [[ "$rc" -eq 0 ]]; then
    emit_pass_summary "$label" "$counts" "$duration"
  else
    report_failure "$label" "$rc" "$counts" "$duration" "$log_file"
  fi
  return "$rc"
}

list_workspaces_with_tests() {
  node -e '
const fs = require("node:fs");
const path = require("node:path");
const rootPkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const patterns = Array.isArray(rootPkg.workspaces)
  ? rootPkg.workspaces
  : Array.isArray(rootPkg.workspaces?.packages)
    ? rootPkg.workspaces.packages
    : [];
function expand(pattern, index = 0) {
  const parts = pattern.split("/");
  function walk(current, partIndex) {
    if (partIndex === parts.length) {
      const pkgPath = path.join(current, "package.json");
      return fs.existsSync(pkgPath) ? [current] : [];
    }
    const part = parts[partIndex];
    if (part === "*") {
      if (!fs.existsSync(current)) return [];
      const found = [];
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          found.push(...walk(path.join(current, entry.name), partIndex + 1));
        }
      }
      return found;
    }
    return walk(path.join(current, part), partIndex + 1);
  }
  return walk(".", 0);
}
const seen = new Set();
for (const pattern of patterns) {
  for (const workspace of expand(pattern)) {
    if (seen.has(workspace)) continue;
    seen.add(workspace);
    if (workspace === "apps/api" || workspace === "apps/management-api") continue;
    const pkgPath = path.join(workspace, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const script = pkg.scripts && pkg.scripts.test;
    if (typeof script !== "string" || script.trim() === "") continue;
    process.stdout.write(`${workspace}\t${script}\n`);
  }
}
'
}

run_unit_tests() {
  stage_banner "unit tests"
  local list=""
  if ! list="$(list_workspaces_with_tests)"; then
    write_generic_failure unit "unit workspace discovery" "Could not resolve npm workspaces" "$FRAGMENT_DIR/unit-discovery-fallback.json"
    return
  fi
  local ws=""
  local script=""
  while IFS=$'\t' read -r ws script; do
    [[ -n "$ws" ]] || continue
    local safe=""
    safe="$(printf '%s' "$ws" | tr '/.' '--')"
    if printf '%s' "$script" | grep -q 'vitest'; then
      local out_file="$FRAGMENT_DIR/unit-${safe}.json"
      local pass_flag=0
      if printf '%s' "$script" | grep -q -- '--passWithNoTests'; then
        pass_flag=1
      fi
      run_vitest_workspace "unit-${safe}" "$ws" "$out_file" "" "$pass_flag" || true
      if [[ -f "$out_file" ]]; then
        record_fragment vitest unit "$out_file"
      else
        write_generic_failure unit "unit workspace ${ws}" "Vitest did not write JSON output; see logs/unit-${safe}.log" "$FRAGMENT_DIR/unit-${safe}-fallback.json"
      fi
    else
      if ! run_named_step "unit-${safe}" npm run test -w "$ws"; then
        write_generic_failure unit "unit workspace ${ws}" "npm run test -w ${ws} failed; see logs/unit-${safe}.log" "$FRAGMENT_DIR/unit-${safe}-fallback.json"
      fi
    fi
  done <<< "$list"

  local mobile_out="$FRAGMENT_DIR/mobile-unit.json"
  run_captured mobile-unit npm --prefix apps/mobile run test -- --reporter=default --reporter=json "--outputFile.json=$mobile_out"
  local mobile_rc=$RUN_RC
  local mobile_duration=$RUN_DURATION
  local mobile_log=$RUN_LOG
  local mobile_counts="n/a"
  if [[ -f "$mobile_out" ]]; then
    mobile_counts="$(vitest_counts "$mobile_out")"
  fi
  if [[ "$mobile_rc" -eq 0 ]]; then
    emit_pass_summary mobile-unit "$mobile_counts" "$mobile_duration"
  else
    report_failure mobile-unit "$mobile_rc" "$mobile_counts" "$mobile_duration" "$mobile_log"
  fi
  if [[ -f "$mobile_out" ]]; then
    record_fragment vitest mobile-unit "$mobile_out"
  else
    write_generic_failure mobile-unit "mobile unit tests" "Mobile Vitest did not write JSON output; see logs/mobile-unit.log" "$FRAGMENT_DIR/mobile-unit-fallback.json"
  fi
}

run_api_tests() {
  stage_banner "API integration"
  local api_out="$FRAGMENT_DIR/api-integration-app.json"
  run_vitest_workspace api-integration-app apps/api "$api_out" "" 0 || true
  if [[ -f "$api_out" ]]; then
    record_fragment vitest api-integration "$api_out"
  else
    write_generic_failure api-integration "apps/api integration tests" "Vitest did not write JSON output; see logs/api-integration-app.log" "$FRAGMENT_DIR/api-integration-app-fallback.json"
  fi

  local mgmt_out="$FRAGMENT_DIR/api-integration-management.json"
  run_vitest_workspace api-integration-management apps/management-api "$mgmt_out" "" 0 || true
  if [[ -f "$mgmt_out" ]]; then
    record_fragment vitest api-integration "$mgmt_out"
  else
    write_generic_failure api-integration "apps/management-api integration tests" "Vitest did not write JSON output; see logs/api-integration-management.log" "$FRAGMENT_DIR/api-integration-management-fallback.json"
  fi

  local mgmt_real_out="$FRAGMENT_DIR/api-integration-management-real.json"
  run_vitest_workspace api-integration-management-real apps/management-api "$mgmt_real_out" vitest.admin-session.real.config.ts 0 || true
  if [[ -f "$mgmt_real_out" ]]; then
    record_fragment vitest api-integration "$mgmt_real_out"
  else
    write_generic_failure api-integration "apps/management-api admin-session integration tests" "Vitest did not write JSON output; see logs/api-integration-management-real.log" "$FRAGMENT_DIR/api-integration-management-real-fallback.json"
  fi
}

read_spec_order() {
  local file="$1"
  if [[ -f "$REPO_ROOT/$file" ]]; then
    tr '\n' ';' < "$REPO_ROOT/$file"
  fi
}

read_web_e2e_build_env_prefix() {
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e '
    import { buildE2eWebAppEnvPrefix } from "./apps/web/playwright.e2e-server-env.ts";
    process.stdout.write(buildE2eWebAppEnvPrefix());
  '
}

read_management_web_e2e_build_env_prefix() {
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e '
    import { MANAGEMENT_WEB_ENV_FOR_PLAYWRIGHT } from "./apps/management-web/playwright.management-api-env.ts";
    process.stdout.write(MANAGEMENT_WEB_ENV_FOR_PLAYWRIGHT);
  '
}

# Build the API, sidecar, and standalone Next app(s) once before Playwright runs.
# Variants then start with E2E_SKIP_BUILD=1 and their own runtime env vars.
# Usage: prepare_playwright_build [all|web|management-web]
prepare_playwright_build() (
  set -euo pipefail
  local target="${1:-all}"
  case "$target" in
    all | web | management-web) ;;
    *)
      echo "Usage: prepare_playwright_build [all|web|management-web]" >&2
      exit 2
      ;;
  esac
  npm run build -w @podverse/helpers-config

  if [[ "$target" == "web" || "$target" == "all" ]]; then
    npm run build -w @podverse/api
    npm run build -w @podverse/web-sidecar

    local web_build_env_prefix
    web_build_env_prefix="$(read_web_e2e_build_env_prefix)"
    eval "$web_build_env_prefix NEXT_PUBLIC_CUSTOM_THEMES_URL= RUNTIME_CONFIG_URL= npm run build -w @podverse/web"
    npm run postbuild:standalone -w @podverse/web
  fi

  if [[ "$target" == "management-web" || "$target" == "all" ]]; then
    npm run build -w @podverse/management-api
    npm run build -w @podverse/management-web-sidecar

    local management_web_build_env_prefix
    management_web_build_env_prefix="$(read_management_web_e2e_build_env_prefix)"
    eval "$management_web_build_env_prefix NEXT_PUBLIC_CUSTOM_THEMES_URL= RUNTIME_CONFIG_URL= npm run build -w @podverse/management-web"
    npm run postbuild:standalone -w @podverse/management-web
  fi
)

run_playwright_variant() {
  local suite_id="$1"
  local dir_name="$2"
  local script_name="$3"
  local workspace="$4"
  local spec_order="$5"
  shift 5
  local -a extra_args=("$@")
  local out_dir="$REPORT_DIR/$dir_name"
  local output_dir="$ARTIFACT_DIR/playwright-results/$dir_name"
  mkdir -p "$out_dir"
  stage_banner "Playwright ${suite_id}"
  run_captured "playwright-${suite_id}" \
    env CI="$CI" \
    E2E_SKIP_BUILD=1 \
    PLAYWRIGHT_HTML_OUTPUT_DIR="$out_dir" \
    E2E_STEP_SCREENSHOTS="$E2E_STEP_SCREENSHOTS" \
    PLAYWRIGHT_HTML_OPEN=never \
    E2E_SPEC_ORDER="$spec_order" \
    npm run "$script_name" -w "$workspace" -- --reporter=../../scripts/e2e-html-steps-reporter.ts "--output=$output_dir" ${extra_args[@]+"${extra_args[@]}"}
  local rc=$RUN_RC
  local duration=$RUN_DURATION
  local log_file=$RUN_LOG
  local sidecar="$out_dir/playwright.json"
  local counts="n/a"
  if [[ -f "$sidecar" ]]; then
    counts="$(playwright_counts "$sidecar")"
  fi
  if [[ "$rc" -eq 0 ]]; then
    emit_pass_summary "playwright-${suite_id}" "$counts" "$duration"
  else
    report_failure "playwright-${suite_id}" "$rc" "$counts" "$duration" "$log_file"
  fi
  if [[ -f "$sidecar" ]]; then
    record_fragment playwright "$suite_id" "$sidecar"
    if [[ "$rc" -ne 0 ]]; then
      if ! node -e '
const fs = require("node:fs");
const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const unexpected = Number(data?.stats?.unexpected ?? 0);
process.exit(unexpected > 0 ? 0 : 1);
' "$sidecar"; then
        write_generic_failure "$suite_id" "Playwright runner ${suite_id}" "Playwright exited ${rc} without reporting a failed test; see logs/playwright-${suite_id}.log" "$FRAGMENT_DIR/playwright-${suite_id}-runner-fallback.json"
      fi
    fi
  else
    write_generic_failure "$suite_id" "Playwright suite ${suite_id}" "Playwright did not write playwright.json; see logs/playwright-${suite_id}.log" "$FRAGMENT_DIR/playwright-${suite_id}-fallback.json"
  fi
}

run_e2e_hub_report() {
  if ! run_named_step e2e-report-hub node "$REPO_ROOT/scripts/e2e-html-hub-report.mjs" "$REPORT_DIR"; then
    echo "Warning: E2E HTML report hub generation failed." >&2
  fi
}

run_web_e2e_shard() {
  local web_order=""
  web_order="$(read_spec_order makefiles/local/e2e-spec-order-web.txt)"
  run_playwright_variant web web test:e2e @podverse/web "$web_order" "--shard=${SHARD_INDEX}/${SHARD_TOTAL}"
  run_e2e_hub_report
}

run_web_variant_suites() {
  run_playwright_variant web-cloudflare-enabled web-cloudflare-enabled test:e2e:cloudflare-enabled @podverse/web ""
  run_playwright_variant web-cookie-consent-enabled web-cookie-consent-enabled test:e2e:cookie-consent-enabled @podverse/web ""
  run_playwright_variant web-signup-enabled web-signup-enabled test:e2e:signup-enabled @podverse/web ""
  run_playwright_variant web-custom-themes-native web-custom-themes-native test:e2e:custom-themes-native @podverse/web ""
  run_playwright_variant web-custom-themes-remote web-custom-themes-remote test:e2e:custom-themes-remote @podverse/web ""
  run_playwright_variant web-custom-themes-combo web-custom-themes-combo test:e2e:custom-themes-combo @podverse/web ""
  run_playwright_variant web-catalog-restricted web-catalog-restricted test:e2e:catalog-restricted @podverse/web ""
}

run_management_web_suites() {
  local mgmt_order=""
  mgmt_order="$(read_spec_order makefiles/local/e2e-spec-order-management-web.txt)"
  run_playwright_variant management-web management-web test:e2e @podverse/management-web "$mgmt_order"
  run_playwright_variant management-web-cloudflare-enabled management-web-cloudflare-enabled test:e2e:cloudflare-enabled @podverse/management-web ""
}

run_unit_job() {
  run_unit_tests
}

run_api_integration_job() {
  stage_banner "deps/seed"
  if run_named_step e2e-deps make e2e_deps && run_named_step e2e-seed make e2e_seed; then
    run_api_tests
  else
    write_generic_failure api-integration "nightly API integration setup" "make e2e_deps or e2e_seed failed; see logs/e2e-deps.log and logs/e2e-seed.log" "$FRAGMENT_DIR/api-integration-setup-fallback.json"
  fi
}

run_web_e2e_job() {
  stage_banner "deps/seed"
  if run_named_step e2e-deps make e2e_deps && run_named_step seed-web env EMBED_DEMO_WEB_ORIGIN=http://localhost:4032 node tools/web/seed-e2e.mjs; then
    if run_named_step prebuild-web-e2e prepare_playwright_build web; then
      run_web_e2e_shard
    else
      write_generic_failure web "Nightly web E2E prebuild" "Prebuilding E2E artifacts failed; see logs/prebuild-web-e2e.log" "$FRAGMENT_DIR/web-e2e-prebuild-fallback.json"
    fi
  else
    write_generic_failure web "Nightly web E2E shard ${SHARD_INDEX}/${SHARD_TOTAL} setup" "make e2e_deps or web seed failed; see logs/e2e-deps.log and logs/seed-web.log" "$FRAGMENT_DIR/web-e2e-setup-fallback.json"
  fi
}

run_web_variants_and_mgmt_job() {
  stage_banner "deps/seed"
  if run_named_step e2e-deps make e2e_deps && run_named_step seed-web env EMBED_DEMO_WEB_ORIGIN=http://localhost:4032 node tools/web/seed-e2e.mjs && run_named_step seed-management-web node tools/management-web/seed-e2e.mjs; then
    if run_named_step prebuild-web-variants prepare_playwright_build all; then
      run_web_variant_suites
      run_management_web_suites
      run_e2e_hub_report
    else
      write_generic_failure web-variants-mgmt "nightly web variants prebuild" "Prebuilding E2E artifacts failed; see logs/prebuild-web-variants.log" "$FRAGMENT_DIR/web-variants-mgmt-prebuild-fallback.json"
    fi
  else
    write_generic_failure web-variants-mgmt "nightly web variants and management-web setup" "make e2e_deps or seeds failed; see logs/e2e-deps.log, logs/seed-web.log, and logs/seed-management-web.log" "$FRAGMENT_DIR/web-variants-mgmt-setup-fallback.json"
  fi
}

case "$MODE" in
  unit) run_unit_job ;;
  api-integration) run_api_integration_job ;;
  web-e2e) run_web_e2e_job ;;
  web-variants-mgmt) run_web_variants_and_mgmt_job ;;
esac

if [[ -n "$FAILED_SUITES" ]]; then
  echo "Failed suites: ${FAILED_SUITES}" >&2
fi
write_manifest
exit "$OVERALL_RC"
