# Browse directory filter

## Request

we want to add mellisearch (the free and self-hosted version) to the Podverse infrastructure and also connect it to the browse page so that all of the chips that are on the browse page, when you type into the filter bar on that page, it should search what is available in our directory. One key thing to know is that. We will have search in Podverse that we will call filter. So the input on the browse page should actually say filter instead of search. And we call it filter to differentiate from the search global. The filter only searches our database, what is in our database, and that is it and mellisearch must be optional in our infrastructure. Without it, the way search will work on those chips on the browse page is it will query our database with search, just doing a basic search on title or name or similar columns, just a simple one search of a column. And it should be case insensitive search. And we understand that this won't scale particularly well when the user doesn't have mellisearch but we accept that we do not want to put indexes that are expensive or will require a lot of storage space on the title columns or name columns themselves. but mellisearch will be our self-hosted solution for handling large databases where the queries will need to be more efficient and also provide improved fuzzy matching capabilities. We also, if possible, may want to weigh the results by popularity if there is a reasonable way to do that. We would give preference to exact matches, but when there are many matches, we may integrate our own popularity metrics to decide how to rank those matches. We would like this mellisearch to index itself in real time if possible, or close to it, whatever is the best standard practice for it. We would accept that there might be some sort of lag in this process potentially, but we want whatever practice is considered good and reliable for this. Whenever a different chip is selected on the browse screen, it should say "filter by" and then say "title" or "name" or whatever the readable user-facing name for that field that will be filtered by is. So, for example, people will say filter by name, and podcasts will say filter by title, and episodes will say filter by title, and artists will say filter by name. mellisearch is the Search engine we intend to self-host and use, but our code should be set up in a way that we can potentially swap out a different service for it in the future so, write it in a way that it can be switched potentially.

Be very cautious since this is something that the user will be able to potentially search our database with a query directly. It must be carefully filtered so that malicious input cannot make its way into our system.

If at any point you believe that the service we have chosen is not adequate to provide what we need, then you can stop and advise us to use something else. All of the chips you see should have a search option that is compatible, except for categories. The search bar will simply hide while categories is selected.

Also, some of these tables have privacy, and we will need to potentially add or remove info from our search, depending on the privacy that is active and when the privacy can potentially change; it needs to be immediately removed from searchability.

## Operator answers

- Surfaces: website Browse and mobile Browse both get this filter in this change. The operator chose "Website and mobile Browse together."

### Review of the first planning pass

The operator settled D1 through D40. Accepted items stay as the plans wrote them. The three changes below are the only revisions.

#### Accepted as already written

- D1. "English placeholders are title case: Filter by Title and Filter by Name."
- D5. "Without the engine, people keep the name_key match. The engine document stores display_name."
- D6. "A term is a case-insensitive substring. A leading The, A, or An stays in the term."
- D7. "The term cap is 200 characters."
- D8. "The mobile leading icon is the filter funnel. The website field has no leading icon."
- D9. "Community Edition image getmeili/meilisearch:v1.58.0, one node. Typo tolerance and exactness ranking stay. Sharding and dynamic search rules stay out."
- D11. "One master key is shared by the process, the API, and the workers."
- D12. "An empty engine, URL, and key stays off. Setting the engine or the URL without the full trio refuses startup."
- D13. "API and workers do not ping the engine at startup. A down engine falls back to the column match."
- D14. "Search hits are ids only."
- D15. "The client is its own tier 4 package and calls fetchWithTimeout."
- D16. "The index volume is a 10Gi claim."
- D17. "Six indexes, one per table. Podcasts, artists, and albums share directory-channels. Episodes, tracks, and livestreams share directory-items."
- D18. "A failed send retries as directory-filter-sync on the existing five-minute runner."
- D19. "Wait only for a privacy-removal delete, up to 10 seconds. Upserts stop at accepted."
- D20. "Turning the engine on does not backfill at startup. The operator runs directoryFilterReconcile once."
- D21. "Popularity is all_time_count copied onto the document, or 0. Reconcile copies newer counts."
- D23. "Livestreams store live true when a live_item row exists. The time window stays in the existing upcoming-live query."
- D24. "Unlisted playlists are not indexed."
- D25. "Users are display name only. Username, email, and bio are not stored."
- D26. "People use display_name on the document and the existing public-credit rule. name_key stays on the column-match path."
- D27. "A listener hiding a show does not remove it from the shared index."
- D28. "Apply-time reads use the primary. Reconcile uses the read source."
- D29. "With a term, order is exactness, then indexed popularity. Recent, Top, and the time range apply only when the field is empty."
- D30. "The column match adds no new prefix rank. People keep the prefix rank they already have."
- D31. "A non-empty playlist tag skips the engine. Title and tag are both database predicates."
- D32. "A short engine page is not filled with a second search."
- D33. "The people engine term is the trimmed display name, including when personNameKey would be null. Without the engine, that term still returns no rows."
- D34. "q longer than 2000 characters is a 400. The shared helper keeps 200."
- D35. "The directory request waits 450ms after typing stops. Clearing the field applies immediately."
- D36. "A new term sets the list back to page 1."
- D37. "While a term is set, that list session page cache is cleared."
- D38. "Search Global uses the text in the input immediately."
- D39. "The playlist check for whether any music playlists exist does not receive q."
- D40. "The term clears when the selected chip changes and when Home opens Browse on a different chip. It stays when the same chip is tapped again, and when the category list opens or closes without a choice."

