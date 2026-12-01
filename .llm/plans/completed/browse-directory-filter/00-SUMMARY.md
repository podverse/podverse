# Browse directory filter

Directory filter on website Browse and mobile Browse. Meilisearch Community Edition is an optional
self-hosted engine behind a swappable client. Without it, each chip does one case-insensitive
column match. Issue 474 is already open.

## Requirement ledger

- **R1** (area B) "add mellisearch (the free and self-hosted version) to the Podverse infrastructure" — Plan: 20
- **R2** (areas C, D, E, F) "connect it to the browse page so that all of the chips that are on the browse page, when you type into the filter bar on that page, it should search what is available in our directory." — Plan: 30, 31, 32, 33, 34, 40, 41, 42, 43, 44, 45, 50, 60
- **R3** (areas A, E, F) "We will have search in Podverse that we will call filter. So the input on the browse page should actually say filter instead of search." — Plan: 10, 50, 60
- **R4** (areas A, E, F) "we call it filter to differentiate from the search global." — Plan: 10, 50, 60
- **R5** (areas A, D) "The filter only searches our database, what is in our database, and that is it" — Plan: 10, 40
- **R6** (areas B, D) "mellisearch must be optional in our infrastructure." — Plan: 20, 21, 40
- **R7** (area D) "Without it, the way search will work on those chips on the browse page is it will query our database with search, just doing a basic search on title or name or similar columns, just a simple one search of a column." — Plan: 40, 41, 42, 43, 44, 45
- **R8** (area D) "it should be case insensitive search." — Plan: 40, 41, 42, 43, 44, 45
- **R9** (area D) "this won't scale particularly well when the user doesn't have mellisearch but we accept that" — Plan: 40
- **R10** (area D) "we do not want to put indexes that are expensive or will require a lot of storage space on the title columns or name columns themselves." — Plan: 40
- **R11** (areas B, D) "mellisearch will be our self-hosted solution for handling large databases where the queries will need to be more efficient" — Plan: 20, 21, 40
- **R12** (area D) "provide improved fuzzy matching capabilities." — Plan: 40
- **R13** (area D) "if possible, may want to weigh the results by popularity if there is a reasonable way to do that." — Plan: 40
- **R14** (area D) "We would give preference to exact matches" — Plan: 40
- **R15** (area D) "when there are many matches, we may integrate our own popularity metrics to decide how to rank those matches." — Plan: 40
- **R16** (area C) "this mellisearch to index itself in real time if possible, or close to it, whatever is the best standard practice for it." — Plan: 30, 31, 32, 33, 34
- **R17** (area C) "there might be some sort of lag in this process potentially, but we want whatever practice is considered good and reliable for this." — Plan: 30, 31
- **R18** (areas A, E, F) "Whenever a different chip is selected on the browse screen, it should say "filter by" and then say "title" or "name" or whatever the readable user-facing name for that field that will be filtered by is. So, for example, people will say filter by name, and podcasts will say filter by title, and episodes will say filter by title, and artists will say filter by name." — Plan: 10, 50, 60
- **R19** (area B) "our code should be set up in a way that we can potentially swap out a different service for it in the future so, write it in a way that it can be switched potentially." — Plan: 21
- **R20** (area D) "the user will be able to potentially search our database with a query directly. It must be carefully filtered so that malicious input cannot make its way into our system." — Plan: 40
- **R21** (area B) "If at any point you believe that the service we have chosen is not adequate to provide what we need, then you can stop and advise us to use something else." — Plan: 20
- **R22** (areas A, E, F) "All of the chips you see should have a search option that is compatible, except for categories." — Plan: 10, 50, 60
- **R23** (areas A, E, F) "The search bar will simply hide while categories is selected." — Plan: 10, 50, 60
- **R24** (area C) "some of these tables have privacy, and we will need to potentially add or remove info from our search, depending on the privacy that is active" — Plan: 30, 31, 32, 33, 34
- **R25** (area C) "when the privacy can potentially change; it needs to be immediately removed from searchability." — Plan: 30, 31, 32, 33, 34
- **R26** (areas A, E, F) "Surfaces: website Browse and mobile Browse both get this filter in this change." The operator chose "Website and mobile Browse together." — Plan: 10, 50, 60
- **R27** (area A) "This set uses Cursor Grok 4.7 only." Planning and implementation stay on that model. Engine boundary, indexing, privacy removal, query safety, and a migration use Reasoning extra high. UI copy and chip wiring, once the contract is fixed, use Reasoning high. — Plan: 10
- **R28** (area A, step 08; areas E and F, steps 15 and 16) "Users say Filter by Name and match account_profile.display_name. Do not ship Filter by Display Name. People, artists, and users share that placeholder. The users column and engine document stay account_profile.display_name." — Plan: 10, 50, 60
- **R29** (area B, step 09) "Leave the alpha API and workers unwired. The committed alpha overlay must leave DIRECTORY_FILTER_ENGINE and DIRECTORY_FILTER_URL empty. Do not point them at http://podverse-directory-filter:7700. The operator edits that overlay later, after the secret exists and directoryFilterReconcile has run. Local Docker and the default app env stay off. The engine process manifests still land, and local_infra_up and alpha_infra_up still do not start the process." — Plan: 20, 21
- **R30** (areas A, C, D, E, F; steps 08, 10, 11, 12, 13, 14, 15, 16) "We do not intend to have category supported as a search feature. The app simply will not even display the search input and should not use the search input when a category is selected." Clear the term when a category is chosen. Clearing the category shows an empty field, and a category request ignores q. The field hides while the category list is open and stays hidden while a category is chosen. Closing the list without choosing keeps the term and shows the field again. Do not store category ids. Do not run a column match for a category plus a term. Category list routes ignore q. — Plan: 10, 30, 40, 41, 42, 43, 50, 60

