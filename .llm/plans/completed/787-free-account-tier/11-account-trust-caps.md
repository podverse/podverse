**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R8, R39, R46, R58

## Runs after

none

## Files

packages/helpers/src/lib/accountTrust.ts
packages/helpers/src/lib/accountTrust.test.ts

## Tests

Update `packages/helpers/src/lib/accountTrust.test.ts` as specified below. No API integration test, Playwright spec, or Maestro flow. Queue and history caps stay in `packages/helpers/src/lib/queue/queueResourceLimitTier.ts`. Do not edit that file or its test. `queueResourceLimitFor(null)` already returns `QUEUE_RESOURCE_DEFAULT_LIMIT` (10000) with no membership argument.

## Release scratchpad

none

Behavior is unchanged. The follow cap, the queue and history cap, directory Add by RSS, and taste counting already match the rows. This plan states that in a comment and in tests. If the scratchpad check refuses the commit because `accountTrust.ts` changed, append only the fenced entry:

```markdown
## Free-account caps unchanged

- Surfaces: api
- Change: No shipped change. The shared follow cap stays 500 for every membership state. The queue and history row cap stays the shared default. Directory Add by RSS stays Premium only. A Trial listen stays on that listener's taste profile and stays out of popularity.
- Who notices: no one
- Operator steps: none
```

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What is already true

Checked in `packages/helpers/src/lib/accountTrust.ts` and `packages/helpers/src/lib/queue/queueResourceLimitTier.ts`.

- `DEFAULT_MAX_FOLLOWS` is 500. `decideFollowRoom` in `packages/orm/src/services/account/accountFollowLimit.ts` passes that constant as `defaultLimit` whenever `max_follows` is empty. It does not read membership. A stored `max_follows` override still wins for every membership state. Do not add a second default for a lapsed account. Do not put a follow cap on `AccountTrustEntitlements`.
- `queueResourceLimitFor` returns `QUEUE_RESOURCE_DEFAULT_LIMIT` (10000) when `max_queue_resources` is null. It does not read membership. Trial, Premium, and a lapsed account share that cap. Free accounts do not add queue or history rows (area B, R32). Do not add a queue cap to `AccountTrustEntitlements`. Do not change 10000.
- `getDefaultEntitlementsForMembershipTier` returns `DEFAULT_TRUSTED_ACCOUNT_ENTITLEMENTS` for `AccountMembershipEnum.Premium` and `DEFAULT_UNTRUSTED_ACCOUNT_ENTITLEMENTS` otherwise. `allowDirectoryAddByRSS` is true only on the Premium default. Leave that split (R46). Do not add an expired branch. A lapsed account still has membership id Trial or Premium. Expiry is `hasValidMembership` in the API, which this file does not see.
- `membershipStoresListens` is true for Trial, and for Premium only while `trackStats` is true. `membershipCountsTowardPopularity` is true only for Premium with `trackStats` on. Trial is false even when `trackStats` is forced on. `AccountMembershipEnum` is only Trial and Premium. There is no free value to pass. An expired account never reaches the listen writer: `passesAccountGates` returns on `hasValidMembership` before a listen is stored, and `resolveAccountStoresListens` returns false when membership is invalid. Leave both formulas. Do not add an expiry argument. Area B keeps the listen and open routes as they are (R82).

Leave these numbers alone:

- `DEFAULT_MAX_ADD_BY_RSS_FEEDS` is 100 for Trial and Premium.
- Manual refresh defaults stay 5 (untrusted) and 20 (Premium).
- `allowNotifications` stays true on both defaults. Notifications stay membership in the tier table (plan 10) and on the API (area B).
- `trackStats` stays false on the untrusted default and true on the Premium default.

Do not edit `accessTier.ts`. Plan 10 owns that file. Do not edit `packages/orm`, the API, or `syncSharedTasteInfluence`.

## Comment

On `DEFAULT_MAX_FOLLOWS`, replace the existing one-line comment with: the shared follow cap when `max_follows` is empty, used for every membership state, including a lapsed account.

On `membershipCountsTowardPopularity`, keep the existing sentences. Add that an expired membership never reaches this function or `membershipStoresListens`. Callers check a valid membership first. Do not mention a plan or a row number.

## Tests

In `accountTrust.test.ts`:

- `expect(DEFAULT_MAX_FOLLOWS).toBe(500)`. Import the constant from `./accountTrust.js`.
- `resolveAccountEntitlements(AccountMembershipEnum.Trial, null).allowDirectoryAddByRSS` is false.
- `resolveAccountEntitlements(AccountMembershipEnum.Premium, null).allowDirectoryAddByRSS` is true.
- Replace the separate `membershipStoresListens` and `membershipCountsTowardPopularity` describes with one table of the four pairs. Trial with `trackStats` false: stores true, counts false. Trial with `trackStats` true: stores true, counts false. Premium with `trackStats` false: stores false, counts false. Premium with `trackStats` true: stores true, counts true.

The name of that test states the constraint: a Trial listen is stored for that listener and never counts toward popularity, including when `trackStats` is on, and a Premium listen counts only while `trackStats` is on.

Leave the existing Add by RSS limit tests (100, override 7, unlimited resolves to 100).

## Out of this plan

Do not decide R15, R31, R67, R73, R74, or R75. Do not change what a lapsed user sees. Do not change what happens to their queue rows or their feeds. Those rows belong to other areas. The taste profile stays readable because those read routes already skip the membership check. Do not add a read gate here.
