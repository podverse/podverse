# Pre-beta code tidy

The request's sweep sentence is "full sweep-through of the repo and look for cleanup opportunities."
The operator limited the sweep to the whole monorepo, including mobile, infra, and tools, still
only when a copy is the same contract. Documentation cleanup is `pre-beta-docs-essential`. This
set does not plan it.

The ledger splits "making things drier and applying good standardized practices and improving
shareability of duplicate code" into one row of each kind per area. Area letters skip R so a
ledger id is never also an area name.

An area writes a plan only when § Rules every plan follows is met. A row with no qualifying
change stays in the code as it is. Close records that row as `Plan: none (left as is)` from the
area step's final message. That is not a missing plan.

## Requirement ledger

- **R1** (area A) "making things drier" — Plan: none (left as is)
- **R2** (area A) "applying good standardized practices" — Plan: none (left as is)
- **R3** (area A) "improving shareability of duplicate code" — Plan: none (left as is)
- **R4** (area B) "making things drier" — Plan: 20, 21, 22, 23, 24, 25, 26, 27
- **R5** (area B) "applying good standardized practices" — Plan: 20, 21, 22, 23, 24, 25, 26, 27
- **R6** (area B) "improving shareability of duplicate code" — Plan: 20, 21, 22, 23, 24, 25, 26, 27
- **R7** (area C) "making things drier" — Plan: 30, 31, 32, 33
- **R8** (area C) "applying good standardized practices" — Plan: 30, 31, 32, 33
- **R9** (area C) "improving shareability of duplicate code" — Plan: 30, 31, 32, 33
- **R10** (area D) "making things drier" — Plan: none (left as is)
- **R11** (area D) "applying good standardized practices" — Plan: none (left as is)
- **R12** (area D) "improving shareability of duplicate code" — Plan: none (left as is)
- **R13** (area E) "making things drier" — Plan: 50, 51
- **R14** (area E) "applying good standardized practices" — Plan: 50, 51
- **R15** (area E) "improving shareability of duplicate code" — Plan: 50, 51
- **R16** (area F) "making things drier" — Plan: 60, 61
- **R17** (area F) "applying good standardized practices" — Plan: 60, 61
- **R18** (area F) "improving shareability of duplicate code" — Plan: 60, 61
- **R19** (area G) "making things drier" — Plan: 70, 71
- **R20** (area G) "applying good standardized practices" — Plan: 70, 71
- **R21** (area G) "improving shareability of duplicate code" — Plan: 70, 71
- **R22** (area H) "making things drier" — Plan: 80, 81
- **R23** (area H) "applying good standardized practices" — Plan: 80, 81
- **R24** (area H) "improving shareability of duplicate code" — Plan: 80, 81
- **R25** (area I) "making things drier" — Plan: none (left as is)
- **R26** (area I) "applying good standardized practices" — Plan: none (left as is)
- **R27** (area I) "improving shareability of duplicate code" — Plan: none (left as is)
- **R28** (area J) "making things drier" — Plan: 100
- **R29** (area J) "applying good standardized practices" — Plan: 100
- **R30** (area J) "improving shareability of duplicate code" — Plan: 100
- **R31** (area K) "making things drier" — Plan: none (left as is)
- **R32** (area K) "applying good standardized practices" — Plan: none (left as is)
- **R33** (area K) "improving shareability of duplicate code" — Plan: none (left as is)
- **R34** (area L) "making things drier" — Plan: 120, 121, 122, 123
- **R35** (area L) "applying good standardized practices" — Plan: 120, 121, 122, 123
- **R36** (area L) "improving shareability of duplicate code" — Plan: 120, 121, 122, 123
- **R37** (area M) "making things drier" — Plan: 130
- **R38** (area M) "applying good standardized practices" — Plan: 130
- **R39** (area M) "improving shareability of duplicate code" — Plan: 130
- **R40** (area N) "making things drier" — Plan: 140
- **R41** (area N) "applying good standardized practices" — Plan: 140
- **R42** (area N) "improving shareability of duplicate code" — Plan: 140
- **R43** (area O) "making things drier" — Plan: 150, 151, 152
- **R44** (area O) "applying good standardized practices" — Plan: 150, 151, 152
- **R45** (area O) "improving shareability of duplicate code" — Plan: 150, 151, 152
- **R46** (area P) "making things drier" — Plan: 160, 161, 162, 163, 164, 165
- **R47** (area P) "applying good standardized practices" — Plan: 160, 161, 162, 163, 164, 165
- **R48** (area P) "improving shareability of duplicate code" — Plan: 160, 161, 162, 163, 164, 165
- **R49** (area Q) "making things drier" — Plan: 170, 171, 172, 173
- **R50** (area Q) "applying good standardized practices" — Plan: 170, 171, 172, 173
- **R51** (area Q) "improving shareability of duplicate code" — Plan: 170, 171, 172, 173
- **R52** (area S) "If creating a new module or modules makes sense, you are allowed to do so in this process, but only if it truly makes sense and seems important in your opinion." — Plan: 180, 181
- **R53** (not this set) "minimize documentation to only what is most essential" — Plan: pre-beta-docs-essential
- **R54** (not this set) "organize documentation to be as essential and simple and operator friendly as we can make it" — Plan: pre-beta-docs-essential
- **R55** (not this set) "We are comfortable with URLs to documentation changing as we have never gone to beta yet for a public release" — Plan: pre-beta-docs-essential

