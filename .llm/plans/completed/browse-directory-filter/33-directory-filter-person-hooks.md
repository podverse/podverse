**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R16, R24, R25

## Runs after

30, 31

## Files

packages/orm/src/services/person/personCreditSync.ts
apps/api/src/test/directory-filter-person-index.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-person-index.integration.test.ts`, same app harness and person seed shape as `apps/api/src/test/person-directory.integration.test.ts`. No new route. No Meilisearch process.

- A person with `item_appearance_count` or `channel_cast_count` above 0 and a non-empty `display_name` is an upsert on `directory-people`. Text is `display_name`. A person with both counts at 0, or a blank display name, is a delete. A person with no public credit stays out, matching that existing test.
- Set the fake bridge after `startTestApp`. Startup registers the real bridge and would replace one set earlier. `recomputePersons` records one person note per id it was given. The test calls `flushDirectoryFilterPending` itself and sees those ids. Notes are not flushed once per credit inside the parse.
- `setDirectoryFilterIndexBridge(null)` in `afterEach`.

No Playwright spec and no Maestro flow.

## Release scratchpad

none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Person notes. `PersonService` in `person.ts` only reads. Do not edit that file. Area D owns its list SQL. The writes are `recomputePersons` in `personCreditSync.ts`, called from `syncItemPeople`, `syncChannelPeople`, and `recomputePersonsForFeed`.

Plan 30 indexes a person when `PUBLIC_PERSON` holds and `display_name` is non-empty, and stores `display_name` rather than `name_key`. This plan notes the person ids `recomputePersons` just updated. It does not change the count SQL.

## Hook

At the end of `recomputePersons`, after the `UPDATE`, note each id in the `personIds` argument:

```typescript
{ kind: 'person', id: String(personId), op: 'sync', wait: fromPolicy }
```

`fromPolicy` is true only when the caller is `recomputePersonsForFeed`. Thread a boolean into `recomputePersons`; do not add a second update. `syncItemPeople` and `syncChannelPeople` pass false.

`wait: true` makes a delete wait for the engine task. An upsert never waits, so a person who is still public does not pay the 10 second cap. A person whose counts just fell to 0, because a feed left the directory, does.

Do not flush inside `recomputePersons` or `syncItemPeople`. A parse recomputes people once per item. Flushing there would sync the engine once per item. The notes stay in the process map. Plan 31 flushes that map in `parseRSSFeedAndSaveToDatabase`'s `finally`, and `FeedService.refreshFeedPolicy` / `applyFeedModerationChanges` flush after a policy commit. This plan runs after plan 31 so those flushes exist. A test that calls `recomputePersons` without the parser calls `flushDirectoryFilterPending` itself.

`recomputePersonsForFeed` runs inside `FeedPolicyService.recomputePolicy` before that method returns. Its query is the people still credited on that feed. A feed that leaves the directory keeps those credit rows and drops the counts, so those people are in the note and the loader deletes the ones who reach zero. A credit that was removed is in the `previousPersonIds` passed to `syncItemPeople` / `syncChannelPeople`, not in the feed query. The policy flush in plan 31 sends whatever is pending, including these person notes.

Do not note from `PersonService.list` or `getByIdText`.

## Do not

- Do not edit `packages/orm/src/services/person/person.ts`.
- Do not put `name_key` on the document.
- Do not flush per item.