#### Changes

- D2. "Users say Filter by Name and match account_profile.display_name. Do not ship Filter by Display Name. People, artists, and users share that placeholder. The users column and engine document stay account_profile.display_name."
- D10. "Leave the alpha API and workers unwired. The committed alpha overlay must leave DIRECTORY_FILTER_ENGINE and DIRECTORY_FILTER_URL empty. Do not point them at http://podverse-directory-filter:7700. The operator edits that overlay later, after the secret exists and directoryFilterReconcile has run. Local Docker and the default app env stay off. The engine process manifests still land, and local_infra_up and alpha_infra_up still do not start the process."
- D3, D4, and D22. The operator said: "We do not intend to have category supported as a search feature. The app simply will not even display the search input and should not use the search input when a category is selected." The operator chose: "clear the term when a category is chosen." "Clearing the category shows an empty field, and a category request ignores q. The field hides while the category list is open and stays hidden while a category is chosen. Closing the list without choosing keeps the term and shows the field again. Do not store category ids. Do not run a column match for a category plus a term. Category list routes ignore q."

## Model

This set uses Cursor Grok 4.7 only. That overrides the model choice in abcplan § Split and § Area plan, and in copy-pasta-recommend-model, for this set.

- Step 01 writes every area step as **Cursor Grok 4.7**. Do not write Opus 5.5 or Codex 5.3.
- Assemble copies each plan's model line. Every implementation prompt is Cursor Grok 4.7.
- Where the model table would have chosen Opus or Codex (the engine boundary, indexing, privacy removal, query safety, a migration), set **Reasoning: extra high** and resolve every either/or in the plan so the implementer transcribes the decision.
- UI copy and chip wiring, once that contract is fixed, use **Reasoning: high**.
- Split, Review, and Assemble are already Cursor Grok 4.7 with extra high in this planning run's COPY-PASTA. Do not change those three lines to another model.

## Glossary

- mellisearch, Meilisearch: Meilisearch Community Edition, the MIT-licensed engine we self-host. Not Meilisearch Cloud. Not Enterprise Edition.
- filter: the directory field on Browse. It is not the Search page.
- Search Global: the existing control that opens Search.
- chips: the Browse chips on the website screenshot and the same chips on mobile Browse.

## Orientation

Facts checked in this checkout. Area steps re-check them.

- Website field: `apps/web/src/components/Browse/BrowseDirectorySearch.tsx`. The placeholder is `features.browse.search_placeholder` ("Search"). A non-empty term replaces the list with Coming Soon (`features.browse.search_coming_soon`) and does not query the directory. Search Global links to `/search` with `q` and `medium`. Episodes has no Search Global. Albums uses medium `music`. The field is mounted only when the page scope is browse.
- Website People does not use that component. `apps/web/src/app/browse/PeopleBrowseClient.tsx` calls `reqPersonList` with `q`, `range`, and `sort`. The label is `info.people.search_placeholder` ("Search People").
- Person list: `PersonService.list` in `packages/orm/src/services/person/person.ts`. Non-empty `q` becomes `personNameKey`, then a bound `LIKE` through the local `escapeLike`. `PUBLIC_PERSON` stays in the filter. A prefix match sorts ahead of the recent or top order. Top joins `stats_popularity_person`. `apps/api/src/test/person-directory.integration.test.ts` expects a person with no public credit to be absent from `q` results.
- Mobile field: `apps/mobile/src/screens/browse/BrowseDirectorySearchField.tsx` and `BrowseScreen.tsx`. Same Coming Soon behavior (`features.browse.search_coming_soon`). The field is hidden for people. The globe opens Search with the typed text. Category is a trailing chip for podcasts, episodes, and clips (`shouldShowBrowseCategoryChip` in `apps/mobile/src/screens/browse/browseTypes.ts`), not a media type.
- Website Categories is `CategoriesChip` in `apps/web/src/components/MediaListChips/MediaListTrailingChips.tsx`, for podcasts, episodes, and clips. `selected` is true when the category list is open or a category is chosen. It is not one of `BROWSE_LIST_SCREEN_CHIPS`.
- `BROWSE_LIST_SCREEN_CHIPS` in `packages/helpers/src/lib/listScreenDefaults.ts`: podcasts, episodes, clips, artists, albums, tracks, livestreams, playlists, users, people.
- Playlist popularity code exists at `packages/orm/src/services/stats/popularity/statsPopularityPlaylist.ts`.
- No Meilisearch references in this repo.
- Website E2E: `apps/web/e2e/browse-directory-search.spec.ts`. Mobile E2E: `apps/mobile/e2e/browse.yaml`.
- Meilisearch does not tail Postgres. The app sends document adds, updates, and deletes. Community Edition includes full-text search, typo tolerance, filterable attributes, and custom ranking rules. Enterprise Edition adds sharding and is not free for production.

## Service

Meilisearch Community Edition is adequate for this request. Do not switch engines. Do not plan Enterprise Edition features. If an area step finds a Community Edition gap that blocks a row, report that gap in Decisions. Do not pick another product in the plan.

## Issue

https://github.com/podverse/podverse/issues/474
