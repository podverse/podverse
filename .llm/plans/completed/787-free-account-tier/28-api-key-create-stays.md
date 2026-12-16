**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R55

## Runs after

none

## Files

apps/api/src/test/account-api-keys.integration.test.ts

## Tests

`apps/api/src/test/account-api-keys.integration.test.ts` already has "lets an expired membership list and revoke, and refuses create". Keep that test. Do not add a duplicate. No controller edits. No Playwright spec or Maestro flow.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flags that stay

Do not change `apps/api/src/controllers/account/accountApiKey.ts`.

- `create` stays `skipMembershipStatus: false`. There is no `apiKeyAccess` on this handler. Do not add one.
- `list` and `revoke` stay `skipMembershipStatus: true` with `skipTermsAcceptance: true`.

`verifyApiKeyAndMembership` still forces membership for every key on every other route. Do not change `apps/api/src/lib/auth/index.ts`.

## Tests

Re-read the existing expired-membership test and leave it asserting: list and revoke succeed, create returns `403` `membership_expired`. If that assertion is missing either list or revoke, add only the missing one. Do not weaken create.