## Areas

### A — Browse filter contract

- Rows: R3, R4, R5, R18, R22, R23, R26, R27
- Starts from: `BROWSE_LIST_SCREEN_CHIPS` in `packages/helpers/src/lib/listScreenDefaults.ts` (podcasts, episodes, clips, artists, albums, tracks, livestreams, playlists, users, people). Website field `apps/web/src/components/Browse/BrowseDirectorySearch.tsx` (placeholder `features.browse.search_placeholder`, Coming Soon, Search Global to `/search`). People does not use that component: `apps/web/src/app/browse/PeopleBrowseClient.tsx` already sends `q`. Categories is `CategoriesChip` in `apps/web/src/components/MediaListChips/MediaListTrailingChips.tsx`, not a list-screen chip. Mobile types and `shouldShowBrowseCategoryChip` are in `apps/mobile/src/screens/browse/browseTypes.ts`. Catalog strings are `features.browse.search_placeholder` and `info.people.search_placeholder` in `packages/i18n-catalog/consumer/originals/en-US.json`.
- Depends on: no other area
- Shares files with: none that another area edits. This area owns the chip-to-field map (a helper next to the chip list, or an addition to `listScreenDefaults.ts`) and the new filter strings in `packages/i18n-catalog/consumer/originals/` for en-US, es, fr, and el-GR. Do not edit `overrides/`. Do not edit screens, API, workers, infra, or the engine client. Name one query parameter for every chip. People already uses `q`; keep that name unless a chip already uses a different one. Search Global stays a separate control. The filter stays on Browse, not Home and not the Search page. Apply `ui-copy-casing` and `form-eyebrow-placeholder`; the request's "filter by name" examples are spoken lowercase. R27 is the model lock, recorded on one plan, not a product change. Resolve every either/or. Numbered plans open with Cursor Grok 4.7 · Reasoning extra high.
- Plan number block: 10–19
- Wave: 1
- Planning step: 02

### B — Optional engine host

