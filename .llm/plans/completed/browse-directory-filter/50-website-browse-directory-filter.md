**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R2, R3, R4, R18, R22, R23, R26, R28, R30

## Runs after

10, 40, 41, 42, 43, 44, 45

## Files

apps/web/src/components/Browse/browseDirectoryListQuery.ts
apps/web/src/components/Browse/browseDirectoryListQuery.test.ts
apps/web/src/components/Browse/BrowseDirectorySearch.tsx
apps/web/src/hooks/usePageStateCache.ts
apps/web/src/hooks/useListPageCache.ts
apps/web/src/app/_media-lists/podcasts/PodcastsPageContext.tsx
apps/web/src/app/_media-lists/podcasts/PodcastsPageClient.tsx
apps/web/src/app/_media-lists/episodes/EpisodesPageContext.tsx
apps/web/src/app/_media-lists/episodes/EpisodesPageClient.tsx
apps/web/src/app/_media-lists/clips/ClipsPageContext.tsx
apps/web/src/app/_media-lists/clips/ClipsPageClient.tsx
apps/web/src/app/_media-lists/artists/ArtistsPageContext.tsx
apps/web/src/app/_media-lists/artists/ArtistsPageClient.tsx
apps/web/src/app/_media-lists/albums/AlbumsPageContext.tsx
apps/web/src/app/_media-lists/albums/AlbumsPageClient.tsx
apps/web/src/app/_media-lists/tracks/TracksPageContext.tsx
apps/web/src/app/_media-lists/tracks/TracksPageClient.tsx
apps/web/src/app/_media-lists/livestreams/LivestreamsPageContext.tsx
apps/web/src/app/_media-lists/livestreams/LivestreamsPageClient.tsx
apps/web/src/app/playlists/PlaylistsPageContext.tsx
apps/web/src/app/playlists/PlaylistsPageClient.tsx
apps/web/src/app/profiles/ProfilesPageContext.tsx
apps/web/src/app/profiles/ProfilesPageClient.tsx
apps/web/src/app/browse/PeopleBrowseClient.tsx
apps/web/e2e/browse-directory-search.spec.ts

## Tests

- `apps/web/src/components/Browse/browseDirectoryListQuery.test.ts` — the cases under Helper tests. Vitest, same style as other `apps/web` `*.test.ts` files. Import the helper with an extensionless relative path.
- `apps/web/e2e/browse-directory-search.spec.ts` — rewrite the suite as specified under E2E. Keep this filename.

No API integration test. No Maestro flow. No unit test of the page contexts. The engine stays off in E2E; do not start Meilisearch.

## Release scratchpad

## Browse directory filter on the website

- Surfaces: web
- Change: The Browse field says Filter. The placeholder names the field for the selected chip (Filter by Title or Filter by Name). Users, people, and artists say Filter by Name. A term filters that chip's directory list. The field hides while the Categories list is open and while a category is chosen. Choosing a category clears the term. Closing the list without a choice keeps the term. Search Global stays a separate control and hides with the field. The term is not kept in the page URL or the preference cookie, and a reload shows the unfiltered list.
- Who notices: people using website Browse
- Operator steps: none. Leave the directory filter engine unset to keep the one-column match.

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Website Browse sends the directory term as `q` and shows the filter chrome from plan 10. A non-empty term filters the list on screen. It no longer replaces that list with Coming Soon. An empty term shows the unfiltered directory list.

This is the website half of R26, R28, and R30. Mobile is area F. Do not edit mobile, catalogs, `packages/helpers`, `packages/helpers-requests`, API, ORM, workers, or the engine client. Import the symbols plan 10 adds from `@podverse/helpers`. The request helpers already accept `q` on the directory calls plans 41–45 thread. Do not send `q` on a subscribed list, on `GET /channel/search/title`, on `GET /playlist/tag`, or on a category directory request.

Home is out of this set. These page clients are mounted for Browse and for Subscribed (and the playlists and profiles pages). The field stays `active` only for Browse, which is the check that already exists.

## Locked behavior

Transcribe plan 10 and plan 40. Do not reopen them.

