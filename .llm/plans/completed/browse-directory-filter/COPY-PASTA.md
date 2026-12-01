# Browse directory filter — copy-pasta prompts

Issue: https://github.com/podverse/podverse/issues/474

## How to use

Phases are sequential. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one heading run at the same time. Fast stays off.

Select the **Cursor model** and **Reasoning** in the Cursor UI before pasting a prompt. The lines
above each fence are that selection. They are not part of the paste.

**Optional — one chat runs the whole set:** paste
`Orchestrate .llm/plans/active/browse-directory-filter/ with .cursor/prompts/plan-orchestrator.md.`
(Cursor Grok 4.7 · medium). It stops at the first blocker. Use the prompts below instead when
you want to read each result before the next prompt starts.

**Optional — run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run browse-directory-filter`

That starts plan-runner with `--parallel`. It stops at the first blocker.

## Models

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Cursor Grok 4.7 | extra high | Shared filter contract later prompts transcribe |
| 20 | Cursor Grok 4.7 | extra high | Engine process, secrets, and infra |
| 21 | Cursor Grok 4.7 | extra high | Swappable client and the startup trio |
| 30 | Cursor Grok 4.7 | extra high | Index, privacy removal, and retry |
| 31 | Cursor Grok 4.7 | extra high | Feed, item, and clip write hooks |
| 32 | Cursor Grok 4.7 | extra high | Playlist write hooks |
| 34 | Cursor Grok 4.7 | extra high | Account write hooks |
| 40 | Cursor Grok 4.7 | extra high | Query boundary and the people list |
| 33 | Cursor Grok 4.7 | extra high | Person notes after the feed flush |
| 41 | Cursor Grok 4.7 | extra high | Channel lists |
| 42 | Cursor Grok 4.7 | extra high | Item and livestream lists |
| 43 | Cursor Grok 4.7 | extra high | Clip lists |
| 44 | Cursor Grok 4.7 | extra high | Playlist lists |
| 45 | Cursor Grok 4.7 | extra high | Account lists |
| 50 | Cursor Grok 4.7 | high | Website Browse wiring |
| 60 | Cursor Grok 4.7 | high | Mobile Browse wiring |
| Close | Cursor Grok 4.7 | low | Archive, scratchpad, and verification |

## Phase 1 — Contract and engine

10, 20, and 21 run together. 10 owns the helper and the catalog files. 20 owns the engine process. 21 owns the client and the app env. None of them edits `release-notes/scratchpad.md`.

- [x] **10 — Browse filter contract**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/10-browse-directory-filter-contract.md

Prompts 20 and 21 run at the same time. Edit only this plan's Files. Do not edit infra, apps, packages/directory-filter-engine, the root package.json, or package-lock.json.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **20 — Directory filter engine host**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/20-directory-filter-engine-host.md

Prompts 10 and 21 run at the same time. Edit only this plan's Files. Do not edit packages, apps, i18n catalogs, the root package.json, or infra/k8s/base/api, workers, cron, or ops.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **21 — Directory filter engine client**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/21-directory-filter-engine-client.md

Prompts 10 and 20 run at the same time. Edit only this plan's Files. Do not edit the directory-filter Docker compose, the directory-filter Kubernetes process manifests, makefiles, scripts/local-env, i18n catalogs, or packages/helpers. Do not add DIRECTORY_FILTER_ENGINE or DIRECTORY_FILTER_URL to the alpha api.env or workers.env overlays.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 2 — Directory index

30 runs alone, after 10 and 21. It keeps plan 21's edits on the shared package files.

- [x] **30 — Directory filter index**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/30-directory-filter-index.md

You run alone in this phase. Plan 21 already edited the root package.json, package-lock.json, the API and workers package files, Dockerfiles, src/index.ts, and the build-order docs. Keep those edits and add this plan's.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 3 — Index hooks and query switch

31, 32, 34, and 40 run together, after 30. 40 owns openapi.yml in this phase and adds the shared parameter only. 31, 32, and 34 do not have a scratchpad entry.

- [x] **31 — Feed index hooks**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/31-directory-filter-feed-hooks.md

Prompts 32, 34, and 40 run at the same time. Edit only this plan's Files. Do not edit playlist.ts, account.ts, accountProfile.ts, person.ts, apps/api/openapi.yml, querySchemas.ts, queryParams.ts, or the directory filter query module.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **32 — Playlist index hooks**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/32-directory-filter-playlist-hooks.md

Prompts 31, 34, and 40 run at the same time. Edit only this plan's Files. Do not edit feed, channel, item, clip, account, or person services, apps/api/openapi.yml, querySchemas.ts, queryParams.ts, or the directory filter query module.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **34 — Account index hooks**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/34-directory-filter-account-hooks.md

Prompts 31, 32, and 40 run at the same time. Edit only this plan's Files. Do not edit feed, channel, item, clip, playlist, or person services, apps/api/openapi.yml, querySchemas.ts, queryParams.ts, or the directory filter query module.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **40 — Directory filter query**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/40-directory-filter-query.md

Prompts 31, 32, and 34 run at the same time. Edit only this plan's Files. Do not edit feed.ts, feedPolicy.ts, applyChannelMerge.ts, channel.ts, item.ts, liveItem.ts, clip.ts, playlist.ts, account.ts, accountProfile.ts, or packages/parser/src/lib/rss/parser.ts.

You own apps/api/openapi.yml in this phase. Add the shared parameter only. Do not add per-route refs.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 4 — Person notes and channel lists

33 and 41 run together. 33 runs after 31. 41 runs after 31 and 40. 41 owns openapi.yml in this phase.

- [x] **33 — Person index hooks**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/33-directory-filter-person-hooks.md

Prompt 41 runs at the same time. Edit only personCreditSync.ts and apps/api/src/test/directory-filter-person-index.integration.test.ts. Do not edit person.ts or apps/api/openapi.yml.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **41 — Channel directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/41-directory-filter-channels.md

Prompt 33 runs at the same time. Edit only this plan's Files. Do not edit personCreditSync.ts.

channel.ts already has plan 31's notes. Edit the list method only. Do not remove a note or a flush call.

You own apps/api/openapi.yml in this phase. Add only this plan's operations. Do not rewrite the file.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 5 — Item lists

42 runs alone. It shares openapi.yml with the other list plans, so it does not run beside them.

- [x] **42 — Item directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/42-directory-filter-items.md

You run alone in this phase. item.ts already has plan 31's notes. Do not remove a note or a flush call.

apps/api/openapi.yml already has DirectoryFilterQuery and earlier refs. Add only this plan's operations. Do not rewrite the file.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 6 — Clip lists

43 runs alone.

- [x] **43 — Clip directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/43-directory-filter-clips.md

You run alone in this phase. clip.ts already has plan 31's notes. Do not remove a note or a flush call.

apps/api/openapi.yml already has DirectoryFilterQuery and earlier refs. Add only this plan's operations. Do not rewrite the file.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 7 — Playlist lists

44 runs alone. It also extends the query schema plan 40 added.

- [x] **44 — Playlist directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/44-directory-filter-playlists.md

You run alone in this phase. playlist.ts already has plan 32's notes. Do not remove a note or a flush call.

querySchemas.ts already has the term schema from plan 40. Extend it. Do not replace it.

apps/api/openapi.yml already has DirectoryFilterQuery and earlier refs. Add only this plan's operations. Do not rewrite the file.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 8 — Account lists

45 runs alone. It also keeps the query params plan 40 added.

- [x] **45 — Account directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/browse-directory-filter/45-directory-filter-accounts.md

You run alone in this phase. account.ts already has plan 34's notes. Do not remove a note or a flush call.

queryParams.ts already has the q fields plan 40 added. Keep them.

apps/api/openapi.yml already has DirectoryFilterQuery and earlier refs. Add only this plan's operations. Do not rewrite the file.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 9 — Website and mobile Browse

50 and 60 run together, after 41, 42, 43, 44, and 45. 50 owns website files. 60 owns mobile files. Neither edits the catalog or the helper.

- [x] **50 — Website Browse directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/browse-directory-filter/50-website-browse-directory-filter.md

Prompt 60 runs at the same time. Edit only this plan's Files. Do not edit apps/mobile, i18n catalogs, packages/helpers, packages/helpers-requests, the API, or the ORM.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **60 — Mobile Browse directory filter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/browse-directory-filter/60-mobile-browse-directory-filter.md

Prompt 50 runs at the same time. Edit only this plan's Files. Do not edit apps/web, i18n catalogs, packages/helpers, packages/helpers-requests, the API, or the ORM.

Do not edit release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 474 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 10 — Archive

Close runs alone. It appends scratchpad entries that parallel prompts left in their final messages, then moves the set.

- [x] **Close — Archive the set**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** low

```
Read and execute .llm/plans/active/browse-directory-filter/00-EXECUTION-ORDER.md