- Rows: R1, R6, R11, R19, R21
- Starts from: `infra/docker/local/keyvaldb/docker-compose.yml` and `infra/k8s/alpha/keyvaldb` (optional sidecar shape). API env `apps/api/.env.example` and `apps/api/src/lib/startup/validation.ts`. Workers env and startup validation follow that same shape. The request's Orientation says this repo has no Meilisearch client, and Meilisearch does not tail Postgres.
- Depends on: no other area
- Shares files with: none that another area edits. This area owns local Docker, k8s base and alpha, env examples, API and workers startup validation for the engine, and the swappable client module. Callers are the API and workers. Areas C and D use that client and do not edit it, the manifests, or those env keys. Community Edition only. R21 does not authorize another product: the request's Service section already says Community Edition is adequate. A gap that blocks a row goes in Decisions. Do not plan Enterprise Edition features. Resolve every either/or. Numbered plans open with Cursor Grok 4.7 · Reasoning extra high.
- Plan number block: 20–29
- Wave: 1
- Planning step: 03

### C — Index and privacy

- Rows: R2, R16, R17, R24, R25
- Starts from: area A's plans in block 10–19 and area B's plans in block 20–29. Then `PUBLIC_PERSON` in `packages/orm/src/services/person/person.ts`, public playlist listing on `sharable_status_id` in `packages/orm/src/services/playlist/playlist.ts`, and feed public visibility in `packages/orm/src/lib/feedEffectivePolicyComputed.ts`. Popularity reads already exist (`stats_popularity_person` from person list, `packages/orm/src/services/stats/popularity/statsPopularityPlaylist.ts`). The app sends document adds, updates, and deletes.
- Depends on: area A, area B
- Shares files with: area D on ORM services that both change a row and list rows. Known overlaps: `packages/orm/src/services/playlist/playlist.ts`, `packages/orm/src/services/channel/channel.ts`, `packages/orm/src/services/person/person.ts`. This area may insert a hook call in those files and must not change list SQL. This area owns workers index jobs and a new indexer module. It does not edit API controllers, `packages/helpers-requests`, the engine client, infra, env validation, web, or mobile. It reads stats services and does not edit them. A new env key is a Decision, not an edit to area B's files. Split plans inside the block when a write-path family is its own change (feeds and items, playlists, people, users). Resolve every either/or. Numbered plans open with Cursor Grok 4.7 · Reasoning extra high.
- Plan number block: 30–39
- Wave: 2
- Planning step: 04

### D — Directory filter query

- Rows: R2, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R20
- Starts from: area A's plans in block 10–19, area B's plans in block 20–29, and area C's plans in block 30–39. The pattern to copy is `PersonService.list` and its local `escapeLike` in `packages/orm/src/services/person/person.ts`, the `q` parser in `apps/api/src/controllers/person.ts`, and the channel term search in `packages/orm/src/services/channel/channel.ts`. Integration expectation: `apps/api/src/test/person-directory.integration.test.ts`.
- Depends on: area A, area B, area C
- Shares files with: area C on the ORM services named above. Keep every index hook those plans added. This area owns list SQL, the API list controllers, and directory list params in `packages/helpers-requests`. It does not edit workers, the indexer module, the engine client, infra, catalogs, the chip-field helper, web, or mobile. No new expensive index on title or name columns. R9 means the column match is allowed to be slow. When the engine is absent, one column, case-insensitive. When it is present, that path does the efficient query and the fuzzy match. Prefer exact matches, then our popularity metrics when a reasonable read already exists. R20 is the query boundary: bound parameters and a filtered term, never a string concatenated into SQL or into an engine filter expression. Resolve every either/or. Numbered plans open with Cursor Grok 4.7 · Reasoning extra high.
- Plan number block: 40–49
- Wave: 3
- Planning step: 05

### E — Website Browse

