**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R65

## Runs after

10

## Files

apps/web/src/utils/membership/modalForMembership403.tsx
apps/web/src/utils/membership/modalForMembership403.test.ts
apps/web/src/hooks/useMembershipGate.ts
apps/web/e2e/membership-gating.spec.ts
apps/web/e2e/podcast-index-feed-add-trial-blocked.spec.ts
apps/web/e2e/settings-developer.spec.ts

## Tests

Update the three specs above and `modalForMembership403.test.ts` as specified below. No API integration test. No Maestro flow. Do not add a new spec in this plan.

## Release scratchpad

## Membership dialog on a tapped action

- Surfaces: web
- Change: Tapping a membership-only action while signed in opens the existing login-required modal. A lapsed Trial or Premium account gets one dialog, with the extend label, and that button goes to the renew page. An account that is signed in and is not a member and is not expired gets the premium-required dialog, with the upgrade label, and that button goes to the membership page. Signed out still gets the login dialog the call site already opens. Follow-limit and Add by RSS feed-limit dialogs stay as they are.
- Who notices: a signed-in person whose Trial or Premium has lapsed, or a signed-in account with no membership, when they tap a membership-only action.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Dialog

One dialog: `ModalLoginRequired` in `apps/web/src/components/Modal/ModalLoginRequired.tsx`, opened with `setModalLoginRequired`. Do not add a modal component. Do not use a toast or a banner for this gate. Do not edit `ModalLoginRequired.tsx`. A null title on that modal falls through to the login-required header, so both membership reasons set a title.

Do not edit string catalogs. Call the keys below. Area J may propose new sentences later. Do not change the English of `extend_my_membership`, `cta_upgrade_text`, `premium_required`, `feature_premium_only_explanation`, `membership_expired`, or `gate.title_expired` in this plan. Those keys are already in the consumer catalog.

Do not call `membershipPurchaseAction` or `membershipPurchaseMessageKey` from this dialog. A lapsed Trial and a lapsed Premium get the same action. The account tier does not choose the button.

Import `APP_ROUTES` from `@podverse/helpers`. Do not hardcode `/membership` or `/membership/renew`.

## Props builder

In `modalForMembership403.tsx`, add `membershipRequiredModalProps`. `getMembership403ModalProps` calls it for the two reasons below. Drop the `membership` argument from `getMembership403ModalProps`. The only caller is `useMembershipGate`, plus the unit test. Follow-limit and feed-limit branches stay first and stay as they are. A manual-refresh limit still returns null.

`membership_expired` (lapsed Trial or Premium, one shape):

- title: `tMembership('gate.title_expired')`
- message: `tMembership('membership_expired')`
- messageNode: null
- actionLabel: `tMembership('extend_my_membership')`
- actionHref: the 403 `renewPath` when it is a non-empty string, otherwise `APP_ROUTES.MEMBERSHIP_RENEW`

The button is always present. Do not leave `actionLabel` null, or the modal's button becomes Login.

`needs_membership` (signed in, not a member, not expired):

- title: `tMembership('premium_required')`
- actionLabel: `tMembership('cta_upgrade_text')`
- actionHref: `APP_ROUTES.MEMBERSHIP`. Ignore `renewPath` on this reason.
- When `featureContext` is `directory_add_by_rss`, message is null and messageNode stays the existing `tMembership.rich('directory_add_by_rss_trial_blocked', …)` mailto body.
- Otherwise message is `tMembership('feature_premium_only_explanation')` and messageNode is null.

## Hook

`useMembershipGate` keeps `accessTier`, `evaluateFeature`, and `tryHandleMembershipGateError`. `tryHandleMembershipGateError` still builds props with `getMembership403ModalProps` and still opens the same modal. Pass feature context through as it does today.

Add two methods. Both return true when the caller must stop.

`blockUnlessMember`:

- Not signed in: return false. The caller keeps its own login dialog.
- `accessTier === 'membership'`: return false. A Trial or Premium member continues, including a Trial member who will still get a server 403 (directory Add by RSS).
- `membership.isExpired`: open `membership_expired` with `renewPath` `APP_ROUTES.MEMBERSHIP_RENEW` and feature context `generic`, then return true.
- Otherwise open `needs_membership` with feature context `generic`, then return true.

`blockUnlessFeature(feature, featureContext?)`:

- `evaluateFeature(feature).allowed`: return false.
- Reason `needs_account`: return false. The caller keeps its login dialog.
- Reason `membership_expired` or `needs_membership`: open the matching props. `renewPath` for the expired reason is `APP_ROUTES.MEMBERSHIP_RENEW`. Default feature context is `generic`. Return true.
- `evaluateFeature` does not return `limit_reached`. Do not add a branch that opens a dialog for it.

Rewrite the hook comment so it describes this tap check and the 403 path as the same dialog. Do not describe an older label rule.

Do not edit queue pages, `useQueueAddWithGate.ts`, `SubscribeButton.tsx`, or Add by RSS utils. Those call sites are later plans. This plan's 403 change already applies to every current `tryHandleMembershipGateError` caller, including queue add.

## Unit tests

In `modalForMembership403.test.ts`, drop the unused membership snapshot if nothing reads it.

- An expired 403 (`i18nKey` `membership.membership_expired`, `renewPath` `/membership/renew`) yields title `gate.title_expired`, message `membership_expired`, actionLabel `extend_my_membership`, actionHref `/membership/renew`. Pass a Trial-shaped argument only if the function still accepts one. The label must not be `buy_membership`.
- The same 403 with `renewPath` `''` yields actionHref `APP_ROUTES.MEMBERSHIP_RENEW` and a non-null actionLabel.
- A `feature_not_available_for_account_type` 403 with `featureContext` `generic` yields title `premium_required`, message `feature_premium_only_explanation`, actionLabel `cta_upgrade_text`, actionHref `/membership`, even when the payload's `renewPath` is `/membership/renew`.
- The same 403 with `featureContext` `directory_add_by_rss` keeps a null message and actionHref `/membership`, actionLabel `cta_upgrade_text`.
- Keep the feed-limit, follow-limit, and manual-refresh cases.

## Playwright

`membership-gating.spec.ts` still logs in as the seeded Trial user and still mocks the 403. The account is a member, so a later pre-check must not skip the POST. Update both tests:

- The dialog's accessible name is `Membership Expired`, not a login-required name.
- The button name is `Extend Membership`, not `Buy Membership`.
- The click still lands on `/membership/renew`.
- Keep `capturePageLoad` and pass the dialog as `scrollToElement`.

`podcast-index-feed-add-trial-blocked.spec.ts`: the dialog name stays `Premium Required`. The mailto body stays. The button name becomes `Upgrade to Premium`. The click still lands on `/membership` (the membership page, not the renew page). Keep `capturePageLoad`.

`settings-developer.spec.ts`, only the expired-member test (`e2e-api-keys-expired@example.com`): the dialog name becomes `Membership Expired`. The button name becomes `Extend Membership`. The body still contains `Your membership has expired.` No API-key POST. Leave the never-member test (`e2e-api-keys-none@example.com`) unchanged. Plan 57 edits that test. Log in with the helper already in that file. Do not paste a password into a new line.

## Out of this plan

Do not edit string catalogs, `accessTier.ts`, API routes, mobile files, queue pages, or `SubscribeButton.tsx`. Do not choose new English. The button destinations are the actions: renew page for a lapsed account, membership page for a never-member account.