- Query parameter is `q`. Omit it when there is no term. Do not send an empty string.
- The term is `browseDirectoryFilterTerm` from `@podverse/helpers`. The field does not run `personNameKey`.
- Placeholder comes from `browseDirectoryFilterForChip(chip).field`: `title` → `features.browse.filter_by_title`, `name` → `features.browse.filter_by_name`. There is no `display-name` branch and no `features.browse.filter_by_display_name`. Accessible name is `features.browse.filter_label`. Those two strings differ. No eyebrow. Website input `type` is `text`. No leading icon. `maxLength` is `BROWSE_DIRECTORY_FILTER_MAX_LENGTH`.
- Users use field `name` and `features.browse.filter_by_name` (Filter by Name), the same placeholder as people and artists. The users column and the engine document text stay `account_profile.display_name`. The website still sends `q` on the public profile list. It does not send another parameter for that column.
- Clear control is `misc.clear_filter`. Stop using `misc.clear_search` on this field.
- Import this function from `@podverse/helpers`. This is the only visibility function. Do not declare a second one, and do not pass the Categories chip `selected` flag in its place.

```typescript
export function isBrowseDirectoryFilterVisible(input: {
  categoryListOpen: boolean;
  categoryChosen: boolean;
}): boolean
```

Return `input.categoryListOpen === false && input.categoryChosen === false`. The website call uses those parameter names: `categoryListOpen` is `isCategoryListOpen`, and `categoryChosen` is `filterParams.category !== null && filterParams.category !== ''`. An empty string is not chosen. Podcasts, episodes, and clips are the chips that can pass `true`. Every other chip passes `false` for both. The field hides while the category list is open and stays hidden while a category is chosen.
- Opening the list keeps the term. Do not clear it for that open. Category names are not filtered by that term. Closing the list without a choice shows the field and keeps the term. Choosing a category clears the term, and the field stays hidden. Clearing the category shows an empty field. A category request does not send `q`. A non-empty playlist tag still sends `q`.
- Search Global stays `feedDirectoryGlobalSearchMedium` and `browseGlobalSearchPath`. Its label stays `features.browse.search_global`. It hides with the field, using the same `isBrowseDirectoryFilterVisible` call. The link uses the text currently in the input, trimmed, and does not wait for the directory debounce.
- Do not write the term into the page URL, `filterTerm` (that is the subscribed podcasts `filter` param), `filterParams`, or the `local-settings` cookie. `useFilterDefaults` copies `filterParams`. Keeping the term out of that object is what stops the cookie write. SSR loaders stay unfiltered. A reload shows the directory and an empty field.
- First paint is the SSR list. The directory request runs after the debounce, from the client.
- Reset `page` to 1 when the debounced term changes and the current page is not 1. Keep every other field on `filterParams` (sort, range, category, medium, tag, type).
- A category directory request does not send `q`, including when a term is still in state for that render. A non-empty playlist tag still sends `q` beside that tag. The API decides the column match for the tag. Do not drop `q` for a non-empty playlist tag.
- Subscribed lists do not send `q`. The subscribed podcasts title box (`PodcastsFilterInput`, `filterTerm`, `matchesTitleFilter`) stays as it is.
- Mediums stay the ones the loaders already send: podcasts and episodes and clips `av`, artists `publisher-music`, albums and tracks `music`, livestreams `all`. Playlists and users and people add no medium.

## Debounce

`BROWSE_DIRECTORY_FILTER_DEBOUNCE_MS` is 450, a local constant in `BrowseDirectorySearch.tsx`. Do not import the autocomplete or table constants.

The input updates on each change. The directory callback waits until typing stops. Clearing the field, or a trim that is empty, calls `onDirectoryTerm(null)` immediately and cancels a pending wait. A non-empty value calls `onDirectoryTerm(browseDirectoryFilterTerm(value))` after 450ms. `browseDirectoryFilterTerm` returns null for a blank trim; treat that the same as clear.

Opening the category list does not call `onDirectoryTerm(null)` and does not clear the input. A wait that is already running may still finish. The term stays. Closing the list without a choice does not clear the input or the term.

When `categoryChosen` becomes true, clear the input and cancel the pending wait. The podcasts, episodes, and clips providers set `directoryTerm` to null in an effect on that flag and do not call `setFilterParams` from that effect. `onClickCategory` already sets page to 1. Do not call `applyDirectoryTerm` for this clear: that function copies `filterParamsRef` and would replace the category write when the ref is still the previous params. A wait that finishes while `categoryChosen` is true does not call `onDirectoryTerm`.

Clearing the category makes `categoryChosen` false. The input is already `''`, and the field shows that empty value. Do not restore the previous term.

## Helper

`apps/web/src/components/Browse/browseDirectoryListQuery.ts`. Named export. No `any`. No type assertions.

