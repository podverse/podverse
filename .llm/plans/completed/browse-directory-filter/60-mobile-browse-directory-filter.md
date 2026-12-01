**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R2, R3, R4, R18, R22, R23, R26, R28, R30

## Runs after

10, 40, 41, 42, 43, 44, 45

## Files

apps/mobile/src/screens/browse/BrowseDirectorySearchField.tsx
apps/mobile/src/screens/browse/BrowseScreen.tsx
apps/mobile/src/screens/browse/browseFeedData.ts
apps/mobile/src/screens/browse/browseFeedData.test.ts
apps/mobile/src/screens/browse/browsePlaylistQuery.ts
apps/mobile/src/screens/browse/browsePlaylistQuery.test.ts
apps/mobile/e2e/browse.yaml

## Tests

Unit: `apps/mobile/src/screens/browse/browseFeedData.test.ts` and the updated `browsePlaylistQuery.test.ts`. Vitest. Mock the auth barrel so the feed test never opens a device or a socket.

Maestro: update `apps/mobile/e2e/browse.yaml` only. No new flow file. No API integration test. No Playwright spec. The column match and the engine path are area D.

## Release scratchpad

## Mobile Browse directory filter

- Surfaces: mobile
- Change: The Browse field is a directory filter. The accessible name is Filter, and the placeholder follows the chip: Filter by Title or Filter by Name. Users, people, and artists share Filter by Name. The users request still matches account_profile.display_name. A term filters that chip's directory list. The field hides while the category list is open and stays hidden while a category is chosen. Choosing a category clears the term. Closing the list without a choice shows the field and keeps the term. Clearing the category shows an empty field. A category load does not send q. People uses this same field. The globe still opens Search with the text in the input immediately. The leading icon is the filter funnel. The term clears when the selected chip changes and when Home opens Browse on a different chip. It stays when the same chip is tapped again. It is not stored on the device.
- Who notices: people using mobile Browse
- Operator steps: none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Mobile Browse sends the directory term as `q` on the list each chip already loads, and the field uses the contract in plan 10. Plan 10 owns the helper, the catalog keys, and the words. Plans 40–45 own the request types and the API. This plan transcribes both. It does not edit them.

The screen today has two inputs. `BrowseDirectorySearchField` sits under the chips for every type except people, and a non-empty value replaces the list with `features.browse.search_coming_soon`. `BrowseScreen` also renders a `TextInput` in the list header when the chip is people (`peopleQuery`, placeholder `info.people.search_placeholder`). People already passes `peopleQuery` as `q` into `fetchBrowseFeedRows`, and that value is not what reloads the list: the load effect does not list `peopleQuery`. This plan deletes that header input and that state. Every chip, including people, uses the one field under the chips.

Search Global stays the globe. `feedDirectoryGlobalSearchMedium` is unchanged. Podcasts, artists, and albums keep it. Every other chip leaves it off. Pressing it still calls `navigateToSearchScreen` with `medium` and `query: directorySearchTerm.trim()`. That is the text in the input, in that same press. It does not wait for the 450ms debounce and it does not read `appliedDirectoryTerm`.

Home, the Search screen, Subscribed, Add by RSS, and the playlist-tag sheet stay as they are. `searchBrowsePlaylistTags` still calls `reqPlaylistTagSearch`. The directory term is not that argument.

Offline Browse still returns the offline empty state before the field and sends no directory request.

No new native module. No AsyncStorage key. No edit to `browseListPrefs.ts`.

## Imports

New symbols come from `@podverse/helpers/browseDirectoryFilter` (the subpath plan 10 adds):

- `BROWSE_DIRECTORY_FILTER_LABEL_KEY`
- `BROWSE_DIRECTORY_FILTER_MAX_LENGTH`
- `browseDirectoryFilterForChip`
- `browseDirectoryFilterTerm`
- `isBrowseDirectoryFilterVisible`

