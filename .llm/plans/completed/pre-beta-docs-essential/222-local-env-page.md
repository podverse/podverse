**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Local env page

`docs/development/env/LOCAL-ENV-OVERRIDES.md` is the one local-setup env page: home overrides, link, setup, and a new work tree. Keep that procedure. Point the PayPal buyer-file row at the page that actually has those steps, and point readers at the variable catalogs.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `apps/api/ENV.md`, `apps/web/ENV.md`, `apps/workers/ENV.md`, `apps/management-api/ENV.md`, `apps/management-web/ENV.md`, `tools/web-perf/lighthouse/docker/env/ENV.md`, or `docs/QUICKSTART.md`.

## Rows

R1, R2, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

`docs/billing/BILLING-PAYPAL-SANDBOX-CHECKOUT.md` `## Opt-in order spec` (`#opt-in-order-spec`) is already the page for the buyer email, the buyer password, and `make e2e_test_web_paypal_sandbox`. Area C does not edit this env page.

## Files

- docs/development/env/LOCAL-ENV-OVERRIDES.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. The page stays at `docs/development/env/LOCAL-ENV-OVERRIDES.md`. Do not delete it. Do not add a second env page.

## Leave

This page is the short path for home overrides. Do not shorten `## Recommended flow (one consistent process)`, `## New work tree or clone`, `## Start a feature in a new work tree (one command)`, `## Override files and which apps they affect`, or `### Web and Management Web env file split`.

Do not rename `## Start a feature in a new work tree (one command)`. Plan 225 links `#start-a-feature-in-a-new-work-tree-one-command`.

`tools/qa/ENV.md` is deleted by plan 154 and has no replacement. Do not link it. Do not mention it.

## PayPal buyer file

In the override table, the `billing-e2e.env` row links to `/docs/billing/BILLING-PAYPAL-SANDBOX.md`. The buyer email, the buyer password, and `make e2e_test_web_paypal_sandbox` are in `docs/billing/BILLING-PAYPAL-SANDBOX-CHECKOUT.md` under `## Opt-in order spec`.

Change only that link. The row's other words stay, including `E2E_PAYPAL_SANDBOX_BUYER_EMAIL`, `E2E_PAYPAL_SANDBOX_BUYER_PASSWORD`, and the statement that `make local_env_setup` does not apply the file.

New link:

```markdown
[BILLING-PAYPAL-SANDBOX-CHECKOUT.md](/docs/billing/BILLING-PAYPAL-SANDBOX-CHECKOUT.md#opt-in-order-spec)
```

Do not copy the checkout steps onto this page.

## Variable catalogs

Under `## See also`, after the existing bullets, add these links. Do not open the catalog files and do not copy their tables.

```markdown
- [apps/api/ENV.md](/apps/api/ENV.md)
- [apps/web/ENV.md](/apps/web/ENV.md)
- [apps/workers/ENV.md](/apps/workers/ENV.md)
- [apps/management-api/ENV.md](/apps/management-api/ENV.md)
- [apps/management-web/ENV.md](/apps/management-web/ENV.md)
```

Plan 221 points `docs/QUICKSTART.md` `### Customizing Configuration` at this page for those lists.