- Rows: R2, R3, R4, R18, R22, R23, R26
- Starts from: area A's plans in block 10–19 and area D's plans in block 40–49. `apps/web/src/components/Browse/BrowseDirectorySearch.tsx`, `apps/web/src/app/browse/PeopleBrowseClient.tsx`, the browse page clients that mount `BrowseDirectorySearch`, and `apps/web/e2e/browse-directory-search.spec.ts`.
- Depends on: area A, area D
- Shares files with: none. Do not edit mobile, catalogs, the chip-field helper, API, ORM, workers, or `packages/helpers-requests`. Transcribe A's labels and D's list parameter. Do not reopen them. Search Global stays. A non-empty term filters the directory list; it no longer replaces the list with Coming Soon. Empty term shows the unfiltered directory list. Free-text filter is not persisted (`filter-sort-persistence`). Numbered plans open with Cursor Grok 4.7 · Reasoning high.
- Plan number block: 50–59
- Wave: 4
- Planning step: 06

### F — Mobile Browse

- Rows: R2, R3, R4, R18, R22, R23, R26
- Starts from: area A's plans in block 10–19 and area D's plans in block 40–49. `apps/mobile/src/screens/browse/BrowseDirectorySearchField.tsx`, `BrowseScreen.tsx`, and `apps/mobile/e2e/browse.yaml`. The request Orientation says `BrowseDirectorySearchField` is hidden for people. `BrowseScreen.tsx` also renders its own `TextInput` when the chip is people (`peopleQuery`, `info.people.search_placeholder`). Re-check both. Categories uses `shouldShowBrowseCategoryChip` in `browseTypes.ts`.
- Depends on: area A, area D
- Shares files with: none. Do not edit web, catalogs, the chip-field helper, API, ORM, workers, or `packages/helpers-requests`. Transcribe A's labels and D's list parameter. Do not reopen them. The globe stays Search Global. A non-empty term filters the directory list instead of Coming Soon. People uses the same filter contract as the other chips. Free-text filter is not persisted (`filter-sort-persistence`). Numbered plans open with Cursor Grok 4.7 · Reasoning high.
- Plan number block: 60–69
- Wave: 4
- Planning step: 07

## Waves

- Wave 1: area A (step 02) and area B (step 03). No dependency on each other.
- Wave 2: area C (step 04), depending on steps 02 and 03.
- Wave 3: area D (step 05), depending on steps 02, 03, and 04. It follows area C because both edit the same ORM services.
- Wave 4: area E (step 06) and area F (step 07), each depending on steps 02 and 05. They do not depend on each other. They follow area D because they call the list parameter that area specifies.

## File split

- Area A: chip-to-field helper under `packages/helpers`, and new keys in `packages/i18n-catalog/consumer/originals/` (en-US, es, fr, el-GR).
- Area B: Docker and k8s for the engine, API and workers env and startup validation, and the swappable client module.
- Area C: workers index jobs, a new indexer module, and hook calls on save and privacy writes. Not list SQL.
- Area D: list SQL, API list controllers, and `packages/helpers-requests` list params. Keeps area C's hooks in any shared ORM file.
- Area E: `apps/web` Browse field, People browse, the page clients that mount the field, and `apps/web/e2e/browse-directory-search.spec.ts`.
- Area F: `apps/mobile/src/screens/browse/` and `apps/mobile/e2e/browse.yaml`.

## Order

- Model lock (R27): every planning prompt and every numbered plan uses Cursor Grok 4.7 only. Areas A through D use Reasoning extra high. Areas E and F use Reasoning high. Fast stays off.
- Issue: https://github.com/podverse/podverse/issues/474. Area steps search open issues again and record that issue on each plan. Do not open a second issue while 474 still covers this change.
- Service: Meilisearch Community Edition stays. Do not plan another engine. A blocking Community Edition gap is a Decision.
- Home, the Search page, and management-web are out of this set. Search Global stays.
- Area steps do not edit this file. Close filled each row's Plan from the plans' `## Rows`. Execution order is `00-EXECUTION-ORDER.md`. Prompts are in `COPY-PASTA.md`.
- First-pass review is settled. Answers are in `00-REQUEST.md` under "### Review of the first planning pass". R28, R29, and R30 are the three changes. Steps 08–11 revise plans 10, 20, 21, 30, and 40. Steps 12–16 then revise plans 41, 42, 43, 50, and 60. Plans 31, 32, 33, 34, 44, and 45 do not contradict those changes.

