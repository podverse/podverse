# 700-access-tiers-and-membership-gating

**Master step:** P2.4.1
**Model (author + implement):** Gemini 4 Neon
**Status:** done

## Scope

Establish three explicit access tiers across `apps/mobile` **and `apps/web`**, and stop treating
gating as a binary "logged in or not" check.

| Tier           | Meaning                                      |
| -------------- | -------------------------------------------- |
| **Anonymous**  | No account at all                            |
| **Account**    | Signed in, no paid membership                |
| **Membership** | Signed in **and** holding a valid membership |

The gate test is: does the feature require a **server-side write** or a **server-side job that must
run**? If yes it is membership-tier unless explicitly assigned otherwise.

Tier assignments are fixed in that rule
([`mobile-anonymous-vs-account-features`](/.cursor/rules/mobile-anonymous-vs-account-features.mdc)).
Anonymous: local subscribe, local list, filter, and sort,
downloads, offline playback, local seen state, and unsubscribing. A signed-out person has no queue
and no history. Account: cross-device seen state, synced channel subscribe, and following a person,
a playlist, or another account. Those do not need a valid membership. Membership: queue and history
sync, including now-playing handoff, remote playback control, and playback-position sync;
notifications; auto-download; clip create and edit; playlist create, update, and add. Playlist view,
delete, and like stay available, and clip delete stays available. A signed-in account that cannot
sync the queue does not add queue or history rows. Rows already on the server can be opened, played,
and removed. Add by RSS on a signed-out phone is anonymous: the phone parses, with no feed limit. A
signed-in phone uses that same parse when the account cannot save Add by RSS on the server, stores
those feeds for that account, and does not send them to the server. The website has no on-device
parse. Add and refresh there stay membership, and feeds already saved stay visible. Directory Add by
RSS stays Premium only.

### The seam is shared, not mobile-only

Web today splits gating in two places: call sites check `loggedInAccount` before an API call, and
`useMembershipGate` handles the resulting 403. There is no single tier concept. Both surfaces should
resolve tiers the same way, so one shared seam replaces the two parallel models.

**Implemented in `packages/helpers` (`src/lib/accessTier.ts`), not `helpers-requests`.** Tier
resolution is pure account derivation, and its only input — `deriveMembershipState` — already lives
in `@podverse/helpers` and is already consumed by both surfaces. Putting the resolver in
`helpers-requests` would have split membership derivation across two packages. `helpers-requests`
keeps what is genuinely HTTP-shaped: `parseMembershipGateError` plus a new
`accessDenialReasonFromGate` that maps a server 403 onto the shared `AccessDenialReason`, so a
proactive client check and a reactive server denial describe themselves identically.

| Surface | Consumes the seam via                                                                   |
| ------- | --------------------------------------------------------------------------------------- |
| Shared  | `packages/helpers` — `AccessTier`, `GatedFeature`, `evaluateFeatureAccess`              |
| Shared  | `packages/helpers-requests` — `accessDenialReasonFromGate` bridges 403s onto that model |
| Mobile  | `useAccessTier` hook; `GatedFeatureNotice` renders the denial                           |
| Web     | `useMembershipGate` refactored onto the shared resolver                                 |

Web's refactor must be behavior-preserving: existing login modals and 403 membership modals keep
working, now derived from one tier model instead of two independent checks.

### What the three tiers deliberately do not model

`hasValidMembership` is true for **Trial** as well as Premium, so a Trial holder resolves to
`membership` tier. The server draws a further line the client model does not: Trial accounts are
blocked from some Premium capabilities (directory add-by-RSS, and tighter refresh caps). Trial and
Premium share one Add by RSS feed limit. Refresh caps stay per tier. The Trial limitations list
does not state the Add by RSS limit. The Add by RSS library screen does not state it either. A
signed-in user learns the number from the at-limit refusal.

That is intentional. The tier model answers "is this capability plausibly available to this user",
and Trial-vs-Premium capability differences stay **server-authoritative** — a Trial user's request
goes out and the 403 surfaces through `accessDenialReasonFromGate` and the existing gate modal, the
same as before this detail. Adding a fourth tier would duplicate a policy the API already owns and
would drift from it.

Consequence to be aware of when reading gating code: `evaluateFeature(...).allowed === true` means
"not blocked by tier", not "will succeed". Call sites must still handle a 403.

### Lapsed membership

