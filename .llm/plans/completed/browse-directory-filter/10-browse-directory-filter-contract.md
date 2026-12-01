**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R3, R4, R5, R18, R22, R23, R26, R27, R28, R30

## Runs after

none

## Files

packages/helpers/src/lib/browseDirectoryFilter.ts
packages/helpers/src/lib/browseDirectoryFilter.test.ts
packages/helpers/src/index.ts
packages/helpers/package.json
packages/i18n-catalog/consumer/originals/en-US.json
packages/i18n-catalog/consumer/originals/es.json
packages/i18n-catalog/consumer/originals/fr.json
packages/i18n-catalog/consumer/originals/el-GR.json
packages/i18n-catalog/consumer/overrides/es.json
packages/i18n-catalog/consumer/overrides/fr.json
packages/i18n-catalog/consumer/overrides/el-GR.json

## Tests

packages/helpers/src/lib/browseDirectoryFilter.test.ts

No API integration test, Playwright spec, or Maestro flow. Website Browse and mobile Browse specs stay with areas E and F.

## Release scratchpad

none

## Issue

https://github.com/podverse/podverse/issues/474

## Model lock

R27 is this set's model lock. It is not a product change. Implementation of this plan stays on Cursor Grok 4.7 with Reasoning extra high. Fast stays off. Areas E and F stay on Cursor Grok 4.7 with Reasoning high. Do not switch this plan to another model.

## What this plan is

One shared contract for the Browse directory filter, used by website Browse and mobile Browse. It names, for every chip in `BROWSE_LIST_SCREEN_CHIPS`, the list-request parameter, the user-facing words, the single database column, and the text an engine document stores. It adds the catalog strings those words use.

Screens, API routes, ORM list SQL, workers, infra, and the engine client stay unchanged. Home, the Search page's own results, Add by RSS, and management-web stay unchanged.

## Where the facts came from

- `BROWSE_LIST_SCREEN_CHIPS` in `packages/helpers/src/lib/listScreenDefaults.ts` is podcasts, episodes, clips, artists, albums, tracks, livestreams, playlists, users, people. Categories is not in that list.
- Website Categories is `CategoriesChip` in `apps/web/src/components/Category/CategoriesChip.tsx`. `selected` is true when the category list is open or a category is chosen. Sort and the view gear already unmount while `isListOpen` is true (`MediaListTrailingChips`).
- Mobile `shouldShowBrowseCategoryChip` in `apps/mobile/src/screens/browse/browseTypes.ts` is true for podcasts, episodes, and clips. `isCategoryView` is the open category picker. The chip's `selected` is `isCategoryView || selectedCategory !== null`.
- Issue 474 says to hide the filter while the Categories list is open, and on mobile while the category picker is open.
- People already sends `q` from `PeopleBrowseClient` to `reqPersonList`. `PersonService.list` turns that into `personNameKey` and a bound `LIKE` on `person.name_key`.
- Browse list mediums already sent by the page loaders: podcasts `av` (`podcastsListSsr.ts`), episodes `av` (`episodesListSsr.ts`), clips `av` (`ClipsPageContext.tsx`), artists `publisher-music` (`ArtistsPageContext.tsx`), albums `music` (`AlbumsPageContext.tsx`), tracks `music` (`tracksListSsr.ts`), livestreams `all` (`LivestreamsPageContext.tsx`). Browse playlists force `type: 'public'` (`loadPlaylistsBrowseProps`). Browse users load global public profiles (`loadProfilesBrowseProps` / `AccountService.getManyPublic`).
- `channel.title`, `item.title`, `clip.title`, and `playlist.title` are the title columns. `live_item` has no title column. `account` has no name column; the public row shows `account_profile.display_name`. `getManyPublic` already requires that display name to be non-null.
- `account_credentials.username` is a login identifier. It is not the users-chip row.
- `PODCASTS_FILTER_QUERY_PARAM` (`filter`) in `apps/web/src/app/_media-lists/podcasts/podcastsFilter.ts` is the subscribed-list title filter. Browse directory lists do not send it.
- `reqPlaylistTagSearch` sends `q` to `GET /playlist/tag`. That is tag suggestion, a different route from the public playlist list.
- `feedDirectoryGlobalSearchMedium` gives Search Global to podcasts (`all`), artists (`music`), and albums (`music`). Every other browse chip returns null. Episodes have no Search Global.
- `DATABASE_CONSTANTS.varchar_normal` is 255. The subscribed podcasts filter caps a term at 200 (`PODCASTS_FILTER_MAX_LENGTH`).
- `filters.list.title_label` is `Filter by Title`. `subscriptions.filter.by_title` is `Filter by title`. Issue 474 and **ui-copy-casing** (placeholders that name the field, example `Search by Title...`) settle the Browse placeholder on title case.
- Mobile `ListFilterField` takes a `label` (accessible name) and a separate `placeholder`, and omits an eyebrow. Its clear control uses `misc.clear_filter`. Website subscribed podcasts use aria-label `subscriptions.filter.label` (`Filter`) and placeholder `subscriptions.filter.by_title`.

