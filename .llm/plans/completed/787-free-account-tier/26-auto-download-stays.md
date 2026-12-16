**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R80, R84

## Runs after

25

## Files

apps/api/src/test/account-devices.test.ts

## Tests

Add the expired-session case in `apps/api/src/test/account-devices.test.ts` next to `PUT /auto-download/channels returns 200 with valid data`. No controller edits. No Playwright spec or Maestro flow. Do not create a new test file.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flag that stays

`AccountDeviceAutoDownloadController.putChannels` in `apps/api/src/controllers/account/accountDeviceAutoDownload.ts` stays `skipMembershipStatus: false` with `apiKeyAccess` `settings` / `update`. An empty `channel_id_texts` list is still a membership write. Do not special-case the empty list.

## Tests

Expired session (`membership_expires_at` in the past), same body as the member success case: `403`, `code` `membership_expired`, service not called. The member success case stays.
