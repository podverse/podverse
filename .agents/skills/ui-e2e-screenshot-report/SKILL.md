---
name: ui-e2e-screenshot-report
description: Use when adding a page or flow that needs an end-to-end screenshot report.
version: 1.1.0
---

# UI Change E2E Screenshot Report

Use this skill when you modify **visual or interactive UI** in:

- `apps/web/src/**`
- `apps/management-web/src/**`
- `packages/ui/src/**` (when behavior or layout affects web or management-web)

## Agent verification (UI changes)

Run a targeted screenshot report yourself inside `org-sandbox` using the repo make targets
whenever the container test stack supports it; do not defer supported E2E checks to the
operator by default. The image provides Playwright Chromium at `/opt/ms-playwright`
(`PLAYWRIGHT_BROWSERS_PATH`), and the targets use shared backing services and slot-isolated test
DBs with no host Playwright browser or Docker socket.

1. Pick the **narrowest** spec that covers the changed surface (add or update the spec when behavior changed; see **e2e-page-tests**).
2. Run the matching make target from the repo root inside `org-sandbox`.
3. Review the report hub:
   - Primary: `.artifacts/e2e-reports/latest/index.html` (hub — cards open each slot in a new tab)
   - Slot deep links still work: `.artifacts/e2e-reports/latest/web/index.html` or
     `.artifacts/e2e-reports/latest/management-web/index.html`
   - Also mention the concrete timestamped path printed by make when useful.

If the sandbox or consumer test stack lacks a required capability, report the exact missing
capability as a setup gap to fix/report, not an automatic operator handoff. Hand off the command
only when the check is genuinely operator-only or unsupported, and say why.

Before reporting complete or handing off, run the completion health check in
**response-ending-make-verify**: run the guidance check after guidance edits, inspect PR checks
after pushing or updating, fix agent-fixable failures, and verify clean/pushed/current handoff.

## Commands

- Web: `make e2e_test_web_report_spec SPEC=e2e/<spec>.spec.ts`
- Management-web: `make e2e_test_management_web_report_spec SPEC=e2e/<spec>.spec.ts`
- Both apps: `make e2e_test_report_scoped WEB_SPEC=e2e/<web>.spec.ts MGMT_SPEC=e2e/<mgmt>.spec.ts`

Use `SPEC` paths relative to the app `e2e/` folder (e.g. `e2e/cookie-consent-enabled.spec.ts`), not `apps/web/e2e/...`, unless your Makefile target docs say otherwise.

Do **not** use `npx playwright test` directly; make handles seed, deps, report output, and
container-safe service checks.

## API gate

Do **not** add `E2E_API_GATE_MODE=on` unless the change also requires API integration tests.

## Response format

Report the targeted run result and the report hub under `.artifacts/e2e-reports/latest/index.html`
(slot links open in new tabs). If the report could not run, end the response with a fenced `bash`
block containing only the exact unrun command and the missing capability. Reports do not open a
browser automatically. Include `E2E_OPEN_REPORT=1` only when the operator asked for the browser
to open, and `E2E_STEP_SCREENSHOTS=false` when screenshots are not needed.

## When this skill does not apply

- API-only, workers, ORM, or config-only changes with no UI impact: follow **response-ending-make-verify**.
- Documentation-only edits under `docs/` with no component changes.
