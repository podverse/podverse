---
name: feature-implementation-testing
description: Use when adding a page or flow in api, management-api, web, or management-web. Include the integration or end-to-end test for that surface.
version: 1.0.0
---

# Feature Implementation Testing Requirement

When **creating or implementing plans** for features that touch `apps/api`, `apps/management-api`, `apps/web`, or `apps/management-web`, adding or updating the corresponding tests is a **requirement**, not optional.

**Terminology:** **Integration tests** = api/management-api (Vitest, no browser). **E2E tests** = web/management-web (Playwright, browser).

## Running supported checks (org-sandbox)

Agents run narrow API integration and web/management-web Playwright E2E themselves inside
`org-sandbox` whenever the container test stack supports it, using the repo make targets; do not
defer those checks to the operator by default. The image bakes Playwright Chromium at
`/opt/ms-playwright` (`PLAYWRIGHT_BROWSERS_PATH`), and the test services use the host-owned
shared backing services with slot-isolated test DBs and no host Playwright browser or Docker
socket. Hand off only genuinely operator-only steps (host devices/Maestro, BrowserStack/cloud,
secrets/credentials, or an environment gap) and report the exact missing capability as a setup
gap to fix/report instead of claiming operator-only.

## Requirement by app

- **api / management-api**: Add or update **integration tests** (see **api-testing**). If the change affects UI in web or management-web, also add or update the relevant **E2E tests** (see **e2e-page-tests**).
- **web / management-web**: Add or update **E2E tests** (see **e2e-page-tests**, **e2e-crud-state-matrix** as applicable).

## When this applies

- Implementing a plan file that touches any of the four apps.
- Implementing a feature (with or without a plan) that makes meaningful changes to api, management-api, web, or management-web.

## Planning vs implementation

- **Plan creation phase:** Do not implement product code or tests. Include explicit testing work in the plan steps (integration tests for api/management-api changes, E2E tests for web/management-web changes).
- **Implementation phase:** Add or update the actual test files as required by this policy.
- **Completion:** Before reporting complete or handing off, run the completion health check in **response-ending-make-verify**: run the guidance check after guidance edits, inspect PR checks after pushing or updating the PR, fix agent-fixable failures, and verify clean/pushed/current handoff.

Apply the relevant skill for _how_ to write the tests (api-testing for integration tests, e2e-page-tests for Playwright specs).

## Test command reference

| Script                 | What it runs                                                                  | Services needed                                       |
| ---------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| `npm run test:unit`    | Vitest in packages and apps (excludes api/management-api)                     | None                                                  |
| `npm run test:e2e:api` | `check-test-requirements` then Vitest in apps/api + apps/management-api       | Shared backing Postgres/Valkey (`make test_deps`)      |
| `npm run test:e2e:web` | `make e2e_test_playwright` (Playwright: web + management-web; not API Vitest) | Pairs with `test:e2e:api` in `npm test`               |
| `npm run test:reports` | `test:unit` then `test:e2e:api` then `test:e2e:web:reports`                   | All tiers                                             |
| `npm test`             | `test:unit` then `test:e2e:api` then `test:e2e:web`                           | All tiers                                             |
