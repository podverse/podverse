**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R14, R15

## Runs after

10, 31, 60, 63, 70, 84

## Files

apps/mobile/src/auth/signInOfferSelection.ts
apps/mobile/src/auth/signInOfferSelection.test.ts
apps/mobile/src/auth/signInOfferHold.ts
apps/mobile/src/auth/SignInLibraryOfferHost.tsx
apps/mobile/src/auth/completeMobilePasswordLogin.ts
apps/mobile/src/screens/auth/SignInCapPicker.tsx
apps/mobile/src/screens/auth/SignInSubscriptionOfferScreen.tsx
apps/mobile/src/screens/auth/SignInAddByRssOfferScreen.tsx
apps/mobile/src/components/primitives/CheckboxMark.tsx
apps/mobile/src/data/repositories/subscriptionsRepository.ts
apps/mobile/src/data/repositories/subscriptionsSignupMerge.ts
apps/mobile/src/data/db/schema.ts
apps/mobile/src/navigation/index.tsx
apps/mobile/App.tsx
apps/mobile/src/notifications/SignInPushPromptHost.tsx

## Tests

Add `apps/mobile/src/auth/signInOfferSelection.test.ts` for the cases under **Selection math**. No API integration test and no Playwright spec.

No Maestro flow. A device flow cannot set `max_follows` or `max_add_by_rss_feeds`, and the seeded sign-in is a valid Trial. The cap math is the unit test. The risk that stays is wiring: the hold, the two routes, and the upload call. `auth-login` stays as it is. A follow-up would seed local subscriptions and sign into an account that already exists.

## Release scratchpad

## Signing in can add this phone's subscriptions

- Surfaces: mobile
- Change: Signing into an existing account asks which of this phone's subscriptions to add, within the account's follow cap, and, when the account can save Add by RSS on the server, which signed-out feeds to add, within that feed cap. A lapsed account is not asked about feeds. Feeds they do not add stay on the phone and stay hidden while signed in. Subscriptions they do not add are not added, and the account's list replaces the phone's directory list after they finish. Creating an account still uploads every local directory subscription and does not ask.
- Who notices: someone who subscribed or added feeds while signed out, then signs into an account they already have.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What the two screens are

R14 and R15. An existing-account sign-in offers to add this phone's local directory subscriptions to the account. Every tier gets that offer, including a lapsed account, a Trial, and Premium. The sign-up login is not this offer. `runSignupSubscriptionMerge` still uploads every local directory channel and still publishes `follow_limit` when the response has one.

The second screen offers signed-out Add by RSS feeds only when `evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(account)).allowed` is true. A lapsed account skips that screen. Feeds they do not select, and every signed-out feed when the account is lapsed, stay on the phone and stay hidden while signed in. That hiding is already the signed-out-owned rule. Do not build a second hiding path.

Subscriptions they do not select are not kept as a hidden phone-only set. After the offer finishes, the account walk replaces the local directory cache with the account list. Sign-out keeps whatever that cache is then.

Both screens use the same controls. One top control: when any row is selected, the control clears the selection; when none are selected, it selects the first rows that fit. A counter says how many more they can select. Unlimited starts with every row selected, hides the counter, and the clear control still clears. They cannot select past the room. Add confirms. An empty selection adds nothing and continues. There is no back, no swipe dismiss, and no deep link.

Order is subscriptions, then Add by RSS, then finish. Skip a screen whose list is empty.

## Selection math

Add `apps/mobile/src/auth/signInOfferSelection.ts`. Import `DEFAULT_MAX_FOLLOWS` and `FOLLOW_LIMIT_UNLIMITED` from the follow-limit module, and `DEFAULT_MAX_ADD_BY_RSS_FEEDS` and `ADD_BY_RSS_FEED_LIMIT_UNLIMITED` from the feed-limit module. Do not call `resolveNumericFollowLimit` or `resolveNumericAddByRssFeedLimit`. Those turn unlimited into the default.

`followCapFromStored` calls `readStoredFollowCap` from plan 84.

