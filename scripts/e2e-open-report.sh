#!/usr/bin/env bash
# Open an E2E HTML report only when the operator explicitly opted in.
# Usage: E2E_OPEN_REPORT=1 bash scripts/e2e-open-report.sh <report-path>
set -euo pipefail

case "${E2E_OPEN_REPORT:-0}" in
1 | true | TRUE | True | yes | YES | Yes) ;;
*) exit 0 ;;
esac

report_path="${1:-}"
if [[ -z "$report_path" || ! -f "$report_path" ]]; then
  exit 0
fi

if command -v open >/dev/null 2>&1; then
  open "$report_path" 2>/dev/null || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$report_path" >/dev/null 2>&1 || true
else
  exit 0
fi

echo "Opened E2E report: $report_path"