## Decisions to review

Settled in the first planning pass. The answers are in `00-REQUEST.md` under "### Review of the first planning pass". Where that section and an item below disagree, the request section wins. D2, D3, D4, D10, and D22 were changed. D40 stays, and choosing a category is R30 rather than this item.

### Step 02 — plan 10

- **D1** (step 02, plan 10) English placeholders are title case (**Filter by Title** and **Filter by Name**). Alternative: sentence case (**Filter by title**).
- **D2** (changed, R28) Users say **Filter by Name** and match `account_profile.display_name`. People, artists, and users share that placeholder. Do not ship **Filter by Display Name**. The users column and engine document stay `account_profile.display_name`.
- **D3** (changed, R30) The field hides while the category list is open and stays hidden while a category is chosen. Closing the list without choosing shows the field again.
- **D4** (changed, R30) Choosing a category clears the term. Closing the list without choosing keeps the term. Clearing the category shows an empty field. Opening the list does not filter category names.
- **D5** (step 02, plan 10) People keep the no-engine match on `person.name_key`. The engine document stores `person.display_name`. Alternative: a case-insensitive substring on `display_name` for both paths.
- **D6** (step 02, plan 10) A directory term is a case-insensitive substring of that one column. It does not drop a leading The / A / An. Alternative: the subscribed title match, which drops those words.
- **D7** (step 02, plan 10) The term cap is 200 characters, the same cap as the subscribed podcasts filter. Alternative: 255, or no cap.
- **D8** (step 02, plan 10) On mobile the leading icon is the filter funnel. The website field stays without a leading icon. Alternative: keep the search glass on mobile.

### Step 03 — plans 20 and 21

- **D9** (step 03, plan 20) Community Edition stays. Image `getmeili/meilisearch:v1.58.0`, one node. Sharding and dynamic search rules stay out. Typo tolerance and exactness ranking stay in. Alternative: a different product or the enterprise image.
- **D10** (changed, R29) The committed alpha overlay leaves `DIRECTORY_FILTER_ENGINE` and `DIRECTORY_FILTER_URL` empty. It does not point the alpha API or workers at `http://podverse-directory-filter:7700`. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run. Local Docker and the default app env stay off. The engine process manifests still land. `local_infra_up` and `alpha_infra_up` still do not start the process.
- **D11** (step 03, plans 20 and 21) One master key is shared by the process, the API, and the workers. Alternative: a search-only key for the API.
- **D12** (step 03, plan 21) An API key with an empty engine and an empty URL stays off, so mounting the optional secret does not turn the engine on. Setting the engine or the URL without the full trio refuses startup. Alternative: treat any set key as a partial config.
- **D13** (step 03, plan 21) API and workers do not ping the engine at startup. A down engine surfaces as `unavailable` on search. Alternative: refuse to boot.
- **D14** (step 03, plan 21) Search hits are ids only. Alternative: return stored document fields.
- **D15** (step 03, plan 21) The client is a tier 4 package that calls `fetchWithTimeout`. Alternative: a Meilisearch SDK, or folding the driver into `helpers-backend`.
- **D16** (step 03, plan 20) The index volume is a 10Gi claim. Alternative: an empty directory, as Valkey uses.

### Step 04 — plans 30, 32, 33, and 34