`BrowseMediaType` and `BrowseListScreenChip` are the same ten literals. Pass `displayedMediaType` straight in. Do not add a type assertion. Do not import the `@podverse/helpers` barrel for these symbols. Leave the screen's existing barrel import (`ACTIVE_FEED_DIRECTORY_ID`, `categoryChipPressAction`, `feedDirectoryGlobalSearchMedium`) on its current line.

## Field

`BrowseDirectorySearchField` stays on `TextField`. Do not swap it for `ListFilterField`. That component has no slot for the globe.

Props, all required except the globe callback:

- `label: string` — already localized. `accessibilityLabel` only. This is `t(BROWSE_DIRECTORY_FILTER_LABEL_KEY)` (`Filter`).
- `placeholder: string` — already localized. The chip's `placeholderKey`. It is a different string from `label`. Do not default it to `label`. There is no eyebrow.
- `onChangeText`, `value`
- `onSearchGlobal` optional, same as today

Chrome:

- Leading icon `funnel-outline`, size 18, `textSecondary`, the same glyph `ListFilterField` uses. The glass icon comes off.
- `clearAccessibilityLabel` is `t('misc.clear_filter')`. `clearTestID` stays `browse-search-clear`.
- `testID` stays `browse-search-input`. The globe `testID` stays `browse-search-global` and its label stays `t('features.browse.search_global')`.
- `maxLength` is `BROWSE_DIRECTORY_FILTER_MAX_LENGTH` (200).
- `returnKeyType` is `done`.
- `autoCapitalize` `none`, `autoCorrect` false. No `autoFocus`.

Rewrite the file comment so it describes this field: a directory filter, a funnel, and a globe after the clear control when this chip can open Search. Drop the sentence that says the glass matches Search.

The screen computes the strings from the chip that is on screen (`displayedMediaType`, which is `pendingMediaType ?? selectedMediaType`):

```typescript
const directoryFilter = browseDirectoryFilterForChip(displayedMediaType);
const directoryFilterLabel = t(BROWSE_DIRECTORY_FILTER_LABEL_KEY);
const directoryFilterPlaceholder = t(directoryFilter.placeholderKey);
```

Mount the field when `isHydrated` and this call is true. This is plan 10's only visibility function. Copy this signature, including the parameter names. Do not pass a boolean, and do not pass the chip's `selected` flag.

```typescript
isBrowseDirectoryFilterVisible({
  categoryListOpen: browseCategoryChip && isCategoryView,
  categoryChosen:
    browseCategoryChip && selectedCategory !== null && selectedCategory !== '',
})
```

`browseCategoryChip` is `shouldShowBrowseCategoryChip(displayedMediaType)`. Podcasts, episodes, and clips are the chips that can pass `true`. Every other chip passes `false` for both inputs. `categoryListOpen` is the open category list (`isCategoryView`). `categoryChosen` is a non-empty `selectedCategory`. An empty string is not chosen.

The helper does not read `q` and does not clear the term. The screen applies the rules below. The globe is inside the field, so it hides with the field: while the list is open, and while a category is chosen.

The field stays in `selectorSection`, wrapped in the existing `ListFilterHeader` (`hasItemsBelow={!isGridView}`, `style={styles.searchRow}`). People is not a special case. Remove the `displayedMediaType !== 'people'` condition.

Remove the people `TextInput` from `listHeader` and drop `TextInput` from the react-native import. `listHeader` keeps the feed and category `ListError` rows. Remove `searchPending` from the `StyleSheet` once nothing references it.

Remove the `directorySearchPending` branch. The list area always renders the existing list, the loading overlay, and `addToPlaylistSheet`. A term no longer mounts `ListEmpty` with `features.browse.search_coming_soon` or `testID="browse-search-pending"`. An empty filtered page uses `browseEmptyMessageKey`, which already drives `browse-list-empty`.

## Term

Two pieces of state:

- `directorySearchTerm` — what the field shows, including spaces the person has not finished.
- `appliedDirectoryTerm: string | null` — what a directory request sends. `null` means no term.

Delete `peopleQuery`.

`BROWSE_DIRECTORY_FILTER_DEBOUNCE_MS` is `450`, a constant on `BrowseScreen.tsx`. That is the same wait Search uses before a network read.

Effect on `directorySearchTerm`:

- While `directorySearchMediaType !== selectedMediaType`, return. A chip switch is in progress. The cleanup still clears any timer from the previous run.
- `browseDirectoryFilterTerm(directorySearchTerm)` is `null` for a blank field: set `appliedDirectoryTerm` to `null` in that commit. If it is already `null`, keep the same state so the load effect does not run again.
- Otherwise start a 450ms timer and set `appliedDirectoryTerm` to that trimmed, capped string. React skips the update when the string is unchanged.

Opening the category list (`categoryChipPressAction` returns `'open'`) keeps `directorySearchTerm`, `appliedDirectoryTerm`, and any running timer. Category names are not filtered by that term. `fetchBrowseCategories` takes no `q`. If the timer fires while the list is open, the load effect's existing `isCategoryView` return leaves the directory request unsent.

Closing the list without a choice shows the field and keeps the term. That is `categoryChipPressAction` returning `'close'`. It is also a tap on the chip that is already selected while the list is open: `commitMediaTypeChange` sets `isCategoryView` false and does not clear the term, because the chip did not change. The directory request then sends that term.

Choosing a category clears the term, and the field stays hidden. `handleCategorySelect` with a non-empty `mappingKey` sets `directorySearchTerm` to `''` and `appliedDirectoryTerm` to `null` in that same commit as `setIsCategoryView(false)` and `writeBrowseCategory`. The effect cleanup drops any timer, and the blank field applies immediately, so the old term cannot land after the choice. `categoryChosen` stays true, so the field stays unmounted.

Clearing the category shows an empty field. `categoryChipPressAction` returning `'clear'` sets `directorySearchTerm` to `''` and `appliedDirectoryTerm` to `null` in that same commit as `category: null`. `handleCategorySelect(null)` is the All row (`browse-category-all`). When `selectedCategory` is a non-empty string, that row is this same clear: empty the term and show the field. When `selectedCategory` is already null, that row only closes the list, so the term stays and the field shows.

The term also clears when the selected chip changes, and when Home opens Browse on a different chip. It stays when the same chip is tapped again.

- The render adjustment that already runs when `directorySearchMediaType !== displayedMediaType` still sets `directorySearchMediaType` and `directorySearchTerm` to `''`. It does not set `appliedDirectoryTerm`. That is what empties the field on the pending frame.
- `commitMediaTypeChange` sets `appliedDirectoryTerm` to `null` and `directorySearchTerm` to `''` only when `mediaType !== selectedMediaType`, in the same commit as `setSelectedMediaType`. Re-tapping the chip that is already selected, including a tap that closes the category list, keeps the term. `commitMediaTypeChange` already sets `isCategoryView` false on that path.
- The route-param focus effect (`requestedMediaType`) clears the draft and `appliedDirectoryTerm` only when the requested type is a browse type and it differs from `selectedMediaType`. The same-chip path keeps the term. The rest of that effect stays.

`loadFeed` and `loadNextFeedPage` pass `q: appliedDirectoryTerm ?? undefined`. Add `appliedDirectoryTerm` to both callback dependency lists and to the effect that calls `loadFeedRef.current('initial')` (the effect whose dependencies are `activePrefs` category, media type, range, sort, tag, `isCategoryView`, `offlineModeEnabled`, and `selectedMediaType`). A term-only change uses that same `'initial'` path: the overlay covers the previous rows, and `directoryFeed` updates when the response arrives. Do not empty `directoryFeed` on a term change. Chip change already empties it inside `commitMediaTypeChange`.