A lapsed member keeps a working app. Anonymous and account capabilities keep working, including
synced subscribe and the three follows. A membership-tier tap opens a renew dialog when the
membership is expired, and an upgrade dialog when the signed-in account is not a member and is not
expired. The dialog is on the tap. It is not a card on a usable screen.

On the phone, a lapsed account adds and refreshes Add by RSS with the phone parse, with no feed
limit and no server job. Feeds added that way stay on the phone for that account. Feeds saved on
the server while the account had a membership stay visible and refresh on the phone. On the
website, that account does not add or refresh, and feeds already saved stay visible.
`add_by_rss_add` and `add_by_rss_refresh` stay membership in the shared feature table. The phone
parse does not call those keys.

Renewal reminders appear at three points: when the user touches a membership feature, as a
persistent row in More/settings, and as a dismissible strip in the bottom chrome above the mini
player (or above the tab bar when nothing is playing).

Dismissing the expired notice hides it for seven days on that device or browser, then it returns.
Dismissing the expiring-soon notice still lasts for that expiry only. The expired notice is the
only control that opens the lapsed comparison, and the label is the catalog key
`membership.lapsed_comparison.more_info`. The expiring-soon notice does not link there. Nothing
else links there. The website page is `/membership/lapsed`, and only an expired account sees the
table. The public free-versus-premium table stays.

**Expiry is never a notification.** No push, no email, no scheduled job — see the rule
[`no-membership-expiry-notifications`](/.cursor/rules/no-membership-expiry-notifications.mdc). Each
surface derives "expiring soon" and "expired" on demand from the account snapshot it already holds
(`getMembershipExpiryNotice` in `@podverse/helpers`), so there is nothing to schedule, nothing to
deliver, and nothing for the user to unsubscribe from.

## Acceptance criteria

- A shared tier resolver in `packages/helpers` reports the active tier and denial reason; mobile and
  web both consume it and neither re-derives gating from auth state plus membership fields
  independently.
- Web's `useMembershipGate` uses the shared resolver. Signed-out subscribe opens login. A signed-in
  account can subscribe and follow without a valid membership. A membership-tier tap opens renew
  when the membership is expired, and upgrade when the signed-in account is not a member and is not
  expired.
- Every gated control renders one of: the working feature, an upgrade affordance, or a renewal
  affordance — never a control that silently fails.
- Anonymous and account tiers are fully usable with no membership present.
- A lapsed member can still browse, subscribe, filter, sort, download, and play. On the phone they
  can add and refresh Add by RSS. On the website they still see Add by RSS feeds already saved, and
  they do not add or refresh them.
- A signed-out user can add and refresh Add by RSS feeds on the phone.
- Renewal reminders render at the three points above, and the bottom-chrome strip is dismissible. An
  expiring-soon dismissal is remembered against the expiry it was dismissed for. An expired
  dismissal hides the notice for seven days on that device or browser, then the notice returns. The
  expired notice is the only link to the lapsed comparison.
- Queue and history for a lapsed account do not gain new rows. Rows already on the server can be
  played and removed. A text banner stays at the top of queue and history, on the phone and on the
  website, while the person is signed in and queue sync is denied. That banner is the exception to
  showing a gate only on tap. It is not the expired-membership strip. It has no dismiss control and
  no comparison link. The string key is `features.queue.membership_banner`.
- No expiry reminder is delivered by push, email, or a scheduled job.
- All user-facing copy resolves through i18n; no hardcoded strings.
- Unit tests cover tier resolution including the lapsed case, and E2E covers at least one gated
  control in each tier.

## Web parity references

- `packages/helpers-requests/src/api/parseMembershipGateError.ts` — `MembershipGateError`,
  `MembershipDenialReason`, `MEMBERSHIP_GATE_I18N_KEYS` (the seam to extend)
- `apps/web/src/hooks/useMembershipGate.ts`,
  `apps/web/src/utils/membership/modalForMembership403.tsx` (`Membership403FeatureContext`)
- `apps/web/src/components/Media/Header/SubscribeButton.tsx` — current login-then-403 split
- `apps/mobile/src/screens/more/MoreMembershipScreen.tsx`
- Existing mobile strings `features.search.add_needs_login` / `add_needs_membership` (removed by this
  detail; superseded by the shared `membership.gate.*` keys in the `consumer` catalog)
- Skill: **entitlement-gating-rollout**

## Verification

```bash
npm run lint
npm run test:unit
make e2e_test_web_report_spec SPEC=e2e/membership-gating.spec.ts
npm run mobile:e2e:test -- membership-gate
```
