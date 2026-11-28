**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Faker membership tier label

`account_membership.tier` allows `trial` and `premium` (`packages/orm/src/entities/account/accountMembership.ts`, check constraint in `infra/k8s/base/ops/source/database/linear-migrations/app/0001_app_schema.sql`). `AccountMembershipEnum.Premium` is `2` (`packages/helpers/src/lib/accountMembership.ts`). The faker spec still tells a generator to insert tier `basic` and to branch on `membershipType === 'basic'`.

Correct that tier word. Do not rename the example emails `basic-valid@example.com` and `basic-expired@example.com`. Those strings match `tools/qa/src/faker/constants.ts`. Do not edit that source file. Do not change the English word "basic" in `02c-media-audio-generator.md` or `02d-media-video-generator.md` (those lines mean a simple media file, not a membership tier). Do not audit other lookup tables. Do not edit `01-architecture.md` or `08-llm-skills.md` (plan 160).

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/qa/docs/faker/03-lookup-tables.md
- tools/qa/docs/faker/04a-account-core.md
- tools/qa/docs/faker/04c-account-membership.md
- tools/qa/docs/faker/04e-account-devices-purchases.md

## Issue

none

## Tests

none

## Release scratchpad

none

## Path ledger

No file is moved, merged, or deleted. No URL changes.

## Edit `03-lookup-tables.md`

Anchor: heading `### 2. AccountMembership`.

In the tier table, change the id 2 cell from `basic` to `premium`. Leave id 1 as `trial`.

Anchor: `-- AccountMembership` inside `## Database Seeding Requirements`.

Change the seed line from `(2, 'basic')` to `(2, 'premium')`. Leave `(1, 'trial')`.

Leave the `basic-valid@example.com` and `basic-expired@example.com` keys in `SPECIAL_ACCOUNT_MEMBERSHIP_MAP`. They already map to `AccountMembershipEnum.Premium`.

## Edit `04a-account-core.md`

Anchor: heading `### Special Account Configuration`.

In that table, change the Membership cell `Basic` to `Premium` on the `basic-valid@example.com` row and the `basic-expired@example.com` row. Leave the email cells. Leave the description cells (`Active premium user`, `User with expired premium`).

Anchor: `export interface GeneratedAccount`.

Change `membershipType: 'trial' | 'basic'` to `membershipType: 'trial' | 'premium'`.

Anchor: `generateSpecialAccounts`.

Change

`specialAccount.email.includes('basic') ? 'basic' : 'trial'`

to

`specialAccount.email.includes('basic') ? 'premium' : 'trial'`

The `includes('basic')` test stays, because the email local-part still contains `basic`.

## Edit `04c-account-membership.md`

Anchor: `AccountMembershipStatusGenerator.generate`.

Change `account.specialConfig.membershipType === 'basic'` to `account.specialConfig.membershipType === 'premium'`.

The two `AccountMembershipEnum` branches stay as they are (`Premium` when the type matches, `Trial` otherwise).

## Edit `04e-account-devices-purchases.md`

Anchor: `AccountPurchasesGenerator`.

Change the three comments `Only for basic members, 30% chance` to `Only for premium members, 30% chance`.

Anchor: heading `## Summary`.

In that table, change `basic members` to `premium members` on the App Store, Google Play, and PayPal rows. Leave the counts.

## Check

Search `tools/qa/docs/faker/` for `membershipType` and for the `account_membership` seed tuple. The tier value is `premium`. The emails `basic-valid@example.com` and `basic-expired@example.com` are still present.