```ts
export type SignInCap = { kind: 'unlimited' } | { kind: 'limited'; cap: number };

export function followCapFromStored(stored: number | null | undefined): SignInCap {
  const value = readStoredFollowCap(stored);
  if (value === FOLLOW_LIMIT_UNLIMITED) {
    return { kind: 'unlimited' };
  }
  if (value === null || value < 0) {
    return { kind: 'limited', cap: DEFAULT_MAX_FOLLOWS };
  }
  return { kind: 'limited', cap: value };
}

export function addByRssCapFromStored(stored: number | null | undefined): SignInCap {
  if (stored === ADD_BY_RSS_FEED_LIMIT_UNLIMITED) {
    return { kind: 'unlimited' };
  }
  if (stored === null || stored === undefined || !Number.isInteger(stored) || stored < 0) {
    return { kind: 'limited', cap: DEFAULT_MAX_ADD_BY_RSS_FEEDS };
  }
  return { kind: 'limited', cap: stored };
}

export function signInOfferRoom(cap: SignInCap, alreadyFollowed: number): number | null {
  if (cap.kind === 'unlimited') {
    return null;
  }
  return Math.max(0, cap.cap - Math.max(0, alreadyFollowed));
}

export function initialSignInOfferSelection(
  ids: readonly string[],
  room: number | null
): string[] {
  if (room === null) {
    return [...ids];
  }
  return ids.slice(0, room);
}

export function nextSignInOfferBulkSelection(input: {
  idsInOrder: readonly string[];
  selected: readonly string[];
  room: number | null;
}): string[] {
  if (input.selected.length > 0) {
    return [];
  }
  return initialSignInOfferSelection(input.idsInOrder, input.room);
}

export function signInOfferRemaining(room: number | null, selectedCount: number): number | null {
  if (room === null) {
    return null;
  }
  return Math.max(0, room - selectedCount);
}

export function toggleSignInOfferId(input: {
  id: string;
  idsInOrder: readonly string[];
  room: number | null;
  selected: readonly string[];
}): string[] {
  const selected = new Set(input.selected);
  if (selected.has(input.id)) {
    selected.delete(input.id);
    return input.idsInOrder.filter((id) => selected.has(id));
  }
  if (input.room !== null && input.selected.length >= input.room) {
    return input.idsInOrder.filter((id) => selected.has(id));
  }
  selected.add(input.id);
  return input.idsInOrder.filter((id) => selected.has(id));
}
```

`0` is a real Add by RSS cap. A missing or negative follow cap other than `-1` is 500. A missing or negative feed cap other than `-1` is 100. An integer that is not one of the listed tiers is still the cap.

Room for subscriptions is the follow cap minus follows already on the account: `account_following_channels.length` + `account_following_playlists.length` + `account_following_accounts.length` + the person count below. Missing arrays count as 0. Room for feeds is the feed cap minus `account_following_add_by_rss_channels.length`. The two rooms are not combined.

## The hold

Add `apps/mobile/src/auth/signInOfferHold.ts`. Key `subscriptions.sign_in_offer` in `kv_meta`, value `1`. Do not reuse `subscriptions.signup_merge_email` or the Add by RSS login-settle key.

`writeSignInOfferHold` sets an in-memory flag synchronously, then upserts the row. `clearSignInOfferHold` clears the flag, then deletes the row. `hasPendingSignInOffer` reads the row. `subscribeSignInOfferBlock` and `isSignInOfferBlocking` expose the in-memory flag the way `accountConsentSettled` exposes consent.

`commitDirectoryHydration` treats `hasPendingSignInOffer()` like `hasPendingSignupMerge()`: upsert the walked rows and return. Do not replace. `clearDirectoryForEmptyAccount` returns without deleting when either hold is set. Check the offer hold in both functions.

Rewrite the ownership comment at the top of `subscriptionsRepository`, the comment on `commitDirectoryHydration`, the comment on `clearDirectoryForEmptyAccount`, and the comment above `subscribedChannel` in `schema.ts`. An existing-account sign-in can add the directory subscriptions the person selects. After that offer finishes, the account list replaces the local directory rows. Sign-up still uploads every local directory channel once. Do not say a later sign-in never pushes local subscriptions. Do not mention a plan or a row.

In `subscriptionsSignupMerge.ts`, keep the merge behavior. Rewrite the file comment so sign-up still uploads every local directory channel once, and an existing-account sign-in uploads only the selection from this offer. Rewrite the `blocked` comment so a push that did not go through, including `follow_limit`, keeps the marker. Do not say a valid membership is required to follow.

## When the hold is written

In `completeMobilePasswordLogin`, before `loginWithMobileToken`:

