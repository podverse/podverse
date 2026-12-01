**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R16, R24, R25

## Runs after

30

## Files

packages/orm/src/services/account/account.ts
packages/orm/src/services/account/accountProfile.ts
apps/api/src/test/directory-filter-account-index.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-account-index.integration.test.ts`. Follow an existing account integration test for the fixture (`example.com` addresses only). No new route. No Meilisearch process.

- `loadDirectoryFilterSync` upserts an account whose `sharable_status_id` is Public and whose display name is non-empty. It deletes when the status is not Public or the display name is null or blank. The document text is the display name and nothing else.
- Set the fake bridge after `startTestApp`. Startup registers the real bridge and would replace one set earlier. `AccountService.update` from Public with a name to Private flushes one note with `wait: true`. An update that stays Private and keeps a null display name flushes nothing. `AccountProfileService.update` that sets a display name on a Public account flushes `wait: false`. Clearing that name flushes `wait: true`.
- `setDirectoryFilterIndexBridge(null)` in `afterEach`.

No Playwright spec and no Maestro flow.

## Release scratchpad

none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

User-chip hooks. Plan 30 indexes an account only when `sharable_status_id` is Public and `account_profile.display_name` is non-empty after trim. The document text is that display name. Username, email, and bio are not stored.

New accounts are created Private with a null display name (`AccountService.create`). Do not note `create`. The first time the row can enter the index is `update`.

## Indexed

A row is indexed when `sharable_status_id === SharableStatusEnum.Public` and `display_name` trims to a non-empty string. The profile service already stores a whitespace-only name as null. Treat null and a trim-empty string the same.

## Hooks

`AccountService.update` loads the account, then updates the profile and `sharable_status_id`. Before those writes, read the current status and display name (the profile relation or one profile read). After both saves succeed, compare previous and saved:

- Saved row is indexed and the display name or the indexed/not-indexed state changed: note `{ kind: 'account', id: account.id_text, op: 'sync', wait: false }` and flush.
- Previous row was indexed and the saved row is not: note `{ op: 'sync', wait: true }` and flush. The loader deletes.
- Neither side is indexed, or the indexed text did not change: do not note. A locale-only save on a private account must not call the engine.

`AccountProfileService.update` is also called from `apps/workers/src/commands/orm/alphaSim/seedAlphaSimUsers.ts`, not only from `AccountService.update`. After its save, note the account when the saved display name differs from the previous one. `wait: true` when the account is Public and the name just became empty, or when the name changed on a Public account that is no longer indexed. `wait: false` when the saved name is non-empty and the account is Public. Do not note when the account is not Public. `AccountService.update` calls this method and then changes status. The profile hook may flush a name change, and the account hook flushes the status change. Two flushes on one settings save are fine. Do not skip the profile hook to avoid that.

Flush after the save returns, in the same method. Do not flush from `create`.

## Do not

- Do not match username, email, bio, or the word Anonymous.
- Do not edit `getManyPublic`.
- Do not edit the engine client or list SQL.
