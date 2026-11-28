**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the channel and item tag mappers that are the same contract

Channel and item mapping each contain a private copy of the license, location, podcast-person, txt, and `podcast:images` width mapping. The copies read the same fields and return the same objects. One helper per tag means a slice limit or a null rule is fixed once. The public function names stay, because parser, web, and mobile already import them.

## Rows

R22, R23, R24

## Runs after

none

## Files

- `packages/parser-mapping/src/compat/partytime/sharedTagMappers.ts` (new)
- `packages/parser-mapping/src/compat/partytime/sharedTagMappers.test.ts` (new)
- `packages/parser-mapping/src/compat/partytime/channel.ts` (`compatChannelLicenseDto`, `compatChannelLocationDto`, `compatChannelPersonDtos`, `compatChannelTxtDtos`, `compatChannelImageDtos`)
- `packages/parser-mapping/src/compat/partytime/item.ts` (`compatItemLicenseDto`, `compatItemLocationDto`, `compatItemPersonDtos`, `compatItemTxtDtos`, `compatItemImageDtos`)

## Tests

Add `packages/parser-mapping/src/compat/partytime/sharedTagMappers.test.ts`. It calls the existing public functions on `channel.ts` and `item.ts`. No API integration, Playwright spec, or Maestro flow. `item.images.test.ts` stays as it is.

## Release scratchpad

none

## Issue

none

## Leave these call sites alone

Do not edit `packages/parser-mapping/src/index.ts`. It already re-exports `channel.ts` and `item.ts`. Do not export the new helpers from that barrel.

Do not edit `packages/parser`, `apps/web`, or `apps/mobile`. They import the public names below. Those names and their parameter types stay.

Keep these signatures:

- `compatChannelLicenseDto(parsedFeed: FeedObject)`
- `compatItemLicenseDto(parsedItem: Episode)`
- `compatChannelLocationDto(parsedFeed: FeedObject)`
- `compatItemLocationDto(parsedItem: Episode)`
- `compatChannelPersonDtos(parsedFeed: FeedObject)`
- `compatItemPersonDtos(parsedItem: { podcastPeople?: Episode['podcastPeople'] })` — `packages/parser-mapping/src/addByRSS/people.ts` passes a live item here. Do not narrow this parameter to `Episode`.
- `compatChannelTxtDtos(parsedFeed: FeedObject)`
- `compatItemTxtDtos(parsedItem: Episode)`
- `compatChannelImageDtos(parsedFeed: FeedObject)`
- `compatItemImageDtos(parsedItem: Episode)`

## Do not merge these

These look similar and are not the same contract. Do not edit them in this plan.

- Chat. The item mapper returns null when `chat.phase === '4'`. The channel mapper does not. Account id and space use `|| null` on the item and `?? null` on the channel.
- Social interact. The channel mapper also reads `podcastSocial`, and it keeps priority `0` (`??`). The item mapper uses `priority || null`, so `0` becomes null.
- Value blocks. Item method is sliced again in `compatItemValueDtos`. Item blocks include time splits. Channel blocks do not.
- Description, about, enclosure, funding, trailer, season, soundbite, transcript, and content link. Each exists on one side only, or the source fields differ.
- The primary image branch. Channel reads `image?.url`. Item reads `image` as a string. That branch stays in each image function.

## Shared helpers

New file `sharedTagMappers.ts`. Named exports. `.js` import specifiers. Type-only imports on their own line. The helpers are imported by `channel.ts` and `item.ts` only.

Use `DATABASE_CONSTANTS` from `@podverse/helpers` and `isValidHttpUrl` from `@podverse/helpers-validation`. `isValidHttpUrl` returns `true | null`. Keep it in the same `&&` expression the current code uses. Do not rewrite it as a boolean.

Limits, from `packages/helpers/src/lib/constants/databaseConstants.ts`:

- `varchar_normal` is 255
- `varchar_long` is 2500
- `varchar_url` is 2083

Define the nested input types in this file. Do not edit `types/partytime.ts`. The license, location, person, and txt shapes are inline on both `FeedObject` and `Episode` and match.