You are the last prompt. That file is the phase order. Do not change product source, tests, or guidance. The only product file you may edit is release-notes/scratchpad.md, and only by appending entries that are missing.

Earlier prompts that shared a phase did not write the scratchpad. Read their final messages in .artifacts/plan-runner/browse-directory-filter/ (20.md, 21.md, 40.md, 41.md, 50.md, and 60.md). Append each Release notes entry that is real text. Skip an entry that is none. Skip a heading that is already in the scratchpad.

These prompts ran alone and should already have appended their own entries: 30, 42, 43, 44, and 45. If one of these headings is missing, append that plan's release scratchpad section:

- Directory filter engine process (plan 20)
- Directory filter engine switch (plan 21)
- Directory filter index (plan 30)
- Directory filter on people (plan 40)
- Directory filter on podcasts, artists, and albums (plan 41)
- Directory filter on episodes, tracks, and livestreams (plan 42)
- Directory filter on clips (plan 43)
- Directory filter on playlists (plan 44)
- Directory filter on users (plan 45)
- Browse directory filter on the website (plan 50)
- Mobile Browse directory filter (plan 60)

Do not edit an entry that is already there. Do not run tests, lint, or the report commands. Do not commit or push. Do not run gh. Do not post a comment and do not close issue 474.

After the scratchpad is updated, move the whole set:

mv .llm/plans/active/browse-directory-filter .llm/plans/completed/

Do not tick checkboxes. The runner ticks them after you finish.

End your response with the cumulative verification for the whole set. Assume no earlier prompt was tested. Two fenced bash blocks, and the blocks must parse in fish. Do not use a heredoc, a VAR=value prefix, or double brackets. Do not put leave-running Metro or API commands in either block.

Above the first block, say it is the Root tab. The commands are:

npm install
npm run build:packages
npm run lint
node scripts/ci/run-workspaces.mjs --script test --workspaces packages/helpers packages/directory-filter-engine packages/directory-filter-index packages/orm packages/helpers-requests apps/workers apps/web
make test_deps
npm run test -w apps/api
npm --prefix apps/mobile run test
make e2e_test_web_report_spec SPEC=e2e/browse-directory-search.spec.ts
open .artifacts/e2e-reports/latest/index.html

Above the second block, say it is the Mobile Maestro tab. Say that browse is API-backed, so Mobile E2E Metro, Mobile E2E API, Mobile E2E iOS, and Mobile E2E Android must already be up, and Mobile Metro must be stopped first. Point at apps/mobile/e2e/HOW-TO-RUN.md. The commands are:

npm run mobile:e2e:test -- browse
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/ios-phone/index.html
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html
```
