**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R68, R69

## Runs after

none

## Files

packages/helpers/src/lib/accountMembership.ts
packages/helpers/src/lib/accountMembership.test.ts
packages/helpers/src/index.ts
apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx
apps/web/src/components/Toast/MembershipExpirationToast.tsx
apps/web/src/components/Banner/MembershipExpiredBanner.tsx
apps/web/src/utils/membership/membershipExpiryDismissal.ts
apps/web/src/utils/localSettings/localSettings.ts
apps/web/src/contexts/LocalSettings.tsx
apps/web/e2e/membership-expiry-dismissal.spec.ts
apps/mobile/e2e/membership-expiry-dismissal.yaml

## Tests

Update `packages/helpers/src/lib/accountMembership.test.ts` with the cases under **Week math**. Leave the existing `getMembershipExpiryDismissalKey` cases as they are (expired and `none` still return null; expiring soon is still `expiring_soon:<expiresAt>`).

Update `apps/web/e2e/membership-expiry-dismissal.spec.ts` as under **Web Playwright**. No API integration test.

Add `apps/mobile/e2e/membership-expiry-dismissal.yaml` as under **Mobile flow**. One flow. It proves the strip is wired to the pref across a relaunch. The seven-day return stays in the helper test.

## Release scratchpad

## Expired membership reminder returns after a week

- Surfaces: web, mobile
- Change: Dismissing the expired notice on the phone strip, the website toast, or the website banner hides that notice on that device or browser for seven days, then it returns. Dismissing either website notice hides both. Dismissing the expiring-soon notice still lasts for that expiry only.
- Who notices: a signed-in person whose Trial or Premium has expired, after they dismiss the notice.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Persisted value

This is not a data migration. Do not add a SQL migration, a SQLite column, or a DTO field. Do not add a pref key. The mobile pref `membership.expiry_dismissed_for` and the website cookie field `metd` stay a single optional string. Values that already start with `expiring_soon:` keep working with equality against `getMembershipExpiryDismissalKey`. Nothing stored today starts with `expired:`, because an expired dismissal was not written. `customApiLocalClearPlan.ts` already lists that pref. Do not edit it.

## What stays

`getMembershipExpiryNotice` stays as it is. `MEMBERSHIP_EXPIRY_WARNING_DAYS` stays 14. `getMembershipExpiryDismissalKey` still returns null for `none` and for `expired`, and `expiring_soon:<trimmed expiresAt>` for a parseable expiring-soon notice. Do not put the week in that function. An expired dismissal is not an equality key.

Expiring soon (R69) stays per expiry. Dismissing it still writes that key and still hides only a notice with the same expiry. A later expiry shows the warning again. Dismissing the warning does not hide the expired notice that follows it, because an `expiring_soon:` value does not satisfy `isMembershipExpiredNoticeDismissed`.

Do not edit `packages/helpers/src/lib/membershipFeatureComparison.ts`, the queue or history banner, the rules, the skills, or any string catalog.

## Week math

In `packages/helpers/src/lib/accountMembership.ts`, next to `MEMBERSHIP_EXPIRY_WARNING_DAYS`:

```ts
export const MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS = 7 * ONE_DAY_MS;
```

`ONE_DAY_MS` is already imported from `./timeConstants.js`.

```ts
const MEMBERSHIP_EXPIRED_DISMISSAL_PREFIX = 'expired:';

export function membershipExpiredDismissalStoredValue(dismissedAt: Date): string {
  return `${MEMBERSHIP_EXPIRED_DISMISSAL_PREFIX}${dismissedAt.toISOString()}`;
}

export function isMembershipExpiredNoticeDismissed(
  stored: string | null | undefined,
  now: Date
): boolean
```

`isMembershipExpiredNoticeDismissed` returns true only when all of these hold:

- `stored` is a string that starts with `expired:`.
- The rest parses as a date (`new Date`, not `NaN`).
- `elapsed = now.getTime() - dismissedAt.getTime()` satisfies `elapsed >= 0` and `elapsed < MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS`.

Anything else returns false, including null, `''`, an `expiring_soon:` value, `expired:` with a bad date, and a dismiss instant in the future. When `elapsed` is exactly the interval, return false so the notice is back at the end of the week.

