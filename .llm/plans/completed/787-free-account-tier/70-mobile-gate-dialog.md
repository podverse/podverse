**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R66

## Runs after

10, 31

## Files

apps/mobile/src/membership/membershipGateCopy.ts
apps/mobile/src/membership/membershipGateCopy.test.ts
apps/mobile/src/membership/MembershipGateProvider.tsx
apps/mobile/src/components/feedback/GatedFeatureNotice.tsx
apps/mobile/App.tsx
apps/mobile/src/navigation/index.tsx
apps/mobile/src/screens/search/PodcastIndexFeedPreviewScreen.tsx
apps/mobile/e2e/membership-gate.yaml

## Tests

Update `membershipGateCopy.test.ts` for the cases under **Copy**. Update `apps/mobile/e2e/membership-gate.yaml` for the Trial directory-add dialog under **Maestro**. No API integration test. No Playwright spec. Do not add a Maestro flow.

## Release scratchpad

## Membership tap dialog matches the two actions

- Surfaces: mobile
- Change: Tapping a membership-only action while signed in opens the existing confirm dialog. A lapsed Trial or Premium account gets one dialog, with the extend label, and that button opens Extend Membership. An account that is signed in and is not a member and is not expired gets the premium-required dialog, with the upgrade label, and that button opens the Membership screen. A Trial member refused while adding a feed to the public directory still sees the directory sentence, with the upgrade label, and that button opens the Membership screen. Signed out still gets Login.
- Who notices: a signed-in person whose Trial or Premium has ended, or a signed-in account with no membership, when they tap a membership-only action. A Trial member who taps add on a public-directory feed preview.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## One dialog

The dialog is the `ConfirmDialog` already rendered in `MembershipGateProvider` (`testID` `premium-gate-modal`). Do not add a dialog component. Do not use a toast or a banner for this gate. Do not edit `ConfirmDialog.tsx`.

`useFeatureGate`, `useHeaderBarGate`, and `useAccountGate` in `apps/mobile/src/membership/useFeatureGate.ts` already call `openGate` with the denial reason, on tap, and return true so the press stops. Do not edit that file. Do not add a second dialog there. The action and the destination below are what that call shows.

Do not edit string catalogs. Call the keys below. Do not change their English. Area J owns new sentences. Do not add a Renew label.

Do not call `membershipPurchaseAction` or `membershipPurchaseMessageKey` for `membership_expired` or `needs_membership`. A lapsed Trial and a lapsed Premium get the same action. The account tier does not choose that button. `limit_reached` still uses those two helpers. `needs_account` stays Login and does not use them.

`apps/mobile/src/navigation/index.tsx` is large. Edit the one anchor under **Renew navigation**. Search for it. Do not read the file through. Leave `navigateToLapsedComparisonScreen` and both `onMoreInfo={navigateToLapsedComparisonScreen}` props in place.

## Copy

`membershipGateMessageKeys` takes the reason and a feature context. Drop the tier argument. Update `GatedFeatureNotice` and the provider to match. Feature context is `'generic' | 'directory_add_by_rss'`. Default is `'generic'`.

`membership_expired` (lapsed Trial or Premium, one shape, both contexts):

- title: `membership.gate.title_expired`
- body: `membership.membership_expired`
- action: `membership.extend_my_membership`
- destination: `renew`
- variant: `success`
- test id: `premium-gate-renew`

`needs_membership` with context `'generic'` (signed in, not a member, not expired):

- title: `membership.premium_required`
- body: `membership.feature_premium_only_explanation`
- action: `membership.cta_upgrade_text`
- destination: `membership`
- variant: `success`
- test id: `premium-gate-renew`

`needs_membership` with context `'directory_add_by_rss'`:

- title, action, destination, variant, and test id: the same as generic `needs_membership`
- body: `membership.directory_add_by_rss_trial_blocked`
- The provider passes `contactEmail: getMobileConfig().contactEmail` into `t` for that body only.

`needs_account` stays title `membership.gate.title_needs_account`, body `membership.gate.body_needs_account`, action `authentication.login`, destination `login`, variant `primary`, test id `premium-gate-login`.

`limit_reached` stays title `membership.gate.title_limit`, body `membership.gate.body_limit`, destination `membership`, test id `premium-gate-renew`. Its action and variant stay on `membershipPurchaseAction`.

Add `stripMailTags` in `membershipGateCopy.ts`. It removes the two markers `<mail>` and `</mail>` and leaves the rest of the string. The provider runs it on the dialog body after `t`. Do not add a mail link. Do not parse other tags. A body with no markers is unchanged.