## Rules every plan follows

Write an implementation plan only when every point below is true. Otherwise leave the code as it is.

- "The copies are the same contract, confirmed in the code." Similar names or similar screens are not enough. Web, management-web, and mobile often look alike and differ on purpose.
- "The change does not alter behavior. Routes, API requests and responses, env vars, persisted data, and migrations stay as they are." A tidy that needs one of those changes is outside this set.
- "An existing test already covers the behavior, or the same plan adds a characterization test before the move."
- "The win is a real one: the same bug would have to be fixed in more than one place, or a standard practice the repo already uses is sitting next to a one-off copy of that practice." "A change whose only gain is consistency of names, file layout, formatting, or comments is not a plan."
- "A new module is allowed when the shared contract is real and calling it removes a repeated mistake. Do not add a module for a single caller, a thin wrapper, or a future need."
- "One change per plan." One extraction, or one repeated pattern applied in the files that share it. A plan whose file list spans unrelated areas is two plans. Stay inside the area's plan number block.
- "Auth, billing, playback, and sync are in scope only when the duplication is in those files and the plan says why the move cannot change behavior. When that case is not obvious, do not plan the move."
- "If you think a practice is acceptable, you should just keep it as is, as we don't want to create noise." Avoid over-engineering.
- "the whole monorepo, including mobile, infra, and tools, still only when a copy is the same contract."
- Do not edit `docs/` or `.cursor/`. Do not reorganize documentation.
- Lower tiers cannot depend on higher. A new module lands in a tier its callers are allowed to import. `apps/mobile` is outside the root npm workspaces.
- This tidy does not get a GitHub issue. `## Issue` is `none` unless the change stops being behavior-preserving, in which case it does not belong in this set.
- "if you identify issues that seem outside of the scope of the cleanup task you are doing, but you would strongly recommend we address those issues, then you should, during the process, create GitHub issues for that work." Search open issues first. Create one only when you strongly recommend it, you read the code the claim depends on, and no open issue already covers it. Follow `.cursor/skills/github/SKILL.md` § Creating and updating issues. Do not file an issue for style, for this tidy, or for a change you are unsure about.

Every plan's implementation line is `Cursor Grok 4.7`. Opus 5.5 and Codex 5.3 stay unused. Pick that plan's reasoning from `.cursor/rules/copy-pasta-recommend-model.mdc`: extra high for auth, billing, playback, sync, a DTO or stored shape, ORM query behavior, or startup env checks; high for other pattern-following extractions; medium only for a mechanical import switch in one or two files with no behavior judgment left.

## Areas

### Area A — HTTP, error, and rate-limit

- Rows: R1, R2, R3
- Starts from: `packages/http-request-core`, `packages/helpers-requests`, `packages/helpers-backend`, `packages/helpers-browser`, `packages/helpers/src/lib/error`, `packages/helpers/src/lib/rateLimit`, and `apps/web/src/utils/rateLimit`
- Depends on: none
- Shares files with: L must not edit `apps/web/src/utils/rateLimit`. S may edit a package file here only from a later note, with `## Runs after` a plan in 10–19
- Plan number block: 10–19
- Wave: 1
- Edit only those paths. Do not take auth, billing, playback, or sync.

