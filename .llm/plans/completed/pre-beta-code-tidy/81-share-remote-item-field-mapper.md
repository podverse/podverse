**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the remote-item field mapper used three times on a channel

`compatChannelPodrollRemoteItemDtos`, `compatPublisherClaimDto`, and `compatChannelRemoteItemDtos` each build the same five fields from `feedGuid`, `feedUrl`, `itemGuid`, `title`, and `medium`. A slice limit or a url check has to be fixed in all three today. Publisher dedupe stays where it is. Podroll and channel remote items stay undeduped.

## Rows

R22, R23, R24

## Runs after

80

## Files

- `packages/parser-mapping/src/compat/partytime/remoteItemField.ts` (new)
- `packages/parser-mapping/src/compat/partytime/channel.remoteItemField.test.ts` (new)
- `packages/parser-mapping/src/compat/partytime/channel.ts` (`compatChannelPodrollRemoteItemDtos`, `compatPublisherClaimDto`, `compatChannelRemoteItemDtos`)

## Tests

Add `packages/parser-mapping/src/compat/partytime/channel.remoteItemField.test.ts`. It calls the three public functions on `channel.ts`. `channel.publisherClaims.test.ts` stays as it is and still covers publisher dedupe, case, and a missing `feedGuid`. No API integration, Playwright spec, or Maestro flow.

## Release scratchpad

none

## Issue

none

## Leave the value time-split mapper alone

`buildItemValueTimeSplits` in `packages/parser-mapping/src/compat/partytime/value.ts` maps a remote item too, and its `item_guid` slice is `varchar_normal` (255). The three channel functions slice `item_guid` to `varchar_uri` (2083). Do not point the value time-split mapper at this helper. That stored-guid limit is [issue 427](https://github.com/podverse/podverse/issues/427), and changing it changes a saved guid. This plan does not edit `value.ts`.

## Shared helper

New file `remoteItemField.ts`. Named export `compatRemoteItemFieldDto`. Import it from `channel.ts` only. Do not add it to `packages/parser-mapping/src/index.ts`.

`.js` specifiers. Type-only imports on their own line.

```typescript
import { DATABASE_CONSTANTS, getMediumEnumValue } from '@podverse/helpers';
import { isValidHttpUrl } from '@podverse/helpers-validation';
```

`getMediumEnumValue` takes `string | null` and returns `MediumEnum`. An unknown medium becomes `MediumEnum.Podcast`. Keep that call. Do not return null for an unknown medium.

Input type, local to this file. Both `Phase6RemoteItem` and `PodcastPublisherClaim` are assignable to it. Do not use a type assertion at the call site. `medium` on a podroll or channel remote item is `Phase4Medium`, which is a string enum, so it assigns to `string`.

```typescript
type RemoteItemFieldSource = {
  feedGuid: string;
  feedUrl?: string | null;
  itemGuid?: string | null;
  title?: string | null;
  medium?: string | null;
};
```

Return the same object the three functions return today:

- `feed_guid`: `remote.feedGuid.slice(0, DATABASE_CONSTANTS.varchar_guid)`. `varchar_guid` is 36. Do not trim it and do not lowercase it. Publisher dedupe lowercases a copy later, in `publisherClaimIdentity`. The stored `feed_guid` keeps the feed's case. `channel.publisherClaims.test.ts` expects `ARTIST_GUID.toUpperCase()` to be stored as that uppercase value.
- `feed_url`: `(isValidHttpUrl(remote.feedUrl) && remote.feedUrl?.slice(0, DATABASE_CONSTANTS.varchar_url)) || null`. `isValidHttpUrl` returns `true | null` and only checks an `http://` or `https://` prefix. Use `varchar_url` (2083), which is the constant in the three functions today. `varchar_uri` is also 2083. Use `varchar_url` anyway, so a later change to one constant does not pick the other.
- `item_guid`: `remote.itemGuid?.slice(0, DATABASE_CONSTANTS.varchar_uri) ?? null`. `varchar_uri` is 2083. An empty item guid stays `''`, because `'' ?? null` is `''`.
- `title`: `remote.title?.slice(0, DATABASE_CONSTANTS.varchar_normal) ?? null`. `varchar_normal` is 255.
- `medium_id`: `remote.medium ? getMediumEnumValue(remote.medium) : null`. An empty string medium is missing, because `''` is falsy. Do not call `getMediumEnumValue` with it.

The helper does not check `feedGuid`. Callers keep that check.

## Call sites in channel.ts

`compatChannelPodrollRemoteItemDtos`: inside `if (ri.feedGuid)`, push `compatRemoteItemFieldDto(ri)` instead of the object literal. Entries without a truthy `feedGuid` stay omitted. Do not add a seen-set. Two podroll entries with the same `feedGuid` both stay, in feed order.

`compatChannelRemoteItemDtos`: the same replacement inside `if (ri.feedGuid)`. No dedupe.

`compatPublisherClaimDto`: when `!claim.feedGuid`, still return null. Otherwise return `compatRemoteItemFieldDto(claim)`. Leave `publisherClaims`, `publisherClaimIdentity`, and the seen-set in `compatChannelPublisherRemoteItemDtos` as they are. A later claim with the same lowercased feed guid and the same item guid is still dropped. A later claim with the same feed guid and a different item guid is still kept.

After the move, `getMediumEnumValue` is unused in `channel.ts`. Remove it from that import. Keep `isValidHttpUrl` and `DATABASE_CONSTANTS`. Other functions in the file still use them.

## Tests to write before changing the mappers

Write `channel.remoteItemField.test.ts` first, against the current functions. Then switch the three bodies. Import `compatChannelPodrollRemoteItemDtos` and `compatChannelRemoteItemDtos` from `./channel.js`. Use the `feed()` helper from `channel.publisherClaims.test.ts` (`title: 'Album'`, `explicit: false`, `link: 'https://example.com'`, `items: []`).

Podroll, on `compatChannelPodrollRemoteItemDtos`:

- One entry `{ feedGuid: 'a'.repeat(37), feedUrl: 'https://artist.example/feed', itemGuid: 'b'.repeat(2084), title: 'c'.repeat(256), medium: 'music' }` returns one dto: `feed_guid` `'a'.repeat(36)`, `feed_url` `https://artist.example/feed`, `item_guid` `'b'.repeat(2083)`, `title` `'c'.repeat(255)`, `medium_id` `MediumEnum.Music`.
- `{ feedGuid: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', feedUrl: 'not-a-url', title: 'Artist' }` returns `feed_url: null` and still returns the row.
- `{ feedGuid: '', title: 'Empty' }` is omitted.
- Two entries with the same `feedGuid` and titles `First` and `Second` both stay, in that order.
- `{ feedGuid: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', medium: 'nope' }` returns `medium_id: MediumEnum.Podcast`.

Channel remote items, on `compatChannelRemoteItemDtos`:

- Two entries with the same `feedGuid` both stay, in feed order. This fails if dedupe is moved into the helper.

Do not re-test publisher dedupe here. `channel.publisherClaims.test.ts` already does.

## Do not

- Do not edit `value.ts`.
- Do not lowercase `feed_guid` in the helper.
- Do not dedupe podroll or `podcastRemoteItems`.
- Do not drop the publisher seen-set.
- Do not change `compatChannelPublisherRemoteItemDtos` beyond `compatPublisherClaimDto` returning the helper result.