## Helper

Add `packages/helpers/src/lib/browseDirectoryFilter.ts`. Named exports only. Relative imports use `.js`. Type-only imports are a separate `import type` line. No `any`. No type assertions. No Node built-ins, so the mobile subpath stays safe. Do not import `@podverse/orm` or `@podverse/helpers-requests`.

Export from `packages/helpers/src/index.ts` on the line after `listScreenDefaults.js`:

```typescript
export * from './lib/browseDirectoryFilter.js';
```

Add a subpath in `packages/helpers/package.json` immediately after the `./listScreenDefaults` entry. Mobile imports this subpath. It must not import the package barrel.

```json
"./browseDirectoryFilter": {
  "types": "./dist/lib/browseDirectoryFilter.d.ts",
  "default": "./dist/lib/browseDirectoryFilter.js"
},
```

### Constants

```typescript
import { BROWSE_LIST_SCREEN_CHIPS } from './listScreenDefaults.js';
import type { BrowseListScreenChip } from './listScreenDefaults.js';

/** List-request parameter for every Browse chip. */
export const BROWSE_DIRECTORY_FILTER_QUERY_PARAM = 'q';

/**
 * Cap for one directory term. Matches the subscribed podcasts filter cap and stays under
 * varchar_normal (255).
 */
export const BROWSE_DIRECTORY_FILTER_MAX_LENGTH = 200;

/** Accessible name of the Browse field. */
export const BROWSE_DIRECTORY_FILTER_LABEL_KEY = 'features.browse.filter_label';

export const BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS = {
  title: 'features.browse.filter_by_title',
  name: 'features.browse.filter_by_name',
} as const;
```

`as const` on the placeholder map is a const assertion.

### Term

`browseDirectoryFilterTerm(raw: string): string | null`

- Trim. An empty result is `null` (the chip shows its current directory list).
- Otherwise return at most `BROWSE_DIRECTORY_FILTER_MAX_LENGTH` characters of that trimmed string.
- Do not run `personNameKey` here. Punctuation is a real title term for every chip except the people match, and people normalization stays in `PersonService.list`.

### Category list

```typescript
export function isBrowseDirectoryFilterVisible(input: {
  categoryListOpen: boolean;
  categoryChosen: boolean;
}): boolean
```

Return `input.categoryListOpen === false && input.categoryChosen === false`.

This is the only visibility function. Website Browse and mobile Browse copy this signature, including the parameter names `categoryListOpen` and `categoryChosen`. They do not declare a second function for the same job, and they do not pass the chip's `selected` flag in place of this call.

`categoryListOpen` is the open category list: website `isListOpen` (`category.isListOpen` on `MediaListTrailingChips`), mobile `isCategoryView`.

`categoryChosen` is true when the chosen category is a non-empty string. Website: `category.value !== null && category.value !== ''`, the same check as `hasCategory` in `CategoriesChip`. Mobile: `selectedCategory !== null && selectedCategory !== ''`. An empty string is not chosen. Podcasts, episodes, and clips are the chips that can pass `true` for either input. Other chips pass `false` for both.

The function does not read `q` and does not clear the term. Screens apply these rules. Later areas transcribe them and do not reopen them.

- Opening the list keeps the term. Category names are not filtered by that term. A category list request ignores `q`.
- Closing the list without a choice shows the field and keeps the term.
- Choosing a category clears the term. The field stays hidden.
- Clearing the category shows the field empty.
- Search Global hides with the field. Use this same function. `feedDirectoryGlobalSearchMedium` is unchanged, and the globe stays on the chips that helper already allows.
- This helper stores no category id. A directory list with a chosen category does not column-match a term.

### Chip contract

