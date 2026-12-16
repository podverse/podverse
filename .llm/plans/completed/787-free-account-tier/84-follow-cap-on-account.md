**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R15

## Runs after

none

## Files

packages/helpers/src/dtos/account/accountMembershipStatus.ts
packages/helpers/src/lib/follow/followLimitTier.ts
packages/helpers/src/lib/follow/followLimitTier.test.ts
apps/api/openapi.yml

## Tests

Extend `packages/helpers/src/lib/follow/followLimitTier.test.ts` with the cases under **Reading the stored cap**. No API integration test, Playwright spec, or Maestro flow. This plan does not change a route's status codes. It documents a column `GET /auth/me` already returns on the membership status entity.

## Release scratchpad

## The account payload includes the follow cap

- Surfaces: api, mobile
- Change: The signed-in account payload's membership status includes the stored follow cap. Empty storage still means the shared default of 500. A stored -1 still means no cap. The phone can read the value on the next account refresh. Older snapshots that lack the field read as empty storage.
- Who notices: no one until the sign-in offer uses the value. A person whose account has a raised or unlimited follow cap keeps that cap.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## The column is already on the account payload

`AccountMembershipStatus.max_follows` is a nullable integer column. `GET /auth/me` loads `account_membership_status` and serializes that entity. The public `DTOAccountMembershipStatus` omits `max_follows`, so the phone's types cannot read it. `max_add_by_rss_feeds` is already on that DTO. Follow the same shape.

Add this field to `packages/helpers/src/dtos/account/accountMembershipStatus.ts`, after `max_add_by_rss_feeds`:

```ts
max_follows: number | null;
```

The phone stores the whole account payload in `account_snapshot.payload_json`. A snapshot written before this field exists has no `max_follows`. Readers treat a missing field as empty storage. Do not rewrite stored snapshots. Do not add a SQLite migration. Do not add a SQL migration.

In `apps/api/openapi.yml`, schema `AccountMembershipStatus`, add `max_follows` beside `max_add_by_rss_feeds`:

- type integer, nullable, format int64
- description: stored follow cap; null uses the shared default; -1 means no cap
- example: 500

Do not add a route. Do not change `accountToJson`. Do not change `getLoggedInAccount`. The entity already has the column.

## Reading the stored cap

Add `readStoredFollowCap` in `packages/helpers/src/lib/follow/followLimitTier.ts`.

```ts
export function readStoredFollowCap(
  stored: number | null | undefined
): number | null
```

- `null` or `undefined`: return `null`. The caller uses `DEFAULT_MAX_FOLLOWS` (500). Do not return 500 from this function.
- `FOLLOW_LIMIT_UNLIMITED` (`-1`): return `-1`.
- Any other integer, including `0` and integers that are not in `FOLLOW_LIMIT_TIERS`: return that integer.
- A non-integer: return `null`.

Do not use `resolveNumericFollowLimit` for this. That helper turns unlimited into the shared default. The sign-in offer needs unlimited to stay unlimited.

Do not add a follow cap to `AccountTrustEntitlements`. Plan 11 left that file alone. Do not edit `accountTrust.ts` or `accessTier.ts`.

## Tests

- `readStoredFollowCap(null)` and `readStoredFollowCap(undefined)` are `null`.
- `readStoredFollowCap(-1)` is `-1`.
- `readStoredFollowCap(500)` is `500`.
- `readStoredFollowCap(1000)` is `1000`.
- `readStoredFollowCap(0)` is `0`.
- `readStoredFollowCap(1.5)` is `null`.

## Out of this plan

Do not build the picker. Do not edit mobile screens. Plan 85 reads this field.