The week is the dismiss instant plus seven days. It does not include `expiresAt`. A new expiry inside that week stays hidden. Renewing clears the notice because `getMembershipExpiryNotice` is no longer `expired`; it does not clear the stored value. If the membership expires again before the week ends, the notice stays hidden until the week ends.

Rewrite the comment on `getMembershipExpiryDismissalKey`. It is the equality key for an expiring-soon dismissal. An expired dismissal uses the two functions above and is stored in the same string field. Do not say that an expired dismissal lasts only for the session.

Export `MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS`, `membershipExpiredDismissalStoredValue`, and `isMembershipExpiredNoticeDismissed` from `packages/helpers/src/index.ts` beside `getMembershipExpiryDismissalKey`.

Helper tests, with a fixed `now` of `2026-06-08T12:00:00.000Z`:

- `membershipExpiredDismissalStoredValue(now)` is `expired:2026-06-08T12:00:00.000Z`.
- That value at `now` is dismissed.
- One millisecond before the interval ends is dismissed.
- Exactly `now + MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS` is not dismissed.
- Eight days later is not dismissed.
- A dismiss instant one minute in the future is not dismissed.
- `expiring_soon:2026-06-08T00:00:00.000Z`, null, `''`, and `expired:not-a-date` are not dismissed.
- The existing dismissal-key tests still pass unchanged.

## Where the string is stored

One value per device or browser, not per account. Two accounts on the same phone or the same browser share it. Do not put an account id in the value. Do not clear it on sign-out.

Mobile: `getPref` / `setPref` key `membership.expiry_dismissed_for` in `apps/mobile/src/prefs/prefsStore.ts`. The banner already reads and writes that key for expiring soon.

Web: `metd` on the `local-settings` cookie, through `getParsedLocalSettings` and `handleLocalSettingsUpdate` in `apps/web/src/utils/localSettings/localSettings.ts`. Update the legend line and the `metd` comment so they say the field holds either `expiring_soon:<expiresAt>` or `expired:<dismissedAt>`. In `apps/web/src/contexts/LocalSettings.tsx`, update the comment on the `metd: existingSettings.metd` line the same way. Do not add `metd` to the context state. The layout effect already copies `metd` from the cookie when other settings save. Leave that copy as it is.

## Web store

Add `apps/web/src/utils/membership/membershipExpiryDismissal.ts`. The toast and the banner both use it, so dismissing one hides the other on the same page.

- `readMembershipExpiryDismissal(): string | null` returns `getParsedLocalSettings().metd` when it is a string, otherwise null.
- `writeMembershipExpiryDismissal(stored: string)` spreads the current settings, sets `metd`, calls `handleLocalSettingsUpdate`, then notifies listeners.
- `subscribeMembershipExpiryDismissal(listener)` adds and returns an unsubscribe.
- Do not use `useSyncExternalStore` with a server snapshot of null and a client snapshot of the cookie. That mismatches hydration. Each component holds `string | null | undefined`, starts as `undefined`, and in an effect reads the value and subscribes. While the value is `undefined`, do not paint the expired notice.

Dismissing the expired notice writes `membershipExpiredDismissalStoredValue(new Date())`. Dismissing the expiring-soon notice still writes the dismissal key, through this same writer, so both listeners update.

## Mobile strip

`apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx`.

Remove `expiredDismissedThisLaunch` and `sessionExpiredDismissed`. An expired dismissal is the pref, including later in the same launch.

The hydrate effect runs for `expired` and for `expiring_soon`. It reads `membership.expiry_dismissed_for` into `dismissedFor` and then sets hydrated. For `none`, stay hydrated and hidden, and do not read the pref. Start `isHydrated` false whenever the notice is `expired` or `expiring_soon`, so a stored dismissal does not flash the strip.

`isVisible`:

- `none` is hidden.
- Not hydrated is hidden.
- `expiring_soon` is hidden when `dismissalKey !== null` and `dismissedFor === dismissalKey`, and when `daysRemaining` is null. That match is unchanged.
- `expired` is hidden when `isMembershipExpiredNoticeDismissed(dismissedFor, new Date())`.

`onDismiss` for `expired` writes `membershipExpiredDismissalStoredValue(new Date())` into state immediately, then `setPref`. For `expiring_soon`, keep writing `dismissalKey` when it is non-null. Do not write when the key is null.

