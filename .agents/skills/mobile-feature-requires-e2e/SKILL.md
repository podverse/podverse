---
name: mobile-feature-requires-e2e
description: Use when adding a Podverse mobile screen or flow that a person sees or uses. Add or update the Maestro flow in the same change. The operator runs the report.
---

# Mobile UI changes include a Maestro flow

When a change introduces or modifies user-facing behavior in `apps/mobile/src/**`, include
matching mobile E2E coverage in the same change.

## Required for mobile UI behavior changes

- Add or update a Maestro flow under `apps/mobile/e2e/<area>.yaml` that covers the changed
  behavior.
- Ensure the flow captures screenshots (`takeScreenshot`) for key checkpoints.
- After `launchApp` + `clearState`, enter Metro via `runFlow: shared/connect-dev-client.yaml`
  before asserting app screens. The Expo Dev Client launcher is not the app UI.
- The operator runs Maestro. End the implementation response with the most focused command:
  - `npm run mobile:e2e:test -- <area>` (narrowest flow), plus slot `open` paths
  - Leave-running Metro and device tabs stay out of that block
- Point at per-slot HTML:
  - `.artifacts/mobile-e2e-reports/latest/index.html` (hub)
  - `.artifacts/mobile-e2e-reports/latest/ios-phone/index.html`
  - `.artifacts/mobile-e2e-reports/latest/android-phone/index.html`
  - tablet slots (`ios-tablet`, `android-tablet`) when those devices are in the matrix

Before reporting complete or handing off, run the completion health check in
**response-ending-make-verify** (guidance check after guidance edits, PR checks after any push
or update, fix agent-fixable failures, clean/pushed/current handoff).

## Debug with reports

When diagnosing a mobile E2E failure, read the failing slot report (error text and screenshots)
before changing code. See **mobile-e2e-screenshots**.

## Not required

- Pure docs updates with no mobile UI or runtime behavior change.
- Refactors that do not alter user-observable behavior and already have equivalent flow coverage.

## Do not

- Do not use Playwright for mobile E2E.
- Do not use web or management-web `make e2e_*` targets for mobile flows.

## Related

- **mobile-e2e-screenshots**
- **mobile-master-plan-phasing**
- [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md)
