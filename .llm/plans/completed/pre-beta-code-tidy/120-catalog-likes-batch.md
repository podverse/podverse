**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Catalog likes batch

`useLikesItemBatch` and `useLikesClipBatch` are one state machine. The only difference is which membership field and which toggle payload they send. Move that machine into one hook. Each public function stays, and each call site stays.

## Rows

R34, R35, R36

## Runs after

none

## Files

- apps/web/src/hooks/useCatalogLikesBatch.ts
- apps/web/src/hooks/useLikesItemBatch.ts
- apps/web/src/hooks/useLikesClipBatch.ts
- apps/web/src/hooks/__tests__/useCatalogLikesBatch.test.tsx

## Tests

Add `apps/web/src/hooks/__tests__/useCatalogLikesBatch.test.tsx` before changing the hook bodies. It imports `useLikesItemBatch` and `useLikesClipBatch`, the same way a screen does. Use `renderHook`, `act`, and `waitFor` from `@testing-library/react`. Mock `../../contexts/Account` and `../../factories/apiRequestService` the way `useLikesClipBatch.test.tsx` mocks them, and add `reqPlaylistToggleLike` on that mock.

Leave `apps/web/src/hooks/__tests__/useLikesClipBatch.test.tsx` in place. Do not change its assertions. It already expects a signed-out render to skip `reqPlaylistLikesMembership`, and a signed-in render to call it once with `{ clip_id_texts: ['e2eArchClip01'] }`.

The new file locks the fields the move could swap:

- Signed out, `useLikesItemBatch(['item-b', 'item-a'])` does not call `reqPlaylistLikesMembership`.
- Signed in, that same call requests `{ item_id_texts: ['item-a', 'item-b'] }` once. The ids are sorted. The argument has no `clip_id_texts` and no `add_by_rss_hash_ids`.
- When that response is `{ item_id_texts: ['item-a'], clip_id_texts: ['item-a'], add_by_rss_hash_ids: [] }`, `isLiked('item-a')` is true and `isLiked('item-b')` is false. The clip field is ignored.
- Signed in, `useLikesClipBatch(['clip-b', 'clip-a'])` requests `{ clip_id_texts: ['clip-a', 'clip-b'] }` once, with no `item_id_texts`.
- When that response is `{ item_id_texts: [], clip_id_texts: ['clip-a'], add_by_rss_hash_ids: [] }`, `isLiked('clip-a')` is true.
- After the item membership above, `reqPlaylistToggleLike` rejects. `toggle('item-a')` was called with `{ resource_type: 'item', item_id_text: 'item-a' }`, and `isLiked('item-a')` is true again after the rejection.
- After the clip membership above, `reqPlaylistToggleLike` rejects. `toggle('clip-a')` was called with `{ resource_type: 'clip', clip_id_text: 'clip-a' }`, and `isLiked('clip-a')` is true again after the rejection.

No API integration test. No Playwright spec. The request paths, the response fields, and the buttons that call these hooks stay as they are.

## Release scratchpad

none

## Issue

none

## Change

Add `useCatalogLikesBatch` in `apps/web/src/hooks/useCatalogLikesBatch.ts`. It is the body of `useLikesItemBatch` today, with the resource kind as the first argument: `'item' | 'clip'`.

`useLikesItemBatch` becomes:

```typescript
export function useLikesItemBatch(itemIdTexts: string[]) {
  return useCatalogLikesBatch('item', itemIdTexts);
}
```

`useLikesClipBatch` becomes the same call with `'clip'` and `clipIdTexts`. Keep both files, both exported names, and the return `{ isLiked, toggle, isBatchLoading, likedSet }`. Do not change any file that calls them.

### What stays the same for both kinds

- The batch key is `[...idTexts].sort().join('\u0001')`, or `''` when `idTexts` is empty. Sort a copy. Do not sort the array the caller passed.
- The effect depends on that key and `loggedInAccount` only.
- Signed out, or an empty key: `setLikedSet((prev) => (prev.size === 0 ? prev : new Set()))`, `setIsBatchLoading(false)`, and return. Do not call the API. Do not replace an already-empty set.
- Otherwise set loading, split the key on `\u0001`, and request membership. A cleanup that runs before the response sets `cancelled` and does not call `setLikedSet` or `setIsBatchLoading`.
- There is no `try/catch` around the membership request. A rejected membership leaves loading true.
- `isLiked` is `!isBatchLoading && likedSet.has(idText)`.
- `toggle` returns immediately when `loggedInAccount` is missing. It flips that one id in a new set, sends the toggle, then adds or deletes that id from `r.liked`. On rejection it puts that id back to the value it had in `was`. Other ids in the set stay. The `useCallback` dependencies stay `[loggedInAccount, likedSet]`.

### What the kind changes

Membership request:

- `'item'` sends `{ item_id_texts: ids }` and reads `res.item_id_texts`.
- `'clip'` sends `{ clip_id_texts: ids }` and reads `res.clip_id_texts`.

Toggle request:

- `'item'` sends `{ resource_type: 'item', item_id_text: idText }`.
- `'clip'` sends `{ resource_type: 'clip', clip_id_text: idText }`.

Send one field. Do not send the other kind's field, and do not send an Add by RSS field.

## Do not

- Do not edit `useLikesAddByRssBatch`. A row there can be liked under any hash `getAddByRSSHashIds` returns, the membership key is a `useMemo` of those hashes, an empty account always replaces the set with `new Set()`, and the toggle builds `add_by_rss_resource_data`. That is a different contract.
- Do not change `reqPlaylistLikesMembership` or `reqPlaylistToggleLike` in `packages/helpers-requests`.
- Do not add a `try/catch` that clears loading after a failed membership read.
- Do not change call sites. `ListEpisodeNodes`, `ListTrackNodes`, `ListClips`, `ClipHeaderPlaySection`, `CoreEpisodeHeaderPlaySection`, and `MediaPlayerVtsOverrideLikeButton` keep the hooks they import today.