`membershipGateConfirmDestination` returns `'login' | 'membership' | 'renew'`.

`membershipGateNoticeActionKey` uses the same action keys as the dialog.

Rewrite the comments in `membershipGateCopy.ts`, `MembershipGateProvider.tsx`, and `GatedFeatureNotice.tsx` so they describe this table. Do not describe a tier-based buy or extend label.

## Provider

`GatePresentation` gains `featureContext`, default `'generic'`. `openGate` sets `'generic'`. Closing keeps the current reason and context so the fade does not swap the sentence.

`handleGateError(error, featureContext?)` keeps the follow-limit dialog and the Add by RSS feed-limit dialog first. A membership 403 still uses `mapMembershipDenial`. Store the passed context, or `'generic'` when the caller omits it, on that gate.

`onConfirm`:

- `login` calls `onRequestLogin`
- `membership` calls `onNavigateToMembership`
- `renew` calls `onNavigateToMembershipRenew`

Add `onNavigateToMembershipRenew` to the provider props. `goToMembership` stays the membership screen callback. Do not point `goToMembership` at the renew screen.

`GatedFeatureNotice` is unused. Add `onRequestRenew`. `renew` calls it. `membership` still calls `onRequestMembership`. `login` still calls `onRequestLogin`. Pass `'generic'` into `membershipGateMessageKeys`.

## Renew navigation

In `App.tsx`, pass `onNavigateToMembershipRenew={navigateToMembershipRenewScreen}` beside the existing `onNavigateToMembership={navigateToMembershipScreen}`.

In `apps/mobile/src/navigation/index.tsx`, after `navigateToLapsedComparisonScreen`, add `navigateToMembershipRenewScreen`. Copy the body of `navigateToMembershipScreen`. The screen is `MORE_STACK_ROUTES.MoreMembershipExtend`. Keep `initial: false`. Do not hardcode a path. Do not add a route. `MoreMembershipExtend` is already registered. Do not edit `MoreMembershipExtendScreen.tsx`.

## Directory add

In `PodcastIndexFeedPreviewScreen.tsx`, the `catch` that already calls `handleGateError(error)` passes `'directory_add_by_rss'`. The pre-check `openGate(addAccess.reason)` stays a plain `openGate` with no context. A lapsed account is refused by `directory_add_by_rss` before the request and sees the lapsed dialog. Do not pass the directory context from any other screen.

## Unit tests

In `membershipGateCopy.test.ts`:

- `membership_expired` for tier values that used to differ, and for a null tier, all return body `membership.membership_expired`, title `membership.gate.title_expired`, action `membership.extend_my_membership`, destination `renew`, variant `success`. The action is not `membership.buy_membership`.
- `needs_membership` with `'generic'` returns title `membership.premium_required`, body `membership.feature_premium_only_explanation`, action `membership.cta_upgrade_text`, destination `membership`, variant `success`, for a Trial-shaped argument and a Premium-shaped argument.
- `needs_membership` with `'directory_add_by_rss'` returns body `membership.directory_add_by_rss_trial_blocked` and the same action, title, and destination as generic.
- `stripMailTags` turns `email <mail>person@example.com</mail> please` into `email person@example.com please`.
- `needs_account` and `limit_reached` stay as they are today, including `limit_reached` for a signed-out argument (`membership.gate.sign_up`, variant `primary`) and for Premium (`membership.extend_my_membership`, variant `success`).
- Each reason still has its own generic title and body. The directory body is the exception on `needs_membership` only.

## Maestro

`apps/mobile/e2e/membership-gate.yaml`. The seeded user is a valid Trial member. The directory-add 403 is `needs_membership` with the directory context, not the lapsed dialog.

- The gate button `premium-gate-renew` text is `Upgrade to Premium`.
- The dialog shows `can't add feeds to the public directory`.
- The tap still lands on `more-membership-screen`.
- Leave the membership screen button assertion `more-membership-cta` text `Buy Membership`. That screen is not this dialog.
- Leave the signed-out assertions. They still use `premium-gate-login` or only check that the dialog is present.

Update the comments in that flow so they describe the upgrade label and the Membership screen. Do not describe Buy Membership as the gate button.

## Out of this plan

Do not edit `useFeatureGate.ts`, `PlaylistDetailScreen.tsx`, `FullPlayerScreen.tsx`, `FullPlayerActionRow.tsx`, playlist screens, clip screens, notification hooks, download screens, or string catalogs. Do not choose new English.
