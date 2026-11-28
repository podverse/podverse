**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Enabling a processor points at the configuration rules

`docs/billing/BILLING-OPERATIONS.md` is the short path for reconcile, the kill switch, product mapping, manual membership, and the v4 expiry import. `## Enabling a processor` repeats the flag-validation rules that `docs/billing/BILLING.md` `## Configuration` already states. Keep the operator steps. Point at that section for the rules.

## Rows

R4, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

This plan acts on R4, R8, R10, R11, R16, R17, R31. The v4 section stays (R16, R17). The other rows are satisfied by editing this one section and leaving `docs/proposals/` and `.cursor/` alone.

## Runs after

none

## Files

- docs/billing/BILLING-OPERATIONS.md

## Tests

none

Documentation only. No API, web, management-web, or mobile behavior change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

Edited in place. Path stays `docs/billing/BILLING-OPERATIONS.md`.

Headings that must stay, because `docs/billing/BILLING.md`, `docs/QUICKSTART.md`, `apps/workers/ENV.md`, and `docs/proposals/v4-to-v5-migration/` link them. This plan does not edit those files. Area V updates a URL only when a path changes, and no path changes here:

- `## Reconcile` → `#reconcile`
- `## Kill switch` → `#kill-switch`
- `## Enabling a processor` → `#enabling-a-processor`
- `## Mapping products without management` → `#mapping-products-without-management`
- `## Manual membership management` → `#manual-membership-management`
- `## v4 membership carryover` → `#v4-membership-carryover`

## Do not edit

`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and every other file under `docs/billing/`. Do not edit any section of this file except `## Enabling a processor`.

## Enabling a processor

Keep the opening sentence and the flag table (`BILLING_PAYPAL_ENABLED`, `BILLING_STRIKE_ENABLED`, `BILLING_APPLE_IAP_ENABLED`, `BILLING_GOOGLE_PLAY_ENABLED`).

Delete the paragraph that starts "Empty or unset means off." Those rules stay in `docs/billing/BILLING.md` under `## Configuration`.

After the table, add:

The flag rules and the required keys are in [Configuration](BILLING.md#configuration).

Keep the next paragraph unchanged: the API, workers, and management API read the same flags; `make local_env_setup` copies each flag from `paypal.env`, `billing.env` (Strike), `billing-apple.env`, and `billing-google-play.env`; `PAYPAL_CLIENT_ID` is copied to the web sidecar as `NEXT_PUBLIC_PAYPAL_CLIENT_ID` only while `BILLING_PAYPAL_ENABLED` is `true`.

Delete the paragraph that starts "Checkout channels are the sales kill switch." The kill switch section above already says that.

Keep the closing warning, and point it at the kill switch:

Leave a processor's flag on while recorded purchases still need refund webhooks. Turning the flag off makes those webhooks answer 404. To stop new sales, disable its checkout channels ([Kill switch](#kill-switch)).

## Leave the rest of the page

Reconcile, the kill switch, mapping products, resync, manual membership, and v4 membership carryover stay, including the export SQL and the workers command. That carryover section is the runbook until the v4 migration is finished. Do not move it, shorten it, or rename `#v4-membership-carryover`.