### Area B — Startup and validation

- Rows: R4, R5, R6
- Starts from: `packages/helpers-validation`, `packages/helpers-config`, `apps/api/src/lib/startup/validation.ts`, `apps/management-api/src/lib/startup/validation.ts`, and `apps/workers/src/lib/startup/validation.ts`. Then search `apps/web` and `apps/management-web` config for that same env-check contract
- Depends on: none
- Shares files with: M and O must not edit the three `startup/validation.ts` files. S may edit a package file here only from a later note, with `## Runs after` a plan in 20–29
- Plan number block: 20–29
- Wave: 1
- Do not add, rename, or drop an env var. Do not change validation behavior.

### Area C — Helpers lib

- Rows: R7, R8, R9
- Starts from: `packages/helpers/src/lib`, excluding the folders `error`, `rateLimit`, `addByRSS`, `billing`, `queue`, and `mq`
- Depends on: none
- Shares files with: those six folders belong to A, F, and K. S may edit a file here only from a later note, with `## Runs after` a plan in 30–39
- Plan number block: 30–39
- Wave: 1
- Package files only. If a file in this tree is auth, billing, playback, or sync logic, plan it only when the move cannot change behavior and that is obvious. Otherwise leave it.

### Area D — DTO mappers

- Rows: R10, R11, R12
- Starts from: `packages/helpers/src/dtos` and `packages/helpers/src/managementAdminRoles`
- Depends on: none
- Shares files with: S must not change a DTO field. A later export note that needs a field change is out of this set
- Plan number block: 40–49
- Wave: 1
- Duplicate mapper functions only. Do not change a field, a serialized name, or a type that is an API or stored shape.

### Area E — Shared UI and management-web

- Rows: R13, R14, R15
- Starts from: `apps/management-web` source and `packages/ui`, then `packages/design-tokens`. Grep `apps/web` for a component that has the same contract as one of those
- Depends on: none
- Shares files with: E may edit an `apps/web` call site only to switch it to a component it already has, and must list that file. L and P skip files E's plans list. S may edit `packages/ui` or `packages/design-tokens` only from a later note, with `## Runs after` a plan in 50–59
- Plan number block: 50–59
- Wave: 1
- Do not edit `docs/`. Screen lookalikes are not a match.

### Area F — Add by RSS

- Rows: R16, R17, R18
- Starts from: `.cursor/skills/add-by-rss-parity-sync/SKILL.md` and `packages/helpers/src/lib/addByRSS`, then `apps/web/src/app/add-by-rss`, `apps/web/src/components/AddByRSS`, `apps/web/src/utils/addByRSS`, `apps/workers/src/lib/addByRSS`, and `apps/mobile/src/lib/addByRss`
- Depends on: none
- Shares files with: F may edit the web database twin only when the contract matches, and must list that file. L, P, O, and Q skip files F's plans list and do not edit the paths above. Mobile screens, playback, and sync stay out of F
- Plan number block: 60–69
- Wave: 1
- The non-Add-by-RSS web screen is the parity source unless the request says otherwise.

### Area G — ORM service helpers

- Rows: R19, R20, R21
- Starts from: `packages/orm/src/services` and `packages/orm/src/lib`
- Depends on: none
- Shares files with: none. Do not edit `packages/orm/src/entities` or migration SQL
- Plan number block: 70–79
- Wave: 1
- Same helper copied across services only. Do not change a query result, a filter, or a write.

### Area H — Parser stack

- Rows: R22, R23, R24
- Starts from: `packages/parser`, `packages/parser-mapping`, `apps/workers/src/lib/parser`, and `apps/workers/src/commands/parser`
- Depends on: none
- Shares files with: O must not edit those worker parser paths. S may edit a parser package file only from a later note, with `## Runs after` a plan in 80–89
- Plan number block: 80–89
- Wave: 1
- Do not change parse results.

### Area I — External service clients and small packages

