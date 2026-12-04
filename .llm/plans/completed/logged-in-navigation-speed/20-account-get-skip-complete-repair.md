**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 20 — `AccountService.get` skips the settings repair when nothing is missing

## Issue

[#534](https://github.com/podverse/podverse/issues/534) — "`/auth/me` gets cheaper without
changing its response shape".

## Rows

R28, R13, R16, R18, R23

## Runs after

none

## Why

`AccountService.get` (`packages/orm/src/services/account/account.ts`, method `get`) runs on every
authenticated API request: `verifyTokenAndMembership` and `verifyApiKeyAndMembership` in
`apps/api/src/lib/auth/index.ts` call it through `getAccountMatchingJwtIdentity` and
`getAccountService().get`. `/auth/me` calls it a second time in
`AccountController.getLoggedInAccount`. Each call runs these queries in sequence:

1. `repositoryRead.findOne` with `requiredRelations` merged into the caller's relations.
1. `ensureAccountSettings(account, { alwaysCreate: false, … })`. When every settings row exists,
   this still runs `notificationRepo.findOne` with `account_settings_notification_types` on the
   **read-write** pool, then `AccountNotificationPreferenceService.seedDefaultsForAccount`. That
   runs two `repositoryRead.find` calls, plus a `save` only when a category row is missing.
1. `repositoryRead.findOne` again with the same relations.

For an account whose rows are all in place, steps 2 and 3 change nothing. That is four extra round
trips per call, eight per `/auth/me`, and step 3 repeats the wide join that plan 21 makes cheaper.

## Change

Decide from data already loaded whether the repair has anything to do. Skip it, and the second
load, when it has nothing to do. When anything is missing, run today's repair and refetch
exactly as now.

### `AccountNotificationPreferenceService.hasEveryCategory`

Add to `packages/orm/src/services/account/accountNotificationPreference.ts`:

```ts
/** True when the account has a preference row for every category in `NOTIFICATION_CATEGORY_VALUES`. */
async hasEveryCategory(account_id: number): Promise<boolean> {
  const rows = await this.repositoryRead.find({
    where: { account_id },
    select: { category: true },
  });
  const present = new Set(rows.map((row) => row.category));
  return NOTIFICATION_CATEGORY_VALUES.every((category) => present.has(category));
}
```

It reads `repositoryRead`, the same pool `seedDefaultsForAccount` uses for its existence check.

### `AccountService.get`

Replace the body after the `!id` guard with:

1. Build one options object and use it for both loads:
   `const findOptions: FindOneOptions<Account> = { ...(config || {}), where: { id }, relations: mergedRelations };`
   (the refetch today passes only `where` and `relations`; no caller passes any other option, so
   sharing the object changes nothing for today's callers and lets plan 21's
   `relationLoadStrategy` reach the refetch).
1. Run the first load and the preference check in parallel:

   ```ts
   const [account, hasEveryPreference] = await Promise.all([
     this.repositoryRead.findOne(findOptions),
     new AccountNotificationPreferenceService().hasEveryCategory(id),
   ]);
   ```

1. `if (!account) { return null; }` (unchanged).
1. `if (hasEveryPreference && accountSettingsAreComplete(account)) { return account; }`
1. Otherwise run today's path unchanged:
   `await this.ensureAccountSettings(account, { alwaysCreate: false, locale: getDefaultLocale() });`
   then `return this.repositoryRead.findOne(findOptions);`.

Add a module-level function in the same file, next to `requiredRelations`, that is the exact
inverse of the conditions `ensureAccountSettings` acts on in its `alwaysCreate: false` branch:

```ts
/** False when `ensureAccountSettings` would insert a settings row or a default notification type. */
function accountSettingsAreComplete(account: Account): boolean {
  const settings = account.account_settings;
  if (!settings) {
    return false;
  }
  if (!settings.account_settings_locale || !settings.account_settings_playback) {
    return false;
  }
  const notification = settings.account_settings_notification;
  if (!notification) {
    return false;
  }
  const types = notification.account_settings_notification_types;
  return Array.isArray(types) && types.length > 0;
}
```

`requiredRelations` always loads every relation this function reads, so an unloaded relation
counts as missing and takes the repair path. That path is safe because it is today's behavior.

Leave `ensureAccountSettings`, `requiredRelations`, `seedDefaultsForAccount`, `getByEmail`,
`getByUsername`, and every caller unchanged. Do not edit `apps/api`; plan 21 owns the
`/auth/me` controller.

## What stays true (R16, R23)

- **Repair still runs whenever it has work.** A user can remove notification types through
  `AccountSettingsNotificationTypeService.delete`. When none are left, the next `get` re-adds the
  two defaults, as it does today, because `accountSettingsAreComplete` returns false on an empty
  types array. Do not replace the check with a per-process "already repaired" memo. A memo would
  stop that re-add until the process restarts.
- **Preference rows** are only ever inserted or updated (`upsert`, `seedDefaultsForAccount`). A
  missing category still triggers `seedDefaultsForAccount` through `ensureAccountSettings`.
  Notification delivery (`packages/parser/src/lib/notifications/sharedNotificationHelpers.ts`,
  `handlePersonAppearanceNotifications.ts`) already falls back to category defaults when a row is
  missing.
- **The return value** has the same entity shape: the same relations from the same `findOne`
  options. When nothing is missing, it is the first load instead of a second identical one.
- **Read and read-write** point at the same host today (`packages/orm/src/factory.ts`). If they
  are split later, a lagging replica that hides rows sends the call down the repair path. That path
  is idempotent (`orIgnore` inserts), so the result matches today's.
- No response, route, OpenAPI, or DTO change.

## Files

packages/orm/src/services/account/account.ts
packages/orm/src/services/account/accountNotificationPreference.ts
packages/orm/src/services/account/account.test.ts
packages/orm/src/services/account/accountNotificationPreference.test.ts
apps/api/src/test/account-settings-repair.integration.test.ts
release-notes/scratchpad.md

## Tests

- **New unit test** `packages/orm/src/services/account/account.test.ts` (vitest, mock
  `@orm/db/index.js` and `./accountNotificationPreference.js` the way
  `accountNotificationPreference.test.ts` mocks the data sources). Cases:
  - Complete account and `hasEveryCategory` true: `findOne` is called once, no read-write
    repository method is called, and the first load's entity is returned.
  - `hasEveryCategory` false: the repair runs (`seedDefaultsForAccount` called) and `findOne` is
    called twice with the same options object.
  - Settings present but `account_settings_playback` null: repair and refetch run.
  - `account_settings_notification_types` empty: repair and refetch run.
  - `findOne` returns null: returns null without repair.
  - Caller options such as `relationLoadStrategy: 'query'` reach both `findOne` calls.
- **Update** `accountNotificationPreference.test.ts`: `hasEveryCategory` is true when every
  `NOTIFICATION_CATEGORY_VALUES` row exists, and false when one is missing.
- **New API integration test** `apps/api/src/test/account-settings-repair.integration.test.ts`
  (real stores via `startTestApp`; account creation as in `account-follow-limit.integration.test.ts`
  `createAccount`). Each case creates an account, removes rows with `manager.query`, calls
  `new AccountService().get(id)`, and checks the rows are back:
  - Delete the `account_settings_playback` row: `get` returns `account_settings_playback` with
    `preferred_media_type` equal to `DEFAULT_MEDIA_TYPE_PREFERENCE`.
  - Delete both `account_settings_notification_type` rows: `get` returns both default types.
  - Delete one `account_notification_preference` row: after `get`, every category has a row.
  - Untouched account: two `get` calls return equal settings and leave row counts unchanged.

## Release scratchpad

```markdown
## Authenticated API requests skip the account settings repair when nothing is missing

- Surfaces: api, workers, parser (every caller of `AccountService.get`)
- Change: loading an account checks the rows it already loaded, plus one parallel check of
  notification preference categories, before repairing missing settings rows. An account with
  every row in place now costs one account query instead of five sequential queries. A missing
  settings row, missing default notification types, or a missing preference category is still
  repaired on that read, exactly as before.
- Who notices: logged-in users on web and mobile; every authenticated call answers sooner,
  `/auth/me` most of all
- Operator steps: none
```
