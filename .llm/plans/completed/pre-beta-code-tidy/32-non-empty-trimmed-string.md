**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9

## Runs after

30

## Files

- packages/helpers/src/lib/primitives.ts
- packages/helpers/src/lib/guards.test.ts
- packages/helpers/src/lib/notificationDestination.ts
- packages/helpers/src/lib/accountNotificationLine.ts
- packages/helpers/src/lib/podcastIndexFeedReference.ts
- packages/helpers/src/lib/person/localCredits.ts
- packages/helpers/src/lib/item/itemEnclosure.ts
- packages/helpers/src/lib/image-candidates/chapterArtwork.ts

## Tests

Add the characterization in `guards.test.ts` in this same change, then switch the copies. Do not change assertions in the other test files. Those tests already cover the call sites:

- `packages/helpers/src/lib/guards.test.ts` already expects `toNonEmptyTrimmedString(' value ')` to be `'value'` and `toNonEmptyTrimmedString('   ')` to be null.
- `packages/helpers/src/lib/image-candidates/chapterArtwork.test.ts` expects `resolveChapterImageUrl` to trim, and to return null for blank, null, and undefined.
- `packages/helpers/src/lib/podcastIndexFeedReference.test.ts` expects a whitespace `image` to fall through to `artwork`, and blank image plus artwork to return null.
- `packages/helpers/src/lib/person/localCredits.test.ts` — `drops an empty name` passes `'   '` and `''`.
- `packages/helpers/src/lib/item/itemEnclosure.test.ts` — `drops a document and a non-http URI, and keeps a missing MIME type` passes `type: ''` and still keeps that http(s) enclosure.
- `packages/helpers/src/lib/notificationDestination.test.ts` and `packages/helpers/src/lib/accountNotificationLine.test.ts` cover the callers of `asNonEmptyString`, `readString`, and `nonEmpty`.

No API integration, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

## Change

`toNonEmptyTrimmedString` in `packages/helpers/src/lib/guards.ts` is the one implementation of "trim a string, empty becomes null, anything that is not a string becomes null". These copies match it. Point them at it. Do not edit the body of `toNonEmptyTrimmedString`.

`guards.ts` today:

```typescript
export const toNullableTrimmedString = (value: unknown): string | null => {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === 'string' ? value.trim() : null;
};

export const toNonEmptyTrimmedString = (value: unknown): string | null => {
  const trimmed = toNullableTrimmedString(value);
  return trimmed !== null && trimmed.length > 0 ? trimmed : null;
};
```

`parseNonEmptyString` in `primitives.ts` returns null for a non-string, then trims, then returns null for `''`. For null, undefined, `''`, `'   '`, `' value '`, numbers, and objects, that is the same result as `toNonEmptyTrimmedString`.

### Characterization, then the delegate

In `guards.test.ts`, import `parseNonEmptyString` from `./primitives.js` on its own value-import line. Add expects, in the existing `normalizes non-empty strings` test or in a new `it` in the same `describe`:

- `parseNonEmptyString(' value ')` is `'value'`
- `parseNonEmptyString('   ')` is null
- `parseNonEmptyString('')` is null
- `parseNonEmptyString(null)` is null
- `parseNonEmptyString(undefined)` is null
- `parseNonEmptyString(1)` is null

Then change `parseNonEmptyString` so its body is `return toNonEmptyTrimmedString(value)`. Import `toNonEmptyTrimmedString` from `./guards.js`. Keep the export name and the signature `(value: unknown): string | null`. Leave `parseFiniteNumber` and `normalizeUpperCaseToken` as they are.

`guards.ts` must not import `primitives.ts`. It does not today. Do not add that import.

### Local copies to replace

Use a value import of `toNonEmptyTrimmedString` from the relative `guards.js` path (`./guards.js` from `lib/`, `../guards.js` from `person/`, `item/`, and `image-candidates/`). Keep existing type imports on their own lines. Plan 30 has already edited the import blocks of `notificationDestination.ts` and `accountNotificationLine.ts`. Add the guards import beside those imports. Do not undo the `NOTIFICATION_LINK_MESSAGE_TYPES` import.

**notificationDestination.ts.** Delete `asNonEmptyString`. Replace every call with `toNonEmptyTrimmedString`. The calls pass `unknown` (message type, id texts, link path, podcast index id, and the `data.*` fields in the later parser). Do not change `asMediumId`. That function also accepts a numeric string, which `toNonEmptyTrimmedString` does not.

**podcastIndexFeedReference.ts.** Delete `nonEmptyTrimmed`. Replace its calls with `toNonEmptyTrimmedString`. Inputs are `string | null | undefined`. Null and undefined already become null. A whitespace `image` must still fall through to `artwork`.

**person/localCredits.ts.** Delete `textOrNull`. Replace its calls with `toNonEmptyTrimmedString`. Inputs are `string | null | undefined` on `name`, `href`, `img`, and `role`. A whitespace name must still be dropped.

**item/itemEnclosure.ts.** This file chooses downloadable enclosures. Only the MIME string normalization moves. Keep `enclosureMime` and its call sites. Replace its body with `return toNonEmptyTrimmedString(type)`. For `string | null | undefined`, both the current body and `toNonEmptyTrimmedString` return null for a non-string, null, undefined, and a blank trim, and return the trimmed string otherwise. An empty `type` must still count as a missing MIME type: the test that keeps `https://x/ep.mp3` with `type: ''` must stay green. Do not change HLS checks, URI filters, or `mediaSourceClassification.ts`.

**accountNotificationLine.ts.**

`readString` keeps the null-record check, then:

```typescript
function readString(record: Record<string, unknown> | null, key: string): string | null {
  if (record === null) {
    return null;
  }
  return toNonEmptyTrimmedString(record[key]);
}
```

`record[key]` stays bracket access. Do not switch it to `getNonEmptyTrimmedStringProperty`. That helper reads own properties through `getOwnPropertyValue`, which is a different lookup.

Delete `nonEmpty`. Replace `nonEmpty(x)` with `toNonEmptyTrimmedString(x)` at:

- `systemDetail` (`nonEmpty(body)`)
- `formatAccountNotificationLine` (`nonEmpty(notification.body)`, `nonEmpty(notification.title)`, and `nonEmpty(stripLegacyLivestreamPrefix(storedItem))`)

Those arguments are `string | null`. Null, `''`, whitespace, and a non-empty string stay the same results. Leave `systemDetail`'s `title.trim()` and `stripLegacyLivestreamPrefix` as they are. Those return a string, including `''`, and do not use the null-on-empty contract.

**image-candidates/chapterArtwork.ts.** Keep the export `resolveChapterImageUrl`. Replace its body with `return toNonEmptyTrimmedString(img)`. The signature stays `(img: string | null | undefined): string | null`. `chapterSectionHasImages`, `resolveChapterRowArtwork`, and `resolveActiveChapterImageUrl` stay, still calling `resolveChapterImageUrl`.

## Do not

- Do not delete `parseNonEmptyString` or `resolveChapterImageUrl`. Both are public.
- Do not edit callers outside `packages/helpers`.
- Do not fold in trims that also lowercase, dedupe, parse a number, or keep an empty string. That includes `dedupedTrimmedUrlCandidates`, `getSafeLinkHref`, `personCreditHttpUrl`, `normalizeUpperCaseToken`, playlist tag folding, and `asMediumId`.
- Do not edit `guards.ts` except if a format-only import is required. The implementation of `toNonEmptyTrimmedString` stays.