```typescript
export function browseDirectoryListQuery(input: {
  browse: boolean;
  subscribed: boolean;
  term: string | null;
  categoryChosen: boolean;
}): { q: string } | Record<string, never> {
  if (!input.browse || input.subscribed || input.categoryChosen || input.term === null) {
    return {};
  }
  return { q: input.term };
}
```

Spread the result into the directory request object. `Record<string, never>` is the empty object. `categoryChosen: true` omits `q` even when `term` is still set. Callers pass `browse: scope === 'browse'` (playlists and profiles use `listScope === 'browse'`). Callers pass `subscribed: true` when the list type is `'subscribed'`. Livestreams pass `subscribed: scope !== 'browse'`. Podcasts, episodes, and clips pass `categoryChosen` from `filterParams.category !== null && filterParams.category !== ''`. Every other chip passes `false`. A non-empty playlist tag does not set `categoryChosen`.

### Helper tests

- Browse, not subscribed, term `'Daily'`, `categoryChosen: false` returns `{ q: 'Daily' }`.
- `browse: false` returns `{}`.
- `subscribed: true` returns `{}` even with a term.
- `term: null` returns `{}`.
- Browse, not subscribed, term `'Daily'`, `categoryChosen: true` returns `{}`.

## Field

`BrowseDirectorySearch` props:

```typescript
type BrowseDirectorySearchProps = {
  active: boolean;
  chip: BrowseListScreenChip;
  categoryListOpen: boolean;
  categoryChosen: boolean;
  onDirectoryTerm: (term: string | null) => void;
  children: ReactNode;
};
```

`chip` is `BrowseListScreenChip` from `@podverse/helpers`. `feedDirectoryGlobalSearchMedium` still accepts that string. Import `isBrowseDirectoryFilterVisible` from `@podverse/helpers`.

When `active` is false, return `children` and do not call `onDirectoryTerm`.

When `active` is true, keep the input value in component state. It starts as `''`. Call `browseDirectoryFilterForChip(chip)` for the placeholder. Use `useTranslations('features.browse')` and a `switch` on `contract.field` (`title`, `name`) so each branch calls `t('filter_by_title')` or `t('filter_by_name')`. The accessible name is `t('filter_label')`. Do not pass an `eyebrow`. Do not read `features.browse.filter_by_display_name`.

Render the row only when `isBrowseDirectoryFilterVisible({ categoryListOpen, categoryChosen })` is true. Search Global is inside that row, so it hides with the field. Always render `children` under that row, including while a term is set and while the row is hidden. Delete the Coming Soon branch and `data-testid="browse-directory-search-pending"`. Do not read `features.browse.search_placeholder`, `features.browse.search_coming_soon`, or `info.people.search_placeholder`.

Hiding the row does not unmount this component. The unmount cleanup below does not run for an open list or a chosen category. When `categoryChosen` becomes true, set the input to `''` and cancel the pending wait. Do not call `onDirectoryTerm` from that path.

Keep `id` and `name` as `browse-directory-search`. Keep the Search Global `Button` and `browseGlobalSearchPath`. The row's class names stay `styles.row` and `styles.field`.

Replace the file comment. The field filters this chip's directory list. Search Global opens Search for the chips that already have it.

On unmount, and when `active` becomes false, call `onDirectoryTerm(null)` from the effect cleanup so a provider that stays mounted does not keep a term the field no longer owns. Browse chip changes already remount the page client (`key={chip}` in `apps/web/src/app/browse/page.tsx`).

## Page cache

`useListPageCache` gains an optional `cacheWrites?: boolean` on its options, default `true`, and passes it to `usePageStateCache`.

`usePageStateCache` gains `cacheWrites?: boolean`, default `true`. When it is false, the click handler calls `clearPageState(routeKey)` and does not call `savePageState`. An effect with dependencies `cacheWrites` and `routeKey` calls `clearPageState(routeKey)` while `cacheWrites` is false.

Each browse provider passes `cacheWrites: directoryTerm === null`. A term must not become the session snapshot. Browser Back then loads the SSR list, which has no term, under an empty field. Subscribed and the non-browse playlists and profiles pages keep the default because their term stays null.

`directoryTerm` is `useState<string | null>(null)` in the provider. It is not a property of `filterParams`.

`applyDirectoryTerm` is on the context:

```typescript
const filterParamsRef = useRef(filterParams);
filterParamsRef.current = filterParams;

const applyDirectoryTerm = (term: string | null) => {
  setDirectoryTerm(term);
  const current = filterParamsRef.current;
  if (current.page !== 1) {
    setFilterParams({ ...current, page: 1 });
  }
};
```