Leave the message, the renew press (`onRenew`), the dismiss press, the colors, and `numberOfLines={1}` on the message. Do not add a More info control in this plan. Rewrite the file comment so an expired dismissal is the stored week and an expiring-soon dismissal is the key for that expiry.

## Web toast

`apps/web/src/components/Toast/MembershipExpirationToast.tsx`.

Remove `expiredDismissedRef`. Read and write `metd` only through the new module.

The effect depends on the stored value as well as `loggedInAccount`. Until the stored value is known, clear any toast and return. `isExpired` shows the danger toast only when `isMembershipExpiredNoticeDismissed(stored, new Date())` is false. `handleDismissExpired` writes `membershipExpiredDismissalStoredValue(new Date())` and clears the toast. `handleDismissExpiring` writes `dismissalKey` through the new writer when it is non-null, then clears the toast. The expiring-soon equality check stays `stored === dismissalKey`.

Leave the messages, `ROUTES.MEMBERSHIP`, and `membership_link_text`. Do not add a More info link. Clicking the membership link on the expired toast still dismisses it (that writes the week). Clicking it on the expiring-soon toast still writes the per-expiry key.

## Web banner

`apps/web/src/components/Banner/MembershipExpiredBanner.tsx`.

Remove the `dismissed` state. The banner renders only when the stored value is known, `notice.status === 'expired'`, and `isMembershipExpiredNoticeDismissed` is false. Replace the `dismissalKey !== null` condition. That condition hid every notice that had a key; an expired notice has no key, and this banner is the expired notice only. Do not use `getMembershipExpiryDismissalKey` to decide visibility here. You may stop calling it in this file.

Dismiss writes `membershipExpiredDismissalStoredValue(new Date())` through the new module. The renew link stays `ROUTES.MEMBERSHIP_RENEW` and `membershipPurchaseMessageKey`. Dismiss does not navigate. Do not add More info in this plan.

Dismissing the toast hides this banner without a second click, and dismissing this banner hides the toast, because both subscribe to the same writer.

## Web Playwright

In `apps/web/e2e/membership-expiry-dismissal.spec.ts`:

- Leave the expiring-soon test. It still dismisses, reloads, and stays hidden, and the banner stays absent.
- Replace "hides it until the next full load." The expired toast and `membership-expired-banner` are visible. Click the toaster Dismiss (the toast covers the banner control, as the comment already says). After that one click, the toast and the banner are both gone. Reload. Both stay gone. `capturePageLoad` the body with a label that the expired notice stays hidden after reload. Do not expect it to return on reload.
- Add a test on `e2e-api-keys-expired@example.com` (seeded expired; do not change that account's expiry, and do not use `e2e-user@example.com` for this test). Log in with the same login helper and password already in this file. After `/` has loaded, set `metd` on the existing `local-settings` cookie from the page: parse `decodeURIComponent` of the cookie value, set `metd`, write it back with `encodeURIComponent(JSON.stringify(...))` and `path=/`. That is the encoding `handleLocalSettingsUpdate` uses. Then reload.
  - `expired:` plus an instant eight days before `Date.now()` shows the toast and the banner.
  - `expired:` plus an instant one hour before `Date.now()` shows neither.
- Do not assert More info. That control is the next plan.

## Mobile flow

`apps/mobile/e2e/membership-expiry-dismissal.yaml`. Copy the login steps from `apps/mobile/e2e/shared/login-seeded-user-ui.yaml` and change only the email to `e2e-api-keys-expired@example.com`. Do not edit the shared login flow. That address is the seeded lapsed Trial (`tools/web/seed-e2e.mjs`, expiry one day in the past, terms already accepted). The password is the one in the shared login flow.

- `runFlow: shared/launch-and-connect.yaml` (`clearState: true`).
- Log in through the form.
- `extendedWaitUntil` visible `id: membership-expired-banner` at `TIMEOUT_SLOW`.
- `takeScreenshot` of the strip.
- Tap `id: membership-expired-banner-dismiss`.
- `assertNotVisible` that id.
- `launchApp` with `clearState: false`, then `runFlow: shared/connect-dev-client.yaml`, matching `apps/mobile/e2e/playback-resume-on-relaunch.yaml`.
- `assertNotVisible` `id: membership-expired-banner`.
- `takeScreenshot` after the relaunch.

Do not wait out seven days on the device. Do not assert More info.
