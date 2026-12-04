# Logged-in navigation speed — copy-pasta prompts

Issue: https://github.com/podverse/podverse/issues/534

## How to use

Phases are sequential. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one heading run at the same time; their files are disjoint. Fast stays off.

Select the **Cursor model** and **Reasoning** in the Cursor UI before pasting a prompt. The lines
above each fence are that selection. They are not part of the paste.

**Run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run logged-in-navigation-speed`

That starts plan-runner with `--parallel`. It stops at the first blocker.

Every prompt in this set shares a phase with another prompt, so none of them writes
`release-notes/scratchpad.md`. Each puts its plan's entry in its final message under
`Release notes entry`. Close runs alone and appends them.

## Models

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Opus 5.5 | high | Session and auth correctness that every web page builds on |
| 13 | Cursor Grok 4.7 | extra high | Root layout ordering with terms, session-ended, and queue outputs |
| 20 | Cursor Grok 4.7 | extra high | Account settings repair on every authenticated request |
| 21 | Cursor Grok 4.7 | high | `/auth/me` relation queries, same response shape |
| 30 | Cursor Grok 4.7 | extra high | Mobile public-read contract other mobile prompts use |
| 11 | Cursor Grok 4.7 | medium | Helper swap at known call sites |
| 12 | Cursor Grok 4.7 | high | Parallel fetches on three detail pages and a new spec |
| 31 | Cursor Grok 4.7 | high | Podcast screen wrapper swaps and dependency lists |
| 32 | Cursor Grok 4.7 | high | Album and artist screen wrapper swaps |
| 34 | Cursor Grok 4.7 | extra high | Foreground token refresh, AppState lifecycle |
| 35 | Cursor Grok 4.7 | high | Episode and track screen wrapper swaps |
| 40 | Cursor Grok 4.7 | high | Subscribed first paint and filter narrowing |
| 33 | Cursor Grok 4.7 | extra high | Stored-first episode list state sequencing |
| 50 | Cursor Grok 4.7 | medium | Guidance rule and web skill edits |
| Close | Cursor Grok 4.7 | low | Scratchpad, archive, and verification |

## Phase 1 — Session helper, layout, `/auth/me`, mobile contract

10, 13, 20, 21, and 30 run together. Runs after none.

- 10 owns `apps/web/src/utils/auth/ssrAuth.ts` and its test, and the my-profile and profile
  pages and their tests.
- 13 owns `apps/web/src/app/layout.tsx`.
- 20 owns `packages/orm/src/services/account/account.ts`, `accountNotificationPreference.ts`,
  their tests, and `apps/api/src/test/account-settings-repair.integration.test.ts`.
- 21 owns `apps/api/src/controllers/account/account.ts`, `apps/api/src/test/auth.test.ts`, and
  `apps/api/src/test/auth-me-relations.integration.test.ts`.
- 30 owns `apps/mobile/src/auth/authRequestWithRefresh.ts`, `apps/mobile/src/auth/index.ts`, the
  Browse files in that plan, and `.cursor/rules/mobile-auth-refresh-terminates.mdc`.

- [x] **10 — SSR session once per request**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/10-ssr-session-once-per-request.md

Prompts 13, 20, 21, and 30 run at the same time. Edit only this plan's Files. Do not edit apps/web/src/app/layout.tsx, apps/web/src/lib/seo/fetchers.ts, the podcast, album, or artist pages, apps/api, packages/orm, apps/mobile, or .cursor.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **13 — Root layout parallel calls**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/13-root-layout-parallel-calls.md

Prompts 10, 20, 21, and 30 run at the same time. Edit only apps/web/src/app/layout.tsx. Do not edit apps/web/src/utils/auth/ssrAuth.ts; prompt 10 owns it. Use getSSRAuthState and its return fields as they exist today; they keep the same names after plan 10.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **20 — Account get skips a complete repair**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/20-account-get-skip-complete-repair.md

Prompts 10, 13, 21, and 30 run at the same time. Edit only this plan's Files. Do not edit apps/api/src/controllers/account/account.ts or apps/api/src/test/auth.test.ts; prompt 21 owns them. Do not edit apps/web or apps/mobile.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **21 — `/auth/me` relation queries**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/21-auth-me-relation-queries.md

Prompts 10, 13, 20, and 30 run at the same time. Edit only this plan's Files. Do not edit packages/orm; prompt 20 owns the account service. Keep the /auth/me response shape and status codes unchanged. Do not edit apps/web or apps/mobile.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **30 — Mobile public-read contract and Browse**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/30-mobile-public-reads-contract-and-browse.md

Prompts 10, 13, 20, and 21 run at the same time. Edit only this plan's Files. Do not edit apps/mobile/src/auth/AuthProvider.tsx or authRequestWithRefresh.test.ts; prompt 34 edits them in the next phase. Do not edit the podcast, album, artist, episode, or track screens. Do not edit apps/web, apps/api, packages, or any .cursor file other than .cursor/rules/mobile-auth-refresh-terminates.mdc.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 2 — Web callers and detail pages, mobile screens, Subscribed paint

11, 12, 31, 32, 34, 35, and 40 run together. 11 and 12 run after 10. 31, 32, 34, and 35 run
after 30. 40 runs after 10, because the Subscribed list reads the session state plan 10 sets.

- 11 owns `apps/web/src/lib/seo/fetchers.ts`, `permanentRedirectIfMerged.ts`, the person and
  takedown-notice pages, and the two embed modules.
- 12 owns the podcast, album, and artist pages, `apps/web/e2e/podcast-signed-in-navigation.spec.ts`,
  and `makefiles/local/e2e-spec-order-web.txt`.
- 31 owns `PodcastDetailScreen.tsx`, `PodcastSettingsScreen.tsx`, `usePodcastSectionRows.ts`, and
  `PodcastEpisodesSection.tsx`.
- 32 owns `AlbumDetailScreen.tsx` and `ArtistDetailScreen.tsx`.
- 34 owns `apps/mobile/src/auth/AuthProvider.tsx`, `authRequestWithRefresh.ts`, and
  `authRequestWithRefresh.test.ts`.
- 35 owns `EpisodeDetailScreen.tsx`, `TrackDetailScreen.tsx`, and `useEpisodeSectionPanes.ts`.
- 40 owns `apps/web/src/utils/subscribed/subscribedListPaint.ts` and its test, the six
  `_media-lists/*/*PageList.tsx` files in that plan, and `podcastsFilter.test.ts`.

- [x] **11 — Content fetches skip the session check**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/logged-in-navigation-speed/11-content-fetches-skip-session-check.md

Prompts 12, 31, 32, 34, 35, and 40 run at the same time. Edit only this plan's Files. Plan 10 already changed apps/web/src/utils/auth/ssrAuth.ts; use it, do not edit it. Do not edit the podcast, album, or artist pages, apps/web/src/app/_media-lists, or apps/web/e2e.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **12 — Channel detail pages parallel fetch**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/12-channel-detail-pages-parallel-fetch.md

Prompts 11, 31, 32, 34, 35, and 40 run at the same time. Edit only this plan's Files. Plan 10 already changed apps/web/src/utils/auth/ssrAuth.ts; use it, do not edit it. Do not edit apps/web/src/lib/seo/fetchers.ts (prompt 11) or apps/web/src/app/_media-lists (prompt 40). Do not add loading.tsx files. In makefiles/local/e2e-spec-order-web.txt, insert the one new line only; do not reorder the file.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **31 — Mobile podcast screen public reads**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/31-mobile-podcast-screen-public-reads.md

Prompts 11, 12, 32, 34, 35, and 40 run at the same time. Edit only this plan's Files. Plan 30 already added requestWithoutMobileAuth; import it, do not edit apps/mobile/src/auth. Prompt 33 edits PodcastEpisodesSection.tsx in the next phase; make only this plan's edits there.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **32 — Mobile album and artist public reads**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/32-mobile-album-artist-public-reads.md

Prompts 11, 12, 31, 34, 35, and 40 run at the same time. Edit only AlbumDetailScreen.tsx and ArtistDetailScreen.tsx. Plan 30 already added requestWithoutMobileAuth; import it, do not edit apps/mobile/src/auth.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **34 — Mobile prime refresh on foreground**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/34-mobile-prime-refresh-on-foreground.md

Prompts 11, 12, 31, 32, 35, and 40 run at the same time. Edit only this plan's Files. Plan 30 already edited apps/mobile/src/auth/authRequestWithRefresh.ts and added requestWithoutMobileAuth; keep its edits and change only the doc comments and code this plan names. Do not edit apps/mobile/src/auth/index.ts, any screen, or apps/mobile/src/sync.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **35 — Mobile episode and track detail public reads**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/35-mobile-episode-track-detail-public-reads.md

Prompts 11, 12, 31, 32, 34, and 40 run at the same time. Edit only this plan's Files. Plan 30 already added requestWithoutMobileAuth; import it, do not edit apps/mobile/src/auth. Do not edit ClipDetailScreen.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **40 — Subscribed rows first paint**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/40-subscribed-rows-first-paint.md

Prompts 11, 12, 31, 32, 34, and 35 run at the same time. Edit only this plan's Files. Do not edit apps/web/src/app/_media-lists/mediaListSsr.ts, podcastsFilter.ts, apps/web/src/i18n/request.ts, apps/web/src/utils/auth, the podcast, album, or artist pages, or apps/web/e2e. Do not add loading.tsx files.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan. Issue 536 is out of scope.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 3 — Stored-first episodes and web guidance

33 and 50 run together. 33 runs after 31. 50 runs after 10, 11, 12, and 13.

- 33 owns `apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx`.
- 50 owns `.cursor/rules/web-ssr-session-and-parallel-fetch.mdc`, `.cursor/rules/rule-index.mdc`,
  and the four `.cursor/skills/web/` files in that plan.

- [x] **33 — Mobile podcast episodes stored first**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/logged-in-navigation-speed/33-mobile-podcast-episodes-stored-first.md

Prompt 50 runs at the same time. Edit only apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx. Plan 31 already edited that file; keep its edits and add this plan's. Do not edit PodcastDetailScreen.tsx, usePodcastSectionRows.ts, or apps/mobile/src/auth.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 534 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 534 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **50 — Web SSR fetch guidance**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/logged-in-navigation-speed/50-web-ssr-fetch-guidance.md

Prompt 33 runs at the same time. Edit only this plan's Files. Describe the helpers as plans 10–13 left them in apps/web; read those files, do not edit them. Do not edit 00-REPORT.md, .cursor/rules/mobile-auth-refresh-terminates.mdc, or anything under llm-guidance/. Do not browse alpha.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 534 is recorded on the plan. This plan edits guidance only. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. Close archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 4 — Archive

Close runs alone, after 33 and 50. It appends the scratchpad entries the parallel prompts left in
their final messages, moves the set, and carries the cumulative verification.

- [x] **Close — Archive the set**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** low

```
Read and execute .llm/plans/active/logged-in-navigation-speed/00-EXECUTION-ORDER.md

You are the last prompt. That file is the phase order. Do not change product source, tests, or guidance. The only product file you may edit is release-notes/scratchpad.md, and only by appending entries that are missing.

Every earlier prompt shared a phase, so none wrote the scratchpad. Read their final messages in .artifacts/plan-runner/logged-in-navigation-speed/ (10.md, 13.md, 20.md, 21.md, 30.md, 11.md, 12.md, 31.md, 32.md, 34.md, 35.md, 40.md, and 33.md). Append each Release notes entry that is real text, in that order. Skip an entry that is none. Skip a heading that is already in the scratchpad. When a final message has no entry, append that plan's release scratchpad section. 50 has none.

Expected headings:

- Web pages check the session once per request (plan 10)
- Web full page loads start their account, queue, and category calls together (plan 13)
- Authenticated API requests skip the account settings repair when nothing is missing (plan 20)
- `/auth/me` answers faster for accounts with many follows (plan 21)
- Mobile Browse no longer waits on a token refresh for public lists (plan 30)
- Web detail pages load their content without waiting on the session (plan 11)
- Podcast, album, and artist pages open as fast signed in as signed out (plan 12)
- Mobile podcast screen loads without waiting on a token refresh (plan 31)
- Mobile album and artist screens load without waiting on a token refresh (plan 32)
- Mobile refreshes a due sign-in token as soon as the app resumes (plan 34)
- Mobile episode and track screens load without waiting on a token refresh (plan 35)
- Subscribed lists paint server rows immediately (plan 40)
- Mobile podcast episodes show stored rows right away (plan 33)

Do not edit an entry that is already there. Do not run tests, lint, or the report commands. Do not commit or push. Do not run gh. Do not post a comment and do not close issue 534.

After the scratchpad is updated, move the whole set:

mv .llm/plans/active/logged-in-navigation-speed .llm/plans/completed/

Do not tick checkboxes. The runner ticks them after you finish.

End your response with the cumulative verification for the whole set. Assume no earlier prompt was tested. Two fenced bash blocks, and the blocks must parse in fish. Do not use a heredoc, a VAR=value prefix, or double brackets. Do not put leave-running Metro or API commands in either block.

Above the first block, say it is the Root tab. The commands are:

npm run build:packages
npm run lint
npm run type-check:mobile
node scripts/ci/run-workspaces.mjs --script test --workspaces packages/orm apps/web
npm --prefix apps/mobile run test
make test_deps
npm run test:e2e:api
make e2e_test_web_report_spec SPEC=e2e/podcast-signed-in-navigation.spec.ts,e2e/podcast-podroll-stubs.spec.ts,e2e/artist-page-albums-and-tracks.spec.ts,e2e/podcasts-subscribed-filter.spec.ts,e2e/podcasts-unseen-badges.spec.ts,e2e/media-list-chips.spec.ts,e2e/channel-merge-redirect.spec.ts,e2e/person-detail.spec.ts,e2e/embed-routes.spec.ts,e2e/seo-profile-sharable-status.spec.ts,e2e/profile-content-chips.spec.ts,e2e/web-session-ended-notice.spec.ts,e2e/web-session-renewal.spec.ts,e2e/terms-version-acceptance.spec.ts,e2e/navbar-chrome.spec.ts,e2e/queues-history-layout.spec.ts,e2e/media-player-podcast-resume.spec.ts,e2e/smoke.spec.ts
open .artifacts/e2e-reports/latest/index.html

Above the second block, say it is the Mobile Maestro tab. Say these flows are API-backed, so Mobile E2E Metro, Mobile E2E API, Mobile E2E iOS, and Mobile E2E Android must already be up, and Mobile Metro must be stopped first. Point at apps/mobile/e2e/HOW-TO-RUN.md. The commands are:

npm run mobile:e2e:test -- browse,podcast-episode,show-notes,album,artist,track,offline-mode
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/ios-phone/index.html
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html

After the blocks, say in one sentence that once the branch reaches alpha, the operator re-runs the timing snippet in .llm/plans/completed/logged-in-navigation-speed/00-REPORT.md and the /auth/me console timing in that folder's plan 21 § Measurement on a real account, and compares against the logged-in baseline (Browse to podcast 1,408–1,870 ms; /auth/me median 137–212 ms).
```