`compatLicenseDto(license)`:

- Missing license, or missing or empty `identifier`, returns null. The current check is `!license?.identifier`.
- `identifier` is sliced to `varchar_normal`.
- `url` is `(isValidHttpUrl(license.url) && license.url?.slice(0, DATABASE_CONSTANTS.varchar_url)) || null`.

`compatLocationDto(location)`:

- Returns null when `!location?.geo && !location?.osm`. A location that has only `name` returns null. An empty string geo or osm is treated as missing, because the current check is truthiness.
- Otherwise `geo`, `osm`, and `name` are each `value?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null`.

`compatPersonDtos(people)`:

- When `people` is not an array, return `[]`.
- Skip an entry when `!p.name`. An empty name is skipped.
- Keep an entry as `{ name, role, person_group, img, href }`.
- `name` is sliced to `varchar_normal`.
- `role` is `p.role?.toLowerCase()?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null`.
- `person_group` is `p.group?.toLowerCase()?.slice(0, DATABASE_CONSTANTS.varchar_normal) || 'cast'`. The default literal is `cast`. An empty group becomes `cast`. A non-empty group is lowercased, not replaced.
- `img` is `(isValidHttpUrl(p.img) && p.img?.slice(0, DATABASE_CONSTANTS.varchar_url)) || null`.
- `href` uses that same expression with `p.href`.

`compatTxtDtos(txts)`:

- When `!txts?.length`, return `[]`.
- Do not skip an empty `value`. Map every entry.
- `purpose` is `txt.purpose?.slice(0, DATABASE_CONSTANTS.varchar_normal) || null`.
- `value` is `txt.value.slice(0, DATABASE_CONSTANTS.varchar_long)`. Do not add a guard around `value`. A missing `value` throws today.

`compatPodcastImageWidthDtos(images)` returns `{ url: string; image_width_size: number | null }[]`:

- When `images` is not an array, return `[]`.
- Copy the current guard. Do not replace it:

```typescript
function hasWidth(image: Phase4PodcastImage['parsed']): image is { url: string; width: number } {
  return (image as { width: number }).width !== undefined;
}
```

- Push a row only when `image.parsed.url && hasWidth(image.parsed)`.
- `url` is `image.parsed.url.slice(0, DATABASE_CONSTANTS.varchar_url)`. This loop does not call `isValidHttpUrl`. A non-http url that is non-empty is kept.
- `image_width_size` is `image.parsed.width`. Width `0` is kept, because `0 !== undefined`. Do not filter it.

Import `Phase4PodcastImage` as a type from `../../types/partytime.js`.

## Wrappers

Each public function becomes a call, and nothing else, except the image functions, which keep their primary-image branch.

- `compatChannelLicenseDto` calls `compatLicenseDto(parsedFeed?.license)`.
- `compatItemLicenseDto` calls `compatLicenseDto(parsedItem?.license)`.
- `compatChannelLocationDto` calls `compatLocationDto(parsedFeed?.podcastLocation)`.
- `compatItemLocationDto` calls `compatLocationDto(parsedItem?.podcastLocation)`.
- `compatChannelPersonDtos` calls `compatPersonDtos(parsedFeed.podcastPeople)`.
- `compatItemPersonDtos` calls `compatPersonDtos(parsedItem.podcastPeople)`.
- `compatChannelTxtDtos` calls `compatTxtDtos(parsedFeed?.podcastTxt)`.
- `compatItemTxtDtos` calls `compatTxtDtos(parsedItem?.podcastTxt)`.

Image functions keep the array they build today and append the helper at the end, so primary rows stay first:

```typescript
dtos.push(...compatPodcastImageWidthDtos(parsedFeed.podcastImages));
```

Item uses `parsedItem.podcastImages`. Do not reorder rows.

Channel primary branch, unchanged:

- If `isValidHttpUrl(parsedFeed.itunesImage) && parsedFeed.itunesImage`, push that url with `image_width_size: null`.
- Else if `isValidHttpUrl(parsedFeed.image?.url) && parsedFeed.image?.url`, push `parsedFeed.image.url` sliced to `varchar_url`, with `image_width_size: null`.

