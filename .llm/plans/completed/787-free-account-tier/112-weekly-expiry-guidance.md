**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R71

## Runs after

30, 31

## Files

.cursor/rules/no-membership-expiry-notifications.mdc
.agents/skills/membership-expiry-ux-contract/SKILL.md

## Tests

No unit test, API integration test, Playwright spec, or Maestro flow. These files have no test runner. Do not add one.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What stays forbidden

Expiry is still in-app and derived on demand. Do not add a push, an email, a scheduled job, a `membership-expiry` notification category, or a preference toggle. Leave the Why section, the Don't list, the "Not covered by this rule" section, and the link to the 700 doc. Do not mention a plan or a step. Do not paste gate or banner sentences.

`getMembershipExpiryNotice` stays as it is. `MEMBERSHIP_EXPIRY_WARNING_DAYS` stays 14. `getMembershipExpiryDismissalKey` still returns null for `none` and for `expired`, and `expiring_soon:<trimmed expiresAt>` for a parseable expiring-soon notice. An expired dismissal is not an equality key.

## The rule

In `.cursor/rules/no-membership-expiry-notifications.mdc`, replace the dismissal bullet (the one that starts "Remember a dismissal with") with:

- Remember a dismissal in the same string field as today. The phone pref is `membership.expiry_dismissed_for`. The website cookie field is `metd`. One value per device or browser, shared by accounts on that device or browser. Do not put an account id in it. Do not clear it on sign-out.
- Expiring soon writes `getMembershipExpiryDismissalKey` (`expiring_soon:<expiresAt>`). A later expiry shows the notice again. Dismissing the warning does not hide the expired notice.
- Expired writes `membershipExpiredDismissalStoredValue` (`expired:<ISO instant>`) and is read with `isMembershipExpiredNoticeDismissed`. The interval is `MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS` (seven days). The notice stays hidden while the elapsed time is at least zero and less than that interval. At the interval, and when the stored instant is in the future, the notice shows. A new expiry inside the seven days stays hidden. Renewing hides the notice because the notice is no longer `expired`. It does not clear the stored value.

In the Do list, after the bullet that names `MembershipExpirationToast` and `MembershipExpiredBanner`, add:

- The expired notice on the phone strip and the website banner has one comparison control. Its label is `membership.lapsed_comparison.more_info`. It opens the lapsed comparison and does not dismiss the notice. The expiring-soon notice does not have that control. No other screen or page links to the comparison. The website route is `/membership/lapsed`, and only an expired account sees the table. That control is not a push and not an email.

Leave the bullet "Keep the presentation dismissible where it is intrusive."

## The skill

In `.agents/skills/membership-expiry-ux-contract/SKILL.md`, keep the frontmatter and the blank line after it. Keep the API contract and the copy principles.

Replace "Show a persistent expired-state reminder (mobile: bottom-chrome strip above the mini player)." with:

- Show the expired reminder in app (mobile: bottom-chrome strip above the mini player; website: toast and banner). Dismissing it hides it for seven days on that device or browser, then it returns. The expiring-soon notice keeps its per-expiry dismissal.

Replace the dismissal sentence under Shared helpers with:

- **Dismissal:** `getMembershipExpiryDismissalKey` is the expiring-soon equality key (`expiring_soon:${expiresAt}`). An expired dismissal is `membershipExpiredDismissalStoredValue` (`expired:<ISO instant>`), checked with `isMembershipExpiredNoticeDismissed` against `MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS` (seven days). Same stored field as the expiring-soon key. Expiring soon stays per expiry.

Under UI contract, add one bullet: the expired notice's comparison control uses `membership.lapsed_comparison.more_info` and is the only link to that screen. The expiring-soon notice does not link to it.

Leave `isMembershipExpiredAt`, `getMembershipExpiryNotice`, and `hasValidMembership` as they are. Leave the consistency checks.

## Out of this plan

Do not edit `accountMembership.ts`, the banner or toast components, the 700 doc (plan 110), the feature rule (plan 111), or string catalogs. Do not change `getMembershipExpiryDismissalKey` so that it returns the week. The week is the two helpers plan 30 adds.