- Read `readSignupMergeMarker()`. A thrown read is a null marker.
- When `isSignupLoginFor` is true for this email, `clearSignInOfferHold()` and do not write it.
- Otherwise `writeSignInOfferHold()`.

That write happens before the password request, so a second-factor return still has the hold when `LoginScreen` later calls `setTokens`. Do not edit `LoginScreen.tsx`. Do not call `markAddByRssLoginSettle` from the second-factor path. Leave `markAddByRssLoginSettle` and its call after `refreshSnapshot` as they are. Leave `runSignupSubscriptionMerge` where it is, before `refreshSnapshot`.

A failed password still leaves the hold. The person is signed out, so no directory commit runs. The next existing-account login writes the hold again. A sign-up login clears a hold left by that failure, so the sign-up session does not open these screens.

Do not fix the existing gap where a second-factor sign-up never calls `runSignupSubscriptionMerge`.

## Who opens the screens

`SignInLibraryOfferHost` mounts in `App.tsx` immediately before `SignInPushPromptHost`.

It does nothing while `hasPendingSignupMerge()` is true. It does nothing until `status` is `authenticated`, `account` is non-null, and `isAccountConsentSettled()` is true. It does nothing unless `hasPendingSignInOffer()` is true.

It loads off the screen, so an empty library does not flash a card:

- Directory rows to offer: `listDirectoryForExport()` (title, then `id_text`) minus the account's directory id texts. Those id texts come from walking `subscriptionsRepository.fetchDirectoryPage` from page 1 until `nextPage` is null. `account_following_channels` has numeric ids only, so do not use it for this set.
- Person count: one `reqPersonListSubscribed` with `limit: 1` and `q: ''`. Use `meta.count`. Do not call `followedDirectoryRepository.refreshPeople`.
- Feed rows to offer: `addByRssRepository.listSignedOutFollowedFeeds()` (oldest first) minus URLs already on `account_following_add_by_rss_channels`, compared with `addByRssFeedUrlKey` from `addByRssDevicePath.ts`. Do not edit that file.
- Add by RSS is offered only when `add_by_rss_add` is allowed for this account.

A thrown person count or a thrown directory walk navigates to the subscription screen, which shows `RetryableError` with `features.sign_in_offer.load_error` and does not upload. Do not treat a failure as zero.

When the directory list is non-empty, navigate to the subscription route. When it is empty and the feed list is non-empty, navigate to the Add by RSS route. When both are empty, `clearSignInOfferHold()` then `useSync().requestSync('pull-to-refresh')`. Do not navigate.

Opening the app already signed in, with the hold still set, runs the same load. Checkbox state is not stored. The screens start from `initialSignInOfferSelection` again.

`SignInPushPromptHost` subscribes to `isSignInOfferBlocking`. While that flag is true, the sign-in check returns without setting `pendingSignInRef` to false. When the flag drops, the effect runs and the prompt can still ask once for that sign-in. Do not change when the prompt asks, or the copy it uses.

## The routes

`apps/mobile/src/navigation/index.tsx` is large. Search for the anchors. Do not read the file through. Leave `navigateToLapsedComparisonScreen`, both `onMoreInfo={navigateToLapsedComparisonScreen}` props, and `navigateToMembershipRenewScreen` in place.

Add `SignInSubscriptionOffer` and `SignInAddByRssOffer` to `ROOT_STACK_ROUTES` and `RootStackParamList`, both `undefined`. Do not add them to `mobileNavigationScreens`. No linking path.

After the `V4ContinueMigration` screen, register both routes with `ROOT_SLIDE_UP_SCREEN_OPTIONS`, `headerBackVisible: false`, and `gestureEnabled: false`. Wrap each the way `V4ContinueMigration` wraps `SlideUpDismissGesture` with `enabled={false}`. The stack `options.title` is `t('features.sign_in_offer.subscriptions_title')` or `t('features.sign_in_offer.add_by_rss_title')`. Do not add a second header.

`navigateToSignInSubscriptionOfferScreen` and `navigateToSignInAddByRssOfferScreen` follow `navigateToV4ContinueMigrationScreen`: if that route is already current, return; otherwise `rootNavigationRef.navigate`. Each screen calls `beforeRemove` and prevents a back or pop. A ref allows the leave only for the confirm navigation.

## The shared card

`SignInCapPicker` is the list both screens render. `FillList` virtualizes the rows. `LoadingSection` covers the load. The top control is the list header, a `Button`:

- `selected.length > 0`: label `t('features.sign_in_offer.clear')`, test id suffix `-clear`.
- else: label `t('features.sign_in_offer.select')`, same test id.

The counter is `t('features.sign_in_offer.remaining', { count })` with test id suffix `-remaining`, rendered only when `signInOfferRemaining` returns a number. Unlimited hides it.

Each row is `CheckboxRow`. Add an optional `disabled` prop, default false. When `disabled` is true, do not call `onPress`, and set `accessibilityState` to `{ checked, disabled: true }`. A row is disabled when it is not selected and `signInOfferRemaining` is `0`. Deselect stays enabled.

The footer `Button` label is `t('features.sign_in_offer.add')`, test id suffix `-add`. It stays enabled when the selection is empty. Ignore a second press while a confirm request is running.

Do not edit string catalogs. Until the keys exist, `t` shows the key. Area J adds them. English, title case on the labels and sentence case on the counter:

- `features.sign_in_offer.subscriptions_title` — Add Subscriptions
- `features.sign_in_offer.add_by_rss_title` — Add by RSS
- `features.sign_in_offer.clear` — Clear
- `features.sign_in_offer.select` — Select
- `features.sign_in_offer.remaining` — You can select {{count}} more.
- `features.sign_in_offer.add` — Add
- `features.sign_in_offer.load_error` — Could not load this list.

Screen test ids: `sign-in-subscription-offer-screen` and `sign-in-add-by-rss-offer-screen`. Row test ids: `-row-${id}` where `id` is the channel `id_text` or the feed URL key.

## What Add does

Subscription confirm sends the selected id texts, in list order, through `reqAccountFollowChannelsBulk`, in chunks of `MAX_BULK_FOLLOW_CHANNELS`. `already_following` is success. On a response that includes `follow_limit`, call `publishFollowLimit` with that limit and do not send a later chunk. Then continue. A thrown request stays on the screen with `features.sign_in_offer.load_error`, keeps the hold, and keeps the selection.

When the selection is empty, do not call the bulk route.

Then open the Add by RSS screen when that list is non-empty and `add_by_rss_add` is allowed. Otherwise finish.

Add by RSS confirm calls `saveSignedOutAddByRssFeedsToAccount(context, account, selectedUrls, 'copy')` with only the selected signed-out URLs. Do not pass URLs they did not select. When the selection is empty, do not call it. The function itself uploads nothing when `add_by_rss_add` is denied. A thrown request stays on the screen the same way. `stopped: true` still finishes; do not retry URLs already saved.

Finish is `clearSignInOfferHold()`, then `requestSync('pull-to-refresh')`, then `goBack` when the stack can, otherwise navigate to `MainTabs`. The pull is the replace. The sign-in walk that overlapped the card committed additively because the hold was still set. Do not clear the hold before the upload returns.

## Selection math tests

- `followCapFromStored(null)` and `followCapFromStored(undefined)` are limited 500.
- `followCapFromStored(-1)` is unlimited.
- `followCapFromStored(1000)` and `followCapFromStored(7)` are that integer.
- `followCapFromStored(-2)` and `followCapFromStored(1.5)` are limited 500.
- `addByRssCapFromStored(null)` is limited 100.
- `addByRssCapFromStored(-1)` is unlimited.
- `addByRssCapFromStored(0)` is limited 0.
- `addByRssCapFromStored(250)` is limited 250.
- Room: cap 500 with 490 already followed is 10. With 500 it is 0. With 600 it is 0. Unlimited is null.
- Initial selection takes the first `room` ids. Unlimited returns every id. Room 0 returns none.
- Bulk selection on a non-empty selection returns none. On an empty selection it returns the first that fit.
- Remaining: room 3 and 1 selected is 2. Unlimited is null. Room 0 is 0.
- Toggle removes a selected id. Toggle on an unselected id when remaining is 0 returns the same ids. Toggle adds an id when there is room, in `idsInOrder`.

## Out of this plan

Do not edit `addByRssRepository.ts`, `addByRssLoginSettle.ts`, `addByRssDevicePath.ts`, `LoginScreen.tsx`, `useFeatureGate.ts`, `PlaylistDetailScreen.tsx`, `FullPlayerScreen.tsx`, `FullPlayerActionRow.tsx`, or string catalogs. Do not rewrite `markAddByRssLoginSettle` or `runAddByRssLoginSettle`.