- **D17** (step 04, plan 30) Six indexes, one per table. Podcasts, artists, and albums share `directory-channels`. Episodes, tracks, and livestreams share `directory-items`. Alternative: one index per chip.
- **D18** (step 04, plan 30) No new table, env key, or CronJob. Writes go out over the plan 21 client. A failed send becomes a `directory-filter-sync` job on the existing five-minute runner. Alternative: a new always-on worker.
- **D19** (step 04, plan 30) Wait only when a delete is a privacy removal, up to 10 seconds. Upserts stop at `accepted`. A hard delete during parse is sent and not waited on. Alternative: wait on every delete.
- **D20** (step 04, plan 30) Engine off writes nothing. Turning it on does not backfill at startup. An operator runs `directoryFilterReconcile` once. Alternative: backfill at startup.
- **D21** (step 04, plan 30) Popularity is `all_time_count`, copied when the document is written, or 0. The stats refresh is not hooked. Reconcile copies newer counts. Alternative: re-sort hits from live SQL.
- **D22** (changed, R30) Category ids are not stored. A category request ignores `q`. Do not run a column match for a category plus a term.
- **D23** (step 04, plan 30) Livestreams store `live: true` when a `live_item` row exists. The time window stays in the existing upcoming-live query. The index does not store start or end. Alternative: store the window on the document.
- **D24** (step 04, plans 30 and 32) Unlisted playlists are not indexed. The browse list is Public only. A new private playlist, including the default likes playlist, does not call the engine. Alternative: index them and filter at query time.
- **D25** (step 04, plans 30 and 34) Users are display name only. Username, email, and bio are not stored. Alternative: index more profile fields.
- **D26** (step 04, plans 30 and 33) People use `display_name` on the document and the existing public-credit rule for inclusion. `name_key` stays on the column-match path. Alternative: index `name_key` as the document text.
- **D27** (step 04, plan 30) A listener hiding a show does not remove it from the shared index. `stats_channel_hidden` is per listener. Alternative: drop a hidden show from the shared index.
- **D28** (step 04, plan 30) Apply-time reads use the primary. Reconcile uses the read source. Alternative: both use the read source.

### Step 05 — plans 40 and 44

- **D29** (step 05, plan 40, used by 41–45) Engine order ignores the chip's Recent/Top/range. Hits stay in index order (exactness, then indexed popularity). Alternative: re-sort those rows by the chip sort.
- **D30** (step 05, plan 40) The column match does not add a new prefix rank. It is one case-insensitive substring, then the list's existing order. People keep the prefix rank they already have. Alternative: a prefix rank on every column list.
- **D31** (step 05, plan 44) A non-empty playlist tag skips the engine. Title and tag are both database predicates. Alternative: search, then drop hits that lack the tag.
- **D32** (step 05, plan 40) A short engine page is not filled with a second search. `meta.count` stays the engine total. Alternative: another search to fill the page.
- **D33** (step 05, plan 40) The people engine term is the trimmed display name, including when `personNameKey` would be null. If the engine is not used, that term still returns no rows. Alternative: skip the engine whenever the name key is null.
- **D34** (step 05, plan 40) `q` longer than 2000 characters is a 400. The shared helper then keeps 200 (D7). Alternative: truncate any length and never return 400.

### Step 06 — plan 50

- **D35** (step 06, plan 50) The directory request waits 450ms after typing stops. Clearing the field applies immediately. Alternative: a request on every keystroke, which People does today.
- **D36** (step 06, plan 50) A new term sets the list back to page 1. Alternative: keep the current page.
- **D37** (step 06, plan 50) While a term is set, that list's session page cache is cleared, so Back does not show filtered rows under an empty field. Alternative: restore those rows, or restore the term with them.
- **D38** (step 06, plan 50) Search Global uses the text in the input immediately and does not wait for the directory debounce. Alternative: wait for the same debounce.
- **D39** (step 06, plan 50) The playlist check for whether any music playlists exist does not receive `q`. Alternative: send the same term on that check.

### Step 07 — plan 60

- **D40** (step 07, plan 60) The term clears when the selected chip changes, and when Home opens Browse on a different chip. It stays when the same chip is tapped again, and when the category list opens or closes without a choice. Choosing a category is R30. Website Browse remounts the page client on chip change, so that surface also drops the term. The two surfaces match on chip change.