```typescript
export type BrowseDirectoryFilterField = 'title' | 'name';

export type BrowseDirectoryFilterMatch = 'case-insensitive-substring' | 'person-name-key';

export type BrowseDirectoryFilterColumn =
  | 'channel.title'
  | 'item.title'
  | 'clip.title'
  | 'playlist.title'
  | 'account_profile.display_name'
  | 'person.name_key'
  | 'person.display_name';

/** Medium value the browse loader already sends. `null` when this chip's list has no single medium to add. */
export type BrowseDirectoryFilterListMedium = 'av' | 'music' | 'publisher-music' | 'all' | null;

export type BrowseDirectoryFilterContract = {
  chip: BrowseListScreenChip;
  queryParam: typeof BROWSE_DIRECTORY_FILTER_QUERY_PARAM;
  field: BrowseDirectoryFilterField;
  placeholderKey: (typeof BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS)[keyof typeof BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS];
  /**
   * The one column the no-engine list compares. Area D adds that comparison to the list that
   * already runs for the chip. It does not add a second column.
   */
  column: BrowseDirectoryFilterColumn;
  /** Column copied into the engine document for this chip. */
  documentTextColumn: BrowseDirectoryFilterColumn;
  match: BrowseDirectoryFilterMatch;
  listMedium: BrowseDirectoryFilterListMedium;
};
```

`BROWSE_DIRECTORY_FILTER_BY_CHIP` is a `Record<BrowseListScreenChip, BrowseDirectoryFilterContract>` so a new browse chip fails the build until it has a row. `browseDirectoryFilterForChip(chip)` returns that row.

| Chip | Field | Placeholder key | No-engine column | Document text | Match | listMedium |
| --- | --- | --- | --- | --- | --- | --- |
| podcasts | title | filter_by_title | channel.title | channel.title | case-insensitive-substring | av |
| episodes | title | filter_by_title | item.title | item.title | case-insensitive-substring | av |
| clips | title | filter_by_title | clip.title | clip.title | case-insensitive-substring | av |
| artists | name | filter_by_name | channel.title | channel.title | case-insensitive-substring | publisher-music |
| albums | title | filter_by_title | channel.title | channel.title | case-insensitive-substring | music |
| tracks | title | filter_by_title | item.title | item.title | case-insensitive-substring | music |
| livestreams | title | filter_by_title | item.title | item.title | case-insensitive-substring | all |
| playlists | title | filter_by_title | playlist.title | playlist.title | case-insensitive-substring | null |
| users | name | filter_by_name | account_profile.display_name | account_profile.display_name | case-insensitive-substring | null |
| people | name | filter_by_name | person.name_key | person.display_name | person-name-key | null |

`listMedium` is the medium the directory list already uses. Area D keeps it. This plan does not widen albums or tracks from `music` to MusicL, and it does not narrow livestreams away from `all`.

Playlists `listMedium` is `null` because Browse playlists already send their own medium (`all` / `av` / `music`) and an optional tag. Add `q` beside those. The rows are the public directory list (`type: 'public'`). Tag suggestion stays `GET /playlist/tag`. Do not send the directory term to that route.

Users `listMedium` is `null`. The field is `name` and the placeholder is `features.browse.filter_by_name` (Filter by Name), the same placeholder as people and artists. The column and the engine document text stay `account_profile.display_name`. The match stays `case-insensitive-substring`. Do not add a `display-name` field. Do not add `features.browse.filter_by_display_name` to the en-US, es, fr, or el-GR originals, and do not add an empty override slot for that key. The rows are the global public profile list. `getManyPublic` already drops a null display name. The filter does not add those profiles back, and it does not match the UI word Anonymous. Do not match `account_credentials.username`, email, or bio.

People `listMedium` is `null`. The no-engine path stays `PersonService.list`: `personNameKey` on the trimmed term, then a bound `LIKE` on `person.name_key`. A term that `personNameKey` turns into null returns no rows, which is the list that ships today. The engine document stores `person.display_name`, the name the row shows. Do not switch the no-engine path to `display_name`.

Artists say Name. The stored column is still `channel.title`. Do not match `channel_about.author`.

Clips match `clip.title` only. Livestreams match `item.title` because `live_item` has no title column. The livestream row set stays the livestream list's row set.

### Comparison the later areas follow