- Rows: R25, R26, R27
- Starts from: `packages/external-services-*`, then `packages/observability`, `packages/integrations-web`, `packages/worker-commands`, `packages/extension-metrics-sdk`, `packages/management-api-requests`, and `packages/i18n-catalog`
- Depends on: none
- Shares files with: S may edit one of these packages only from a later note, with `## Runs after` a plan in 90–99
- Plan number block: 90–99
- Wave: 1
- Plan only when two of these share a contract. A thin client around one vendor is acceptable as it is.

### Area J — Infra, tools, and scripts

- Rows: R28, R29, R30
- Starts from: `scripts/`, `tools/`, and `infra/` code (shell, k8s, docker). Also `extensions/` and the `sidecar` trees under `apps/web` and `apps/management-web`
- Depends on: none
- Shares files with: none
- Plan number block: 100–109
- Wave: 1
- Do not edit `docs/` or `.cursor/`. Do not change an env var name, a manifest's deployed behavior, or a migration.

### Area K — Auth, billing, playback, and sync

- Rows: R31, R32, R33
- Starts from: `packages/billing`, `packages/playback-core`, `packages/v4v-helpers`, `packages/v4v-btc-ln`, `packages/v4v-metaboost`, `packages/notifications`, `packages/mq`, `packages/helpers/src/lib/billing`, `packages/helpers/src/lib/queue`, and `packages/helpers/src/lib/mq`. Grep apps and `apps/mobile/src/data`, `apps/mobile/src/sync`, and `apps/mobile/src/playback` for an obvious second copy of an exported function
- Depends on: none
- Shares files with: K may edit the app file that holds that obvious copy, and must list it. Later areas do not edit auth, billing, membership, playback, queue, or sync files, and they skip files K's plans list
- Plan number block: 110–119
- Wave: 1
- Default is leave the code as it is. Plan only when the copy is obvious and the plan says why the move cannot change behavior. File an issue only when you strongly recommend separate work.

### Area L — Web helpers and media lists

- Rows: R34, R35, R36
- Starts from: `apps/web/src/app/_media-lists`, `apps/web/src/utils/filters`, `apps/web/src/components/List`, `apps/web/src/components/MediaListChips`, `apps/web/src/components/Pagination`, then `apps/web/src/utils`, `apps/web/src/hooks`, `apps/web/src/lib`, and `apps/web/src/factories`
- Depends on: areas A, C, E, F, and K (steps 02, 04, 06, 07, 12)
- Shares files with: do not edit package paths, `apps/web/src/utils/rateLimit`, `apps/web/src/utils/addByRSS`, `apps/web/src/app/add-by-rss`, or `apps/web/src/components/AddByRSS`. Skip files steps 02, 06, 07, and 12 list. L may edit a call site outside this list when the definition lives here, and must list that file so area P skips it
- Plan number block: 120–129
- Wave: 2
- Skip files named for auth, membership, billing, value, mediaPlayer, playback, or queue. If a file you own is auth, billing, playback, or sync, leave it unless the move is obvious and cannot change behavior.

### Area M — API and management-api handlers

- Rows: R37, R38, R39
- Starts from: `apps/api/src/controllers/helpers` and `apps/management-api/src`, then the rest of `apps/api/src` outside the excluded trees
- Depends on: areas A, B, C, D, and K (steps 02, 03, 04, 05, 12)
- Shares files with: do not edit package paths, `lib/startup`, or auth, billing, membership, and account-playback files. Skip files steps 03 and 12 list
- Plan number block: 130–139
- Wave: 2
- Same handler helper only (pagination, id parsing, error mapping). Do not change a route, a status, or a response body.

### Area N — Mobile components

- Rows: R40, R41, R42
- Starts from: `apps/mobile/src/components`, skipping `components/player`
- Depends on: areas A, C, E, F, and K (steps 02, 04, 06, 07, 12)
- Shares files with: do not edit package paths, `apps/mobile/src/lib/addByRss`, or player, playback, auth, billing, and sync files. N may edit a screen import that is the call site of a component it merges, and must list that file so area Q skips it
- Plan number block: 140–149
- Wave: 2
- Same props contract only. A screen that looks like web is not a match.

### Area O — Workers remainder

