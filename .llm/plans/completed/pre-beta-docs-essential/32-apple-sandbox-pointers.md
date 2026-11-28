**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Apple sandbox points at the grant ledger and the real reconcile command

`docs/billing/BILLING-APPLE-SANDBOX.md` is the short path for App Store sandbox setup. One section repeats the sandbox grant rule from `docs/billing/BILLING.md`. One sentence names a worker command that does not exist. Fix those two spots. Leave the setup steps.

## Rows

R4, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

This plan acts on R4, R8, R10, R11, R31. The other rows are satisfied by editing this file only and leaving `docs/proposals/` and `.cursor/` alone.

## Runs after

none

## Files

- docs/billing/BILLING-APPLE-SANDBOX.md

## Tests

none

Documentation only. No API, web, management-web, or mobile behavior change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue. The wrong command name is a docs correction in this file. The worker command in code is `billingReconcile` (`packages/worker-commands/src/registry.ts`, `apps/workers/package.json` script `billing_reconcile`).

## Moves

none

Edited in place. Path stays `docs/billing/BILLING-APPLE-SANDBOX.md`.

The heading `## Production sandbox allowlist behavior` stays (`#production-sandbox-allowlist-behavior`). `## Product IDs` stays (`#product-ids`). The page links to `#product-ids`.

## Do not edit

`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and every other file under `docs/billing/`.

## Production sandbox allowlist behavior

Replace the section body with:

Sandbox grants follow [Grant ledger](BILLING.md#grant-ledger). Leave `BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS` empty locally. Outside production every sandbox purchase counts.

Delete the restatement of `BILLING_SANDBOX_GRANT_ALL`, the allowlist, the log line, and HTTP 200. That rule stays in `docs/billing/BILLING.md` under `## Grant ledger`.

## StoreKit Testing limits

In `## StoreKit Testing (simulator)`, the limits list says `` `billingReconcileSubscriptions` finds no record ``. Change that name to `` `billingReconcile` ``. Leave the rest of the sentence: it finds no record for these purchases and leaves them as they are.

Do not rename the command in code. Do not add a new command.

## Leave the rest of the page

App Store Connect steps, product ids, the `billing_processor_product_add` commands, the ASN URL, sandbox testers, the two-ways table, StoreKit Testing setup, the physical iPhone section, and local env stay. The shared-tunnel pointer at `BILLING-PAYPAL-SANDBOX.md` stays. The Kubernetes pointer at `BILLING.md#kubernetes` stays.