The fetch effect lists `directoryTerm` in its dependencies. Skip the cached restore only when there is no term:

```typescript
if (shouldSkipFetch.current && directoryTerm === null) {
  shouldSkipFetch.current = false;
  return;
}
shouldSkipFetch.current = false;
```

A slow response must not replace a newer one. In each fetch effect that does not already ignore a stale response, increment a ref at the start and apply rows only when that ref still matches. `PlaylistsPageContext` already uses `playlistRequestIdRef`. `PeopleBrowseClient` already ignores a cancelled effect. Do not add a second mechanism in those two.

## Where each list sends q

The page client cannot call the context hook: the provider is inside that client. Add a function component in the same file, rendered inside the provider, that reads the context and renders `BrowseDirectorySearch`. Chip, browse flag, `categoryListOpen`, and `categoryChosen`:

| Page client | Chip | Browse | categoryListOpen | categoryChosen | Request |
| --- | --- | --- | --- | --- | --- |
| `PodcastsPageClient` | `podcasts` | `scope === 'browse'` | `isCategoryListOpen` | non-empty `filterParams.category` | `reqChannelGetMany` in `PodcastsPageContext` |
| `EpisodesPageClient` | `episodes` | `scope === 'browse'` | `isCategoryListOpen` | non-empty `filterParams.category` | `reqItemGetMany` in `EpisodesPageContext` |
| `ClipsPageClient` | `clips` | `scope === 'browse'` | `isCategoryListOpen` | non-empty `filterParams.category` | `reqClipGetManyPublic` in `ClipsPageContext` |
| `ArtistsPageClient` | `artists` | `scope === 'browse'` | `false` | `false` | `reqChannelGetMany` in `ArtistsPageContext` |
| `AlbumsPageClient` | `albums` | `scope === 'browse'` | `false` | `false` | `reqChannelGetMany` in `AlbumsPageContext` |
| `TracksPageClient` | `tracks` | `scope === 'browse'` | `false` | `false` | `reqItemGetMany` in `TracksPageContext` |
| `LivestreamsPageClient` | `livestreams` | `scope === 'browse'` | `false` | `false` | `reqLiveItemGetManyUpcoming` in `LivestreamsPageContext` |
| `PlaylistsPageClient` | `playlists` | `listScope === 'browse'` | `false` | `false` | `reqPlaylistGetMany` in `PlaylistsPageContext` |
| `ProfilesPageClient` | `users` | `listScope === 'browse'` | `false` | `false` | `reqAccountGetMany` in `ProfilesPageContext` |
| `PeopleBrowseClient` | `people` | always | `false` | `false` | `reqPersonList` |

Spread `browseDirectoryListQuery` into the object that is already passed to that request. Do not add a second request. Do not edit the SSR loaders (`podcastsListSsr`, `episodesListSsr`, `clipsListSsr`, `artistsListSsr`, `albumsListSsr`, `tracksListSsr`, `livestreamsListSsr`, `playlistsListSsr`, `profilesListSsr`).

Podcasts: leave the effect that clears `filterTerm` when `type !== 'subscribed'`. Do not assign the directory term to `filterTerm`. `subscribed` for the helper is `currentType === 'subscribed'`.

Podcasts, episodes, and clips: when `filterParams.category` is a non-empty string, the provider effect sets `directoryTerm` to null and does not call `setFilterParams`. Pass `categoryChosen: true` into `browseDirectoryListQuery`. Still pass `category`.

Episodes and clips: `subscribed` is `currentType === 'subscribed'`. Keep passing `category: filterParams.category`.

Artists, albums, and tracks: `subscribed` is `currentType === 'subscribed'`. Their requests already pass `category: null`. Leave that.

Livestreams: one `reqLiveItemGetManyUpcoming` call. `browse` is `scope === 'browse'`. `subscribed` is `scope !== 'browse'`. Leave `medium: 'all'` and the existing `type`.

Playlists: `subscribed` is `currentType !== 'public'`. `categoryChosen` is false. Add `q` on the three `listQuery` calls that load the page on screen (`musicEnabled`, the `currentMedium === 'music'` branch, and the first of the `Promise.all`), including when the tag is non-empty. The music-existence probe, `listQuery(1, 'music', undefined)`, does not receive `q`. Do not pass `q` into `reqPlaylistTagSearch` in `PlaylistTagFilter.tsx`.

Profiles: `subscribed` is `currentType === 'subscribed'`.

