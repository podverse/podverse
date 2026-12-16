**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R56

## Runs after

28, 50

## Files

apps/web/src/components/Settings/Panels/SettingsDeveloper/SettingsDeveloper.tsx
apps/web/src/components/Settings/Panels/SettingsDeveloper/ModalCreateApiKey.tsx
apps/web/e2e/settings-developer.spec.ts

## Tests

Update the never-member test in `settings-developer.spec.ts`. Plan 50 already updates the expired-member test in that file. Keep plan 50's expired assertions. No API integration test. No Maestro flow. Plan 28 locks create versus list and revoke. Do not edit the API test.

## Release scratchpad

## API key create uses the shared membership dialog

- Surfaces: web
- Change: Create API Key for an account that never had a membership opens the same premium-required dialog as other membership actions, and the button goes to the membership page. It no longer uses the API-key-only title. List and revoke stay available. An expired membership still sees the shared expired dialog from the gate plan.
- Who notices: a signed-in person with no membership, on Settings → Developer, when they tap Create API Key.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Create

There is no API-key key in `FEATURE_REQUIRED_TIER`. Do not add one. Use `blockUnlessMember`.

`SettingsDeveloper` `openCreate`:

- If `loggedInAccount` is null, open the login dialog with `t` from `authentication` key `login_required` via `setModalLoginRequired` (`title` null, `message` that sentence, no action href). The Developer tab is signed-in only today. This branch is the guard if it is reached signed out.
- Else if `blockUnlessMember()` returns true, return. Do not call `tryHandleMembershipGateError` with a made-up 403. Do not call `setModalLoginRequired` with `settings.developer.membership_required` or `membership_required_body`.
- Else `setCreateOpen(true)`.

Stop importing `membershipPurchaseAction` and `membershipPurchaseMessageKey` in this file if nothing else uses them.

`ModalCreateApiKey` submit, before the create request: if `blockUnlessMember()` returns true, return and do not POST. Keep `tryHandleMembershipGateError` on the catch.

Do not delete the catalog keys `settings.developer.membership_required` and `membership_required_body`. Stop calling them. Area J owns catalogs.

## List and revoke

Do not gate the list or the revoke control. An expired account still opens the Developer tab and still sees the list. The existing expired-member test in `settings-developer.spec.ts` stays, including plan 50's dialog name `Membership Expired` and button `Extend Membership`.

## Playwright

The never-member test (`e2e-api-keys-none@example.com`):

- Click `Create API Key`.
- The dialog name is `Premium Required`, not `API Keys Require a Membership`.
- The body contains `This is a Premium feature.`
- The button name is `Upgrade to Premium`.
- Clicking it lands on `/membership` and not `/membership/renew`.
- No POST to the API-key create path. The create-key dialog is not open.
- `capturePageLoad` with `scrollToElement` the membership dialog, before the click. After the click, `capturePageLoad` with `scrollToElement` the membership page heading.

Do not change the member create tests.

## Out of this plan

Do not edit string catalogs, the API, or the membership modal.
