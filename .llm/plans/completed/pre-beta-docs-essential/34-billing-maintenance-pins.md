**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Maintenance calendar matches the pinned libraries

`docs/billing/BILLING.md` is the short path for how a purchase is recorded. Leave the page. Update three rows in `## Maintenance calendar` that name library generations the repo no longer pins.

## Rows

R4, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

This plan acts on R4, R10, R31. The page stays because it is already the short path (R11, R21). The other rows are satisfied by editing this one table and leaving `docs/proposals/` and `.cursor/` alone.

## Runs after

none

## Files

- docs/billing/BILLING.md

## Tests

none

Documentation only. No API, web, management-web, or mobile behavior change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue. The pins below were read from `package.json` in this checkout. Correct the table. Do not change the dependencies.

## Moves

none

Edited in place. Path stays `docs/billing/BILLING.md`.

Headings that must stay, because other billing pages and later prompts link them:

- `## Grant ledger` → `#grant-ledger`
- `## Configuration` → `#configuration`
- `## Kubernetes` → `#kubernetes`
- `## Maintenance calendar` → `#maintenance-calendar`

## Do not edit

`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and every other file under `docs/billing/`. Do not edit any section of `BILLING.md` except the three cells below.

## Table edits

In `## Maintenance calendar`, change only the "Pinned in this repo" cell:

| Surface | Current cell | Replacement | Read from |
| --- | --- | --- | --- |
| App Store Server API and ASN V2 | `@apple/app-store-server-library` 1.x | `@apple/app-store-server-library` 3.x | `packages/external-services-apple-app-store/package.json` `"@apple/app-store-server-library": "^3.1.0"` |
| StoreKit on device | `expo-iap` 2.6.3 | `expo-iap` 5.x | `apps/mobile/package.json` `"expo-iap": "^5.0.0"` |
| Google Play Developer API | `@googleapis/androidpublisher` 14.x | `@googleapis/androidpublisher` 42.x | `packages/external-services-google-play/package.json` `"@googleapis/androidpublisher": "^42.2.0"` |
| Play Billing on device | `expo-iap` 2.6.3 | `expo-iap` 5.x | same `expo-iap` pin as StoreKit |

Leave the PayPal row at `@paypal/paypal-server-sdk` 2.x. `packages/external-services-paypal/package.json` has `"@paypal/paypal-server-sdk": "^2.2.0"`.

Leave the Strike row. Leave every schema-version cell. Leave the intro sentence of the section.

Do not add a job, a comment, or a second table that would keep these pins in sync. The table is a review list, and this edit makes the listed generations match the repo.
