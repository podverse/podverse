---
name: mobile-e2e-screenshots
description: Use when adding a Podverse mobile screen or flow that needs a Maestro report, or when diagnosing a mobile E2E failure from the slot report.
---

# Mobile E2E reports

Maestro is the mobile end-to-end runner. The operator runs it. End the response with the focused
command and the slot report paths. Do not put a leave-running Metro in that block. Do not use
Playwright or `make e2e_*`.

Report layout and flow-authoring notes are in [reference.md](reference.md). Reports do not open
automatically; add `--open-report` or `E2E_OPEN_REPORT=1` only when the operator wants the browser
opened.
