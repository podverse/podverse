**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R16, R17, R18

## Runs after

none

## Files

packages/helpers/src/lib/addByRSS/guid.ts
packages/helpers/src/lib/addByRSS/guid.test.ts
packages/helpers/src/index.ts
apps/web/src/utils/addByRSS/listedFeeds.ts
apps/web/src/utils/addByRSS/listedFeeds.test.ts
apps/web/src/utils/addByRSS/remoteItemRefs.ts
apps/web/src/utils/addByRSS/publisherLinks.ts
apps/web/src/utils/addByRSS/artistPageAddByRss.ts
apps/web/src/utils/addByRSS/actions.ts
apps/mobile/src/lib/addByRss/publisherRefs.ts

## Tests

Move the existing `normalizeAddByRSSGuid` cases from `listedFeeds.test.ts` into `guid.test.ts` before deleting the web function. `publisherRefs.test.ts` already locks the mobile string results and stays as it is. No new Playwright spec and no Maestro flow. Do not add an operator command block.

## Release scratchpad

none

## Issue

none

## Contract

Web `normalizeAddByRSSGuid` in `listedFeeds.ts` and the private `normalizeGuid` in `apps/mobile/src/lib/addByRss/publisherRefs.ts` return the same value for every `string | null | undefined`: trim, lowercase, and null when the result is empty. Mobile also returns null when the value is not a string. Web's parameter type never passes a non-string, so adding that guard does not change web results.

These are different and stay where they are:

- `apps/mobile/src/lib/addByRss/addByRssArtistIndex.ts` `normalizeGuid` returns `''` for an empty guid. Callers use that string as a map key and check `length`. Do not switch it.
- `apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.ts` has a private `normalizeGuid` for `string | null` that matches this helper. This plan does not edit screens.
- `packages/parser-mapping` and `packages/orm` fold guids inside their own collectors. Do not edit them.

## Helper

Add `packages/helpers/src/lib/addByRSS/guid.ts`:

```typescript
/** Trimmed, lowercased guid. Null when missing, not a string, or empty after trim. */
export const normalizeAddByRSSGuid = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  return normalized === '' ? null : normalized;
};
```

In `packages/helpers/src/index.ts`, add this line next to the other `./lib/addByRSS/` exports (after `redirectCredentials.js` is a fine place):

```typescript
export * from './lib/addByRSS/guid.js';
```

`guid.test.ts` imports from `./guid.js` and keeps the five cases that live in `listedFeeds.test.ts` today:

- `'  ABC-Def-123 '` is `'abc-def-123'`
- `''`, `'   '`, `null`, and `undefined` are null

Remove that `describe` block and the `normalizeAddByRSSGuid` import from `listedFeeds.test.ts`. Leave the other cases in that file.

## Call sites

Delete `normalizeAddByRSSGuid` from `listedFeeds.ts`. Do not re-export it from there.

Import `normalizeAddByRSSGuid` from `@podverse/helpers` in:

- `remoteItemRefs.ts` (it also keeps `toAddByRSSComparableFeedUrl` from `./listedFeeds`)
- `publisherLinks.ts` (add it to the existing `@podverse/helpers` value import; keep `toAddByRSSComparableFeedUrl` from `./listedFeeds`)
- `artistPageAddByRss.ts` (replace the `./listedFeeds` import; that file imports nothing else from `listedFeeds`)
- `actions.ts` (add it to the existing `@podverse/helpers` value import that already has `createAddByRSSId`, `createAddByRSSIdText`, and `sleep`; remove it from the `./listedFeeds` import)

In `publisherRefs.ts`, delete the private `normalizeGuid` and call `normalizeAddByRSSGuid` from `@podverse/helpers` at the two call sites (`podcast_guid` and `remoteItem.feed_guid`). Leave `normalizeUrl` as it is. Mobile import stays the package barrel, which this folder already uses.

Web relative imports stay extensionless. The helpers file and its test use a `.js` specifier.