- Rows: R43, R44, R45
- Starts from: `apps/workers/src/lib` outside parser, addByRSS, startup, billing, and notifications, then `apps/workers/src/commands` outside `commands/parser`
- Depends on: areas A, B, C, F, H, I, and K (steps 02, 03, 04, 07, 09, 10, 12)
- Shares files with: do not edit package paths or the worker paths H, F, B, and K own. Skip files those steps list
- Plan number block: 150–159
- Wave: 2
- Do not change job results, queue names, or schedules.

### Area P — Web components

- Rows: R46, R47, R48
- Starts from: `apps/web/src/components`, skipping `AddByRSS`, `List`, `MediaListChips`, `Pagination`, `MediaPlayer`, and `Auth`
- Depends on: areas E, F, K, and L (steps 06, 07, 12, 13)
- Shares files with: do not edit package paths or the component folders L and F own. Skip files steps 06, 07, 12, and 13 list
- Plan number block: 160–169
- Wave: 3
- Two web components with the same props contract, or a one-off copy of a component `packages/ui` already exports. Do not re-plan a switch area E already specified.

### Area Q — Mobile screens, hooks, and lib

- Rows: R49, R50, R51
- Starts from: `apps/mobile/src/lib` outside `addByRss`, playback, and queue, then `apps/mobile/src/hooks` and `apps/mobile/src/screens` outside player, v4v, auth, and notifications
- Depends on: areas A, C, E, F, K, and N (steps 02, 04, 06, 07, 12, 15)
- Shares files with: do not edit `apps/mobile/src/components`, `apps/mobile/src/lib/addByRss`, `apps/mobile/src/data`, `apps/mobile/src/sync`, `apps/mobile/src/playback`, or package paths. Skip files steps 07, 12, and 15 list
- Plan number block: 170–179
- Wave: 3
- Skip a hook that plays audio, syncs a queue, or checks auth. Same function contract only.

### Area S — Package exports named by later notes

- Rows: R52
- Starts from: the `## Notes for later prompts` sections of steps 02 through 18
- Depends on: areas L, M, N, O, P, and Q (steps 13, 14, 15, 16, 17, 18). Also read the wave 1 plan that owns a package file a note names (steps 02–12, plans 10–119)
- Shares files with: the only area that may edit a wave 1 package file after wave 1. `## Runs after` names that wave 1 block. Do not edit area K paths. Do not change a DTO field, a route, an env var, or a migration
- Plan number block: 180–189
- Wave: 4
- Write a plan only when a note names an export and § Rules every plan follows is met. If no note qualifies, R52 is left as is. Edit the package file and the app call site the note names, in one plan per export.

## Order

Wave 1 researches package trees and the few app paths that are the same contract and are named on that area. Those steps share no files.

Wave 2 researches app trees that can reuse wave 1 without editing package paths. A missing export is a note for area S, not a package edit.

Wave 3 researches web components and mobile screens after the helpers and mobile components plans exist, so a call site is not planned twice.

Wave 4 is area S. It lands an export a wave 2 or wave 3 note asked for, or it leaves R52 as it is.

Close leaves R53, R54, and R55 on `pre-beta-docs-essential`. They are not missing plans.

First review kept plan 100 (`100-runtime-config-sidecar-shell.md`). No second-pass rewrite.

## Coverage left with no separate area

These stay out of a free sweep. Area K still greps them for an obvious same-function copy.

- `docs/` and `.cursor/`
- `packages/orm` entities and SQL migrations
- Auth, billing, membership, playback, queue, and sync trees, except an obvious copy area K plans
- Mobile Add by RSS screens. They are not the web contract. `apps/mobile/src/lib/addByRss` is area F

## Decisions to review

Settled in the first review. Steps 02, 03, 04, 05, 06, 07, 08, 09, 10, 12, 13, 14, 15, 16, 17, 18, and 19: none.

- **Step 11** (area J, plan 100, `100-runtime-config-sidecar-shell.md`): **Kept.** Shared sidecar shell becomes `@podverse/runtime-config-sidecar`. The other option was to leave both `server.ts` files as they are. The HTTP listener, summary counts, startup exit, and custom-themes check are the same function in both files, so one bug would be fixed twice. `@podverse/helpers-config` is not the home for that listener. Plan 100 is unchanged.