`loadNextFeedPage` keeps using the current `feedRequestIdRef` without advancing it. A term change goes through `loadFeed`, which advances the id, so a page that belongs to the previous term does not paint.

Do not write the term into `browseListPrefs`, AsyncStorage, or the route params. `launch-and-connect` already clears app state; that is not a new assertion.

## Requests

`fetchBrowseFeedRows` already takes `options.q`. Add a local helper in `browseFeedData.ts`:

```typescript
const directoryTermParam = (q: string | undefined): { q?: string } => {
  if (q === undefined || q.length === 0) {
    return {};
  }
  return { q };
};
```

Spread it into each directory call below. A blank `q` omits the key. Do not pass `q: undefined`.

`browsePlaylistListParams` gains `q: string | null`. Set `params.q` only when `q` is a non-empty string. Tag folding is unchanged. `fetchBrowseFeedRows` passes `q: options.q ?? null` into that helper and does not also spread `directoryTermParam` on the playlist call.

Medium and list type stay on the functions and branches that exist. The term is one more field.

| Chip | Call | Medium and type that already ship | Term |
| --- | --- | --- | --- |
| podcasts | `reqChannelGetMany` | `channelMedium` → `av`; `global`, or `category` when a category is set | `q` on `global` only. Omit `q` when `category` is set |
| artists | `reqChannelGetMany` | `publisher-music`; same type rule | `q` |
| albums | `reqChannelGetMany` | `music`; same type rule | `q` |
| episodes | `reqItemGetMany` | `itemMedium` → `av`; `global` or `category` | `q` on `global` only. Omit `q` when `category` is set |
| tracks | `reqItemGetMany` | `music`; `global` (tracks have no category) | `q` |
| clips | `reqClipGetManyPublic` | `av`; `global` or `category` | `q` on `global` only. Omit `q` when `category` is set |
| livestreams | `reqLiveItemGetManyUpcoming` | `all`, `type: 'global'`. No sort, range, or category | `q` |
| playlists | `reqPlaylistGetMany` via `browsePlaylistListParams` | `medium: 'all'`, `type: 'public'`, optional folded `tag`, existing sort and range | `q` beside tag |
| users | `reqAccountGetMany` | `type: 'global'`, existing sort and range | `q` |
| people | `reqPersonList` | `limit: 20`, existing sort and range | `q` when non-empty. Keep the limit. |

`searchBrowsePlaylistTags` and `fetchBrowseCategories` take no directory term.

Users send `q` on `reqAccountGetMany` with `type: 'global'`. The placeholder is `browseDirectoryFilterForChip('users').placeholderKey`, which is `features.browse.filter_by_name` (Filter by Name), the same placeholder as people and artists. That request still matches `account_profile.display_name`. Do not add a users placeholder, a `display-name` field, or `features.browse.filter_by_display_name`. Plan 45 owns the column. This plan does not edit it.

A category load does not send `q`. When the resolved `category` is a non-empty string, do not spread `directoryTermParam`, even if `options.q` is set. Podcasts, episodes, and clips are the calls that can resolve a category. A global list on those chips still sends `q`.

## Unit tests

`browsePlaylistQuery.test.ts`: every existing call gains `q: null`, and the expected objects stay without a `q` key. Add one case that sends `q: 'Daily'` with a folded tag, and one that treats `q: ''` like `q: null`.

`browseFeedData.test.ts`:

- `vi.mock` the `../../auth` barrel. `createMobileApiRequestService` returns a non-null object. `requestWithMobileAuthRefresh` invokes its callback with a stub and returns that result. The stub methods (`reqChannelGetMany`, `reqItemGetMany`, `reqClipGetManyPublic`, `reqLiveItemGetManyUpcoming`, `reqPlaylistGetMany`, `reqAccountGetMany`, `reqPersonList`, `reqPlaylistTagSearch`) resolve `{ data: [], meta: { count: 0, limit: 20, page: 1 } }`.
- Auth deps: `accessToken: null`, `refreshToken: null`, `clearSession` and `setTokens` are async functions that return `undefined`. No type assertion.
- One table, `q: 'Daily'`, page 1, sort `recent`, range `week`, `category: null`, `tag: null`. Each row asserts the method and `expect.objectContaining` the medium, type, and `q` from the table above. People also expects `limit: 20`. Playlists expect `type: 'public'` and `medium: 'all'`. Users expect `type: 'global'` and no medium.
- Podcasts with `q` omitted, and podcasts with `q: ''`, call `reqChannelGetMany` without a `q` property.
- Podcasts with `category: 'arts'` and `q: 'Daily'` send `type: 'category'`, `category: 'arts'`, and `medium: 'av'`, and the argument has no `q` property.
- Playlists with `tag: '  News '` and `q: 'Daily'` send `tag: 'news'` and `q: 'Daily'`.
- `searchBrowsePlaylistTags(deps, 'news')` calls `reqPlaylistTagSearch` with `'news'` and does not call `reqPlaylistGetMany`.

## Maestro

Edit `apps/mobile/e2e/browse.yaml` in place. Keep the existing chip order and the existing timeouts. The filter wait uses `${TIMEOUT_SLOWER}`. Placeholder text is the English catalog: `Filter by Title` and `Filter by Name`. Do not assert `Filter by Display Name`.

- After the playlists row is visible (`browse-playlist-row-.*`), assert `browse-search-input` is visible, `browse-search-global` is not, and the text `Filter by Title` is visible.
- After the users list is visible, assert `browse-search-input`, the text `Filter by Name`, and that `browse-search-global` is not visible.
- On podcasts, after `browse-screen-podcasts` and before the search tap, assert the text `Filter by Title`. Replace `inputText: "soon"` and the wait for `browse-search-pending`. Type `Seed`. Wait until `E2E HLS VOD Channel` is not visible and `E2E Podcast Seed Channel` is visible. Assert `browse-search-pending` is not visible. Then tap episodes. Keep the episodes assertions: the field is visible, the globe is not, `browse-search-pending` is not, and `home-feed-row-subtitle-.*` is visible. Seeded episode titles do not contain `Seed`, so that subtitle is the check that the chip change cleared the term.
- When `browse-category-all` is visible, assert `browse-search-input` is not. After the tap on `browse-category-arts` that closes the list (`browse-category-all` not visible, chip text Arts), assert `browse-search-input` is not visible. After the next tap on `browse-category-button` (chip text Categories, `browse-category-all` not visible), assert `browse-search-input` is visible. After the tap that opens the list again (`browse-category-all` visible), assert `browse-search-input` is not visible. After the tap on `browse-category-all`, assert `browse-search-input` is visible.
- After the first tap on `browse-media-type-artists`, assert the text `Filter by Name`.
- Before the tap on `tab-more`, reveal `browse-media-type-people` with `shared/reveal-chip-row-trailing.yaml` (`CHIP_ROW_ID` `browse-media-type-selector`, `TRAILING_ID` `browse-media-type-people`), tap it, and assert `browse-search-input`, the text `Filter by Name`, and that `browse-search-global` is not visible. The mini player may still be up. Leave it.

## Leave unchanged

`packages/helpers`, catalogs, `packages/helpers-requests`, API, ORM, workers, infra, web, `feedDirectorySearch.ts`, `browseListPrefs.ts`, `browseTypes.ts`, `browseCategories.ts`, Home, and Search. Do not edit `.cursor/rules/deferred-feature-placeholders.mdc` or `.cursor/rules/mobile-screen-layout.mdc`. Both still describe the old field. They are shared with area E.

`features.browse.search_placeholder`, `features.browse.search_coming_soon`, and `info.people.search_placeholder` stay in the catalog. This screen stops reading them.