People: replace the label and the `<input type="search">` with `BrowseDirectorySearch`. Keep `ListSortChip`, the follow button, and `reqPersonList({ limit: 50, page: 1, range, sort })`. Pass `q` only when the term is non-null. The effect depends on that term instead of the raw input string. Sort and range still go to `updateStoredSortPref`. The term does not.

## E2E

Rewrite `apps/web/e2e/browse-directory-search.spec.ts`. Suite title: `Browse directory filter`. Test titles are complete sentences. Keep `capturePageLoad` on the podcasts load, scrolling to the field. The field is `page.getByLabel('Filter', { exact: true })`. Search Global is `page.getByRole('link', { name: 'Search Global', exact: true })`. Placeholder assertions use `toHaveAttribute('placeholder', ...)`.

Seed strings, already in `tools/web/seed-e2e.mjs`. Do not edit that file.

- Podcast title `E2E Directory Match Podcast`
- Episode title `E2E Directory Match Episode 1`
- Artist title `E2E Directory Artist`
- Person name `E2E Channel Host`
- Public profile display name `E2E SEO Public Profile`

A directory request is the list path, not a lookup. Match `q` on the query string. Podcasts and artists: the path contains `/channel/global/` or `/channel/category/`, and it does not contain `/channel/search/title`. Episodes: the path contains `/item/global/` or `/item/category/`. People: the path contains `/person` and is not an id lookup. Users: the path contains `/account/recent` or `/account/top`.

Cases:

- Podcasts at `/browse`. The field is visible, its placeholder is `Filter by Title`, and Search Global is visible. `capturePageLoad` names the field. Fill `E2E Directory Match Podcast`. The link with that name becomes visible. A channel directory request is sent with `q` equal to that title. No request URL contains `external-services/podcast-index/search`. The page URL has no `q` and no `filter`. Coming Soon is absent (`getByText('Coming Soon', { exact: true })` has count 0). Search Global still opens `/search` with `q` of that title and `medium` `all`, and the Search field shows that title. Follow the navigation with the URL check and the Search field check.
- Fill `zzzz-no-such-directory-title` on `/browse`. The status text `No Podcasts Found` is visible. The button named `Clear Filter` empties the field, and that status text is gone.
- Reload `/browse` after filling `E2E Directory Match Podcast` and seeing that link. The field value is `''`. The URL has no `q`.
- `/browse?tab=episodes`. Search Global has count 0. The placeholder is `Filter by Title`. Fill `E2E Directory Match Episode 1`. That title is visible. An item directory request is sent with that `q`.
- `/browse?tab=artists`. The placeholder is `Filter by Name`. Fill `E2E Directory Artist`. That title is visible. A channel directory request is sent with that `q`. Search Global stays visible.
- `/browse?tab=users`. The placeholder is `Filter by Name`. Search Global has count 0. Fill `E2E SEO Public Profile`. That display name is visible. An account recent or top request is sent with that `q`.
- `/browse?tab=albums`. Fill `local-only`, click Search Global, and expect `/search` with `q` `local-only` and `medium` `music`, and the Music chip pressed. This is the handoff that already exists.
- On `/browse`, fill `E2E Directory Match Podcast`, then click `getByTestId('media-list-category-chip')`. The field and Search Global are hidden, and the chip's `aria-expanded` is `true`. Click the chip again so the list closes without a choice. The field is visible and its value is still `E2E Directory Match Podcast`.
- On `/browse`, fill `E2E Directory Match Podcast`, click `getByTestId('media-list-category-chip')`, then click the button named `Arts` inside `getByTestId('media-list-categories')`. The field and Search Global stay hidden. The chip's accessible name is `Categories: Arts`. A request whose path contains `/channel/category/` is sent, and that request URL does not contain `q`. Click the Categories chip, which clears the category. The field is visible and its value is `''`.
- `/browse?tab=people`. The placeholder is `Filter by Name`. Search Global has count 0. Fill `E2E Channel Host`. That name is visible. A person list request is sent with that `q`.

Do not raise the test timeout. `fill` plus `toBeVisible` covers the 450ms wait inside the default 10s.

## Leave unchanged

`PodcastsFilterInput`, `podcastsFilter.ts`, `features.browse.search_placeholder`, `info.people.search_placeholder`, Search page behavior, Home, management-web, and `.cursor/rules/deferred-feature-placeholders.mdc`. That rule's Browse section still describes Coming Soon. This plan replaces that behavior for the website field. Do not edit the rule. Do not restore the Coming Soon branch.
