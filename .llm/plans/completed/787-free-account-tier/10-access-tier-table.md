**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R4, R5, R9, R19, R20, R21, R22, R23, R46

## Runs after

none

## Files

packages/helpers/src/lib/accessTier.ts
packages/helpers/src/lib/accessTier.test.ts

## Tests

Update `packages/helpers/src/lib/accessTier.test.ts` as specified below. No API integration test, Playwright spec, or Maestro flow. This plan does not change a route or a screen.

## Release scratchpad

## Shared gate table lets a free account subscribe

- Surfaces: web, mobile
- Change: Synced channel subscribe, and following a person, a playlist, or another account, are account tier. A signed-in account is allowed with or without a valid membership. Signed out still needs an account. Queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync stay on `queue_history_sync` at membership. Directory Add by RSS stays membership as the client floor. Call sites and the API follow this table in later plans of the same set.
- Who notices: a signed-in person whose Trial or Premium has lapsed, once the later plans ship. Mobile already calls `evaluateFeature('subscribe_sync')` on the podcast, album, artist, and full-player screens, so this table is the answer those screens use. Web subscribe still goes through the API until area E.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What this plan changes

`FEATURE_REQUIRED_TIER` in `packages/helpers/src/lib/accessTier.ts`. Leave `AccessTier`, `accessTierFromMembership`, `accessTierSatisfies`, and `evaluateFeatureAccess` as they are. A lapsed member is already `account` (`isLoggedIn` and not `isMember`). There is no fourth tier. Do not add a `premium` tier. Premium-only stays the `allowDirectoryAddByRSS` flag in `accountTrust.ts`, which plan 11 locks. Do not edit `accountTrust.ts`.

`evaluateFeatureAccess` already returns `allowed` when the account's tier rank meets the key, before it looks at `isExpired`. An account-tier key is allowed for a lapsed account. A membership-tier key still returns `membership_expired` when `isExpired` is true and `needs_membership` when the signed-in account is not expired. A signed-out caller still gets `needs_account`. Leave that order.

## Signup stays a Trial (R4)

Public signup is `AccountService.create` in `packages/orm/src/services/account/account.ts`. It sets `account_membership_id` to `AccountMembershipEnum.Trial`, then `BillingMembershipExtensionService.startTrialWithManager`. That is the only public create. Do not edit that file. Do not add a membership enum value. Do not add a signup that skips the trial.

Management `grantInitialMembership` in `apps/management-api/src/routes/users.ts` can start a Trial, grant Premium, or record a past expiry. That is an operator tool. Leave it.

## Keys to set to `account`

| Key | Row |
| --- | --- |
| `subscribe_sync` | R5. It is `membership` today. Move it to `account`. |
| `follow_person` | R9. Add this key. |
| `follow_playlist` | R9. Add this key. |
| `follow_account` | R9. Add this key. |

`seen_state_sync` is already `account`. Leave it.

Put the three new keys on `GatedFeature` and on `FEATURE_REQUIRED_TIER` next to `seen_state_sync` and `subscribe_sync`. Use these exact strings. Later plans call `evaluateFeature('follow_person')`, `evaluateFeature('follow_playlist')`, and `evaluateFeature('follow_account')`.

Channel subscribe stays `subscribe_sync`. Person, playlist, and account each have their own key because the call sites are different screens and the summary asks for the keys here. All three are the same tier as `subscribe_sync`.

Unfollow stays `unsubscribe`, which is already `anonymous`. Do not add an unfollow key.

Comment on that group, in the file's own words: synced channel subscribe and these three follows need an account and do not need a valid membership. The file header can keep pointing at `mobile-anonymous-vs-account-features`. Area K updates that rule. Do not edit the rule here.

## Listening across devices stays `queue_history_sync` (R19–R23)

One existing key already covers all five rows. Leave `queue_history_sync` at `membership`. Do not add `playback_position_sync`, a handoff key, or a playing-on-device key.

| Row | What it is in the app | Key |
| --- | --- | --- |
| R19 | Queue sync | `queue_history_sync` |
| R20 | History sync. History is the other zone of the same sync. | `queue_history_sync` |
| R21 | Now-playing handoff. `useCrossDevicePlayback` turns the whole cross-device feature on with `canUse('queue_history_sync')`. | `queue_history_sync` |
| R22 | Remote "Playing on device" control. Commands are that same feature. `POST /account/playback/commands` is membership on the API (area B). | `queue_history_sync` |
| R23 | Playback-position sync. The synced position is the queue row's `playback_position` and the cross-device published state, both behind this key. | `queue_history_sync` |

`queue_history_local` stays `anonymous`. A free account having no queue is screen behavior (area D, same as signed out). It is not a change to this key. The on-device last-playback snapshot and the local playback position are not keys in this table (area D, R28 and R29).

Comment on `queue_history_sync`: this key is queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync. The on-device position is outside this table.

## Keys that stay where they are

Leave these at `membership`:

- `add_by_rss_add` and `add_by_rss_refresh`. The phone parse for a free account is area F. It does not use these keys. The server path stays membership.
- `clip_authoring`
- `notifications`
- `auto_download`
- `directory_add_by_rss` (R46). Membership is the client floor. A Trial member still passes this function and can still get a server 403. The comment already says that. Keep it. Do not teach `evaluateFeatureAccess` to tell Trial from Premium.
- `queue_history_sync`

Leave these at `anonymous`: `subscribe_local`, `unsubscribe`, `subscription_list`, `downloads`, `offline_playback`, `queue_history_local`, `seen_state_local`, `add_by_rss_view`.

## Tests

Keep the four fixtures (`ANONYMOUS`, `ACCOUNT`, `MEMBER`, `LAPSED`).

Move `subscribe_sync` out of `MEMBERSHIP_FEATURES`. Add `ACCOUNT_FEATURES`: `seen_state_sync`, `subscribe_sync`, `follow_person`, `follow_playlist`, `follow_account`.

The existing "classifies every declared feature" test must still list every key in `FEATURE_REQUIRED_TIER` exactly once across the anonymous list, `MEMBERSHIP_FEATURES`, and `ACCOUNT_FEATURES`.

Add these cases:

- Each `ACCOUNT_FEATURES` key is allowed for `ACCOUNT`, `LAPSED`, and `MEMBER`.
- Each `ACCOUNT_FEATURES` key for `ANONYMOUS` is `{ allowed: false, reason: 'needs_account', requiredTier: 'account' }`.
- Fold the existing `seen_state_sync` case into that loop.
- `queue_history_sync` for `LAPSED` is `{ allowed: false, reason: 'membership_expired', requiredTier: 'membership' }`.
- `queue_history_sync` for `ACCOUNT` is `{ allowed: false, reason: 'needs_membership', requiredTier: 'membership' }`.
- `queue_history_sync` for `MEMBER` is allowed.
- `directory_add_by_rss` stays in `MEMBERSHIP_FEATURES`, so a lapsed account is denied and `MEMBER` is allowed. Do not add a Trial-denied case in this file.
- Signing in is never a stricter answer (R1, R2). For every key, when `ANONYMOUS` is allowed, `ACCOUNT` and `LAPSED` are allowed too.

Leave the existing clip-authoring and add-by-RSS lapsed cases. They still describe membership-tier keys.

## Out of this plan

Do not edit API routes, clients, rules, docs, string catalogs, `accountTrust.ts`, `membershipFeatureComparison.ts`, or `packages/orm`. Do not decide R15, R31, R67, R73, R74, or R75.