`case-insensitive-substring` is one case-insensitive substring of the trimmed term against that one column. Escape `%`, `_`, and `\` in the term the way `escapeLike` in `packages/orm/src/services/person/person.ts` does, and bind the pattern. Do not concatenate the term into SQL or into an engine filter expression. Do not use `matchesTitleFilter`. That helper also strips a leading The / A / An and is the subscribed-list filter, a different control.

`person-name-key` is the existing person list, described above.

No new index on title or name columns. Ranking, typo tolerance, and popularity stay with area D. Privacy removal stays with area C. This helper stores neither.

### Directory only

The term queries Podverse directory rows for that chip. It does not query Podcast Index, Add by RSS, Home, or Subscribed. Search Global stays a separate control: `feedDirectoryGlobalSearchMedium` is unchanged, and pressing it still opens Search with the typed text and that chip's medium. The directory request is not that Search request.

The subscribed podcasts parameter name `filter` stays on that subscribed list. Every Browse chip uses `q`.

### Field chrome the later areas transcribe

Do not edit the screens in this plan. Areas E and F read this section and do not reopen it.

- No visible eyebrow. Mobile list filters omit one. The website Browse field has none.
- Accessible name: `features.browse.filter_label` (`Filter`). Placeholder: the chip's `placeholderKey`. Those two strings differ.
- Clear control: existing `misc.clear_filter` (`Clear Filter`). The Browse field stops using `misc.clear_search`.
- Website input `type` is `text`.
- Mobile leading icon is the filter funnel `ListFilterField` uses. The search glass comes off this field. The website field gains no leading icon.
- Search Global's label stays `features.browse.search_global`. The globe stays on the chips `feedDirectoryGlobalSearchMedium` already allows, and it hides together with the field. Both use `isBrowseDirectoryFilterVisible`.
- `features.browse.search_placeholder` and `info.people.search_placeholder` stay in the catalog. Screens still read them until areas E and F switch to the keys above.
- The term is not a remembered preference. This plan adds no cookie, AsyncStorage key, or page-URL requirement. Area E follows **filter-sort-persistence**: free text clears on reload.

## Catalog strings

Insert the keys inside `features.browse`, immediately after that object's `search_placeholder` line (the one directly above `"recommendations"`). Leave `info.people.search_placeholder` alone. Do not reorder other keys. Do not edit `packages/i18n-catalog/shared/` or `mobile/` or `management/`.

English, title case. `by` stays lowercase.

| Key | en-US |
| --- | --- |
| features.browse.filter_label | Filter |
| features.browse.filter_by_title | Filter by Title |
| features.browse.filter_by_name | Filter by Name |

Other locales use their own capitalization. First word capitalized. Do not copy English title case onto the field word.

| Key | es | fr | el-GR |
| --- | --- | --- | --- |
| filter_label | Filtrar | Filtrer | Φίλτρο |
| filter_by_title | Filtrar por título | Filtrer par titre | Φίλτρο κατά τίτλο |
| filter_by_name | Filtrar por nombre | Filtrer par nom | Φίλτρο κατά όνομα |

`i18n:validate` requires the same leaf keys in `consumer/overrides/{es,fr,el-GR}.json`. In each of those three files, inside `features.browse`, after `search_placeholder`, add these three keys with value `""`: `filter_label`, `filter_by_title`, `filter_by_name`. Do not add `filter_by_display_name`. Do not put a translation in an override. Do not reorder existing override keys. Do not run `npm run i18n:compile` to refresh overrides: that script rewrites override key order to follow originals and would touch the whole file. Compiled catalogs are gitignored. Do not hand-edit them.

## Unit test

`packages/helpers/src/lib/browseDirectoryFilter.test.ts`, Vitest, same style as `listScreenDefaults.test.ts`. Import from `./browseDirectoryFilter.js`.

- `Object.keys(BROWSE_DIRECTORY_FILTER_BY_CHIP)` has the same members as `BROWSE_LIST_SCREEN_CHIPS`, and no `categories` key.
- Every row's `queryParam` is `q`, `chip` matches its key, and `placeholderKey` matches `field` (`title` → filter_by_title, `name` → filter_by_name).
- `BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS` has `title` and `name` only. No row's `field` is `display-name`. No placeholder key is `features.browse.filter_by_display_name`.
- Artists: field `name`, column and document text `channel.title`, listMedium `publisher-music`.
- Podcasts, episodes, albums, tracks, clips, livestreams, playlists: field `title`.
- Podcasts and episodes: listMedium `av`. Albums and tracks: `music`. Clips: `av`. Livestreams: `all` and column `item.title`. Playlists: column `playlist.title` and listMedium `null`.
- Users: field `name`, placeholder `features.browse.filter_by_name`, column and document text `account_profile.display_name`, match `case-insensitive-substring`. That placeholder key is the same value as artists and people.
- People: field `name`, column `person.name_key`, document text `person.display_name`, match `person-name-key`.
- `isBrowseDirectoryFilterVisible({ categoryListOpen: false, categoryChosen: false })` is true. It is false for list open, for category chosen, and for both.
- `browseDirectoryFilterTerm('  ')` is null. `browseDirectoryFilterTerm('  Daily  ')` is `Daily`. A 201-character trimmed term returns 200 characters.
- `BROWSE_DIRECTORY_FILTER_LABEL_KEY` is `features.browse.filter_label`.

## Leave unchanged

`packages/helpers/src/lib/feedDirectorySearch.ts`, `packages/helpers/src/lib/titleFilter.ts`, `packages/helpers/src/lib/listScreenDefaults.ts`, screens, API, ORM, workers, infra, engine client, `overrides` values other than the three empty strings, and `info.people.search_placeholder`.