Item primary branch, unchanged:

- If `isValidHttpUrl(parsedItem.itunesImage) && parsedItem.itunesImage`, push that url with `image_width_size: null`.
- Else if `isValidHttpUrl(parsedItem.image) && parsedItem.image`, push `parsedItem.image` sliced to `varchar_url`, with `image_width_size: null`.

After the move, drop an import that channel.ts or item.ts no longer uses. `Phase4PodcastImage` is the likely one. Keep `DATABASE_CONSTANTS` and `isValidHttpUrl`. Both files still use them in other functions.

## Tests to write before changing the mappers

Write `sharedTagMappers.test.ts` first, against the functions as they are now. Then switch the bodies. The tests import the public functions from `./channel.js` and `./item.js`, not the helpers.

Use the same minimal fixtures as `channel.publisherClaims.test.ts` and `item.images.test.ts`: a feed with `title`, `explicit: false`, `link: 'https://example.com'`, and `items: []`; an episode with `guid`, an enclosure `{ url: 'https://cdn.example.com/ep.mp3', type: 'audio/mpeg', length: 1 }`, `duration: 1`, and `explicit: false`.

For each tag below, assert the channel function and the item function. Same input on both, same output. That is the contract.

License:

- No license returns null.
- `{ identifier: 'CC' }` returns `{ identifier: 'CC', url: null }`.
- `{ identifier: 'CC', url: 'not-a-url' }` returns url null.
- `{ identifier: 'CC', url: 'https://example.com/license' }` keeps that url.
- `identifier: ''` returns null.
- `identifier: 'a'.repeat(256)` returns identifier `'a'.repeat(255)`.

Location:

- No location returns null.
- `{ name: 'Studio' }` returns null.
- `{ geo: '1,2' }` returns `{ geo: '1,2', osm: null, name: null }`.
- `{ geo: '1,2', osm: 'way/1', name: 'Studio' }` returns those three strings.
- `geo: 'a'.repeat(256)` returns geo `'a'.repeat(255)`.

Podcast person credits:

- No `podcastPeople` returns `[]`.
- `[{ role: 'Host' }]` returns `[]`.
- One entry `{ name: 'Ada', role: 'Host', group: 'Crew', img: 'https://example.com/a.jpg', href: 'not-a-url' }` returns name `Ada`, role `host`, `person_group` `crew`, that img url, and href null.
- One entry `{ name: 'Bea' }` returns `person_group` `cast`, role null, img null, href null.
- `name: 'a'.repeat(256)` returns name `'a'.repeat(255)`.

Txt:

- No `podcastTxt` returns `[]`.
- `[{ value: 'hello' }]` returns `[{ purpose: null, value: 'hello' }]`.
- `value: 'a'.repeat(2501)` returns value `'a'.repeat(2500)`.
- `purpose: 'a'.repeat(256)` returns purpose `'a'.repeat(255)`.

Images, channel and item:

- `itunesImage: 'https://cdn.example.com/show.jpg'` plus one `podcastImages` entry `{ parsed: { url: 'https://cdn.example.com/wide.jpg', width: 1400 } }` returns the itunes url first with `image_width_size: null`, then the wide url with `1400`.
- A `podcastImages` entry with a url and no `width` is omitted.
- A `podcastImages` entry `{ parsed: { url: 'not-a-url', width: 0 } }` is kept, with that url and `image_width_size: 0`.
- A `podcastImages` entry whose url is `'a'.repeat(2084)` and whose width is `10` returns url `'a'.repeat(2083)`.

Primary branch, one side each, so that branch is not dropped:

- Channel with no `itunesImage` and `image: { url: 'https://cdn.example.com/show.jpg' }` returns that url and `image_width_size: null`.
- Item with no `itunesImage` and `image: 'https://cdn.example.com/ep.jpg'` returns that url and `image_width_size: null`.
- Item with `itunesImage: 'not-a-url'` and no other image returns `[]`.

Stop there. Do not add a case per slice constant beyond the ones above.
