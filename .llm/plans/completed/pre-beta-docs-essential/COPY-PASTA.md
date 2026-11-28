# Essential documentation — copy-pasta

## Execution rules

Phases run in order. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one phase heading edit disjoint files, so they run at the same time.
No prompt edits `release-notes/scratchpad.md`. Every plan's release entry is none.
No prompt edits `packages/i18n-catalog/*/originals/`, `apps/api/openapi.yml`, an `apps/mobile/e2e/*.yaml` flow, `apps/mobile/vitest.config.ts`, or `apps/mobile/src/navigation/index.tsx`.

## How to use

1. Select the **Cursor model** and **Reasoning** shown on the prompt in the Cursor UI.
2. Run phase 1 to completion, then phase 2, then phase 3, then phase 4.
3. Prompts in one phase run at the same time.

**Optional — run the set unattended (Root tab):**

```bash
./scripts/abcplan/run.sh run pre-beta-docs-essential
```

That command passes `--parallel`. It runs every pending prompt under the first pending heading at once, and it stops at the first blocker.

## Models

| Phase | Prompts | Model | Reasoning | Why |
| --- | --- | --- | --- | --- |
| 1 | 55 | Cursor Grok 4.7 | high | Settled documentation edits. Files in this phase are disjoint. |
| 2 | 14 | Cursor Grok 4.7 | high | Each prompt cites a page a phase 1 plan saves. Files in this phase are disjoint. |
| 3 | 3 | Cursor Grok 4.7 | high | Follows a phase 2 edit. Plan 228 also follows plan 12 because both edit the GitOps page. |
| 4 | 1 (Close) | Cursor Grok 4.7 | low | Archive the set. No product files. |

**Optional — one chat runs the whole set:** paste `Orchestrate .llm/plans/active/pre-beta-docs-essential/ with .cursor/prompts/plan-orchestrator.md.` (Cursor Grok 4.7 · medium). It stops at the first blocker. Use the prompts below instead when you want to read each result before the next prompt starts.

## Phase 1 — Pages with no earlier plan (55 prompts)

Files each prompt owns are listed in the prompt and in `00-EXECUTION-ORDER.md`.

- [x] **10 — Publish, promote, and the Docker alpha host**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/10-publish-promote-pages.md

You own only these files:
- `docs/operations/deploy/PUBLISH.md`
- `docs/operations/deploy/PRODUCTION-RELEASE.md`
- `docs/operations/deploy/ALPHA-DEPLOYMENT.md`
- `docs/development/release/STAGING-MAIN-PROMOTION.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `10-publish-promote-pages.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **11 — GitHub Actions secrets page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/11-github-secrets-page.md

You own only these files:
- `docs/operations/deploy/SECRETS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `11-github-secrets-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **20 — Management database console**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/20-management-database-console.md

You own only these files:
- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md`
- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `20-management-database-console.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **21 — Migration operating model**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/21-migration-operating-model.md

You own only these files:
- `docs/operations/database/LINEAR-MIGRATIONS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `21-migration-operating-model.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **30 — Strike setup points at the shared tunnel and secret**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/30-strike-setup-pointers.md

You own only these files:
- `docs/billing/BILLING-STRIKE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `30-strike-setup-pointers.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **31 — Strike sandbox walkthrough drops the repeated storefront policy**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/31-strike-sandbox-policy.md

You own only these files:
- `docs/billing/BILLING-STRIKE-SANDBOX.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `31-strike-sandbox-policy.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **32 — Apple sandbox points at the grant ledger and the real reconcile command**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/32-apple-sandbox-pointers.md

You own only these files:
- `docs/billing/BILLING-APPLE-SANDBOX.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `32-apple-sandbox-pointers.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **33 — Google Play local docs: one upload section, one reconcile name, one product heading**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/33-google-play-local.md

You own only these files:
- `docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md`
- `docs/billing/BILLING-GOOGLE-PLAY-DEVICE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `33-google-play-local.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **34 — Maintenance calendar matches the pinned libraries**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/34-billing-maintenance-pins.md

You own only these files:
- `docs/billing/BILLING.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `34-billing-maintenance-pins.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **35 — Enabling a processor points at the configuration rules**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/35-operations-enable-flag.md

You own only these files:
- `docs/billing/BILLING-OPERATIONS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `35-operations-enable-flag.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **40 — Delete the closed mobile PG-3 verification checklist**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/40-delete-mobile-pg3-checklist.md

You own only these files:
- `docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `40-delete-mobile-pg3-checklist.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **41 — Correct the release runbook's iOS submit-id paragraph**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/41-mobile-release-runbook-submit-ids.md

You own only these files:
- `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `41-mobile-release-runbook-submit-ids.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **50 — Sync the mobile E2E flow lists**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/50-sync-mobile-e2e-flow-lists.md

You own only these files:
- `apps/mobile/e2e/HOW-TO-RUN.md`
- `docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `50-sync-mobile-e2e-flow-lists.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **51 — Shorten the mobile E2E environment contract**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/51-shorten-mobile-e2e-test-env.md

You own only these files:
- `apps/mobile/e2e/TEST-ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `51-shorten-mobile-e2e-test-env.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **52 — Shorten the mobile E2E directory page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/52-shorten-mobile-e2e-readme.md

You own only these files:
- `apps/mobile/e2e/README.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `52-shorten-mobile-e2e-readme.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **53 — Delete the closed verification incident log**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/53-delete-verification-run-issues.md

You own only these files:
- `docs/testing/VERIFICATION-RUN-ISSUES.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `53-delete-verification-run-issues.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **54 — Correct the Android E2E speed note's upgrade status**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/54-correct-android-e2e-speed-status.md

You own only these files:
- `docs/testing/MOBILE-E2E-ANDROID-VS-IOS-SPEED.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `54-correct-android-e2e-speed-status.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **60 — Media engine docs — current status**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/60-media-engine-docs.md

You own only these files:
- `apps/mobile/modules/podverse-media-engine/README.md`
- `apps/mobile/modules/podverse-media-engine/GO-NO-GO.md`
- `apps/mobile/modules/podverse-media-engine/CARPLAY-ENTITLEMENT.md`
- `apps/mobile/modules/podverse-media-engine/NATIVE-CACHE-SPIKE-IOS.md`
- `apps/mobile/modules/podverse-media-engine/NATIVE-CACHE-SPIKE-ANDROID.md`
- `apps/mobile/modules/podverse-media-engine/CARPLAY-SIMULATOR-CHECKLIST.md`
- `apps/mobile/modules/podverse-media-engine/ANDROID-AUTO-DHU-CHECKLIST.md`
- `apps/mobile/modules/podverse-media-engine/ANDROID-AUTO-DECLARATION.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `60-media-engine-docs.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **70 — Add by RSS restatements**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/70-add-by-rss-restatements.md

You own only these files:
- `docs/features/ADD-BY-RSS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `70-add-by-rss-restatements.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **71 — OPML archive sentence**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/71-opml-archive-sentence.md

You own only these files:
- `docs/features/OPML.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `71-opml-archive-sentence.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **80 — Delete the Boostbox registry spec**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/80-delete-boostbox-registry-spec.md

You own only these files:
- `docs/v4v/boostbox/BOOSTBOX-REGISTRY-SPEC.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `80-delete-boostbox-registry-spec.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **81 — Merge the MetaBoost flow diagram into the LNURL guide**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/81-merge-metaboost-flow-diagram.md

You own only these files:
- `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md`
- `docs/v4v/bitcoin/lnd/V4V-BITCOIN-LN-SETUP-DIAGRAM.md`
- `docs/v4v/bitcoin/lnd/V4V-METABOOST-FLOW.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `81-merge-metaboost-flow-diagram.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **82 — Name the Value4Value task pages on the index**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/82-v4v-index-task-pages.md

You own only these files:
- `docs/v4v/DOCS-V4V.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `82-v4v-index-task-pages.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **83 — Drop the duplicate Alby steps from the Nigiri guide**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/83-local-lightning-drop-duplicate-wallet-steps.md

You own only these files:
- `docs/v4v/bitcoin/lnd/LOCAL-LIGHTNING.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `83-local-lightning-drop-duplicate-wallet-steps.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **90 — Image shrink service**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/90-image-shrink-service.md

You own only these files:
- `docs/image-shrinking/SERVICE.md`
- `docs/image-shrinking/CACHE-RECHECK.md`
- `docs/image-shrinking/ARCHITECTURE/02-CACHE-RECHECK.md`
- `docs/image-shrinking/ARCHITECTURE/01-FLOW.md`
- `docs/image-shrinking/ARCHITECTURE/03-DELETION-ORPHANS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `90-image-shrink-service.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **91 — Image shrink testing**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/91-image-shrink-testing.md

You own only these files:
- `docs/image-shrinking/TESTING.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `91-image-shrink-testing.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **100 — Keep the platform task pages and trim the alpha triage walkthrough**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/100-alert-triage-walkthrough.md

You own only these files:
- `docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `100-alert-triage-walkthrough.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **110 — Rebranding page wordmarks**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/110-rebranding-cdn-wordmarks.md

You own only these files:
- `docs/development/REBRANDING-CDN.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `110-rebranding-cdn-wordmarks.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **120 — Dependabot page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/120-dependabot-page.md

You own only these files:
- `docs/repo-management/DEPENDABOT.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `120-dependabot-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **121 — GitHub labels catalog**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/121-github-labels-catalog.md

You own only these files:
- `docs/repo-management/GITHUB-LABELS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `121-github-labels-catalog.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **122 — Branch protection page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/122-branch-protection-page.md

You own only these files:
- `docs/repo-management/BRANCH-PROTECTION.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `122-branch-protection-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **130 — Nix wrapper page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/130-nix-wrapper-page.md

You own only these files:
- `docs/development/tooling/CURSOR-NIX-WITH-ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `130-nix-wrapper-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **131 — Npm audit allowlist**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/131-npm-audit-allowlist.md

You own only these files:
- `docs/development/security/NPM-AUDIT-ALLOWLIST.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `131-npm-audit-allowlist.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **132 — OpenAPI PR checklist**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/132-openapi-pr-checklist.md

You own only these files:
- `docs/development/OPENAPI-PR-CHECKLIST.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `132-openapi-pr-checklist.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **133 — Lockfile contributing link**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/133-lockfile-contributing-link.md

You own only these files:
- `docs/development/tooling/LOCKFILE-LINUX.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `133-lockfile-contributing-link.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **140 — Architecture page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/140-architecture.md

You own only these files:
- `docs/architecture/ARCHITECTURE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `140-architecture.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **141 — Localization page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/141-localization.md

You own only these files:
- `docs/localization/I18N.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `141-localization.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **142 — RSS archive pages**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/142-rss-archive.md

You own only these files:
- `docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md`
- `docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `142-rss-archive.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **150 — API env catalog: required-variable note**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/150-api-env-required-note.md

You own only these files:
- `apps/api/ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `150-api-env-required-note.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **151 — Workers env catalog: drop missing module paths**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/151-workers-env-factory-paths.md

You own only these files:
- `apps/workers/ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `151-workers-env-factory-paths.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **152 — Management-web env catalog: fix two paths**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/152-management-web-env-paths.md

You own only these files:
- `apps/management-web/ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `152-management-web-env-paths.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **153 — Lighthouse env catalog: committed template paths**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/153-lighthouse-env-template-paths.md

You own only these files:
- `tools/web-perf/lighthouse/docker/env/ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `153-lighthouse-env-template-paths.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **154 — Delete the empty QA env page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/154-delete-empty-qa-env.md

You own only these files:
- `tools/qa/ENV.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `154-delete-empty-qa-env.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **160 — Faker doc links**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/160-faker-doc-links.md

You own only these files:
- `tools/qa/docs/faker/01-architecture.md`
- `tools/qa/docs/faker/08-llm-skills.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `160-faker-doc-links.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **161 — Faker membership tier label**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/161-faker-membership-tier.md

You own only these files:
- `tools/qa/docs/faker/03-lookup-tables.md`
- `tools/qa/docs/faker/04a-account-core.md`
- `tools/qa/docs/faker/04c-account-membership.md`
- `tools/qa/docs/faker/04e-account-devices-purchases.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `161-faker-membership-tier.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **170 — Media player decision matrix pointers**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/170-media-player-decision-matrix.md

You own only these files:
- `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `170-media-player-decision-matrix.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **190 — Keep the mobile contributor guide and drop the release-runbook repeat**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/190-mobile-guide-release-overlap.md

You own only these files:
- `apps/mobile/APPS-MOBILE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `190-mobile-guide-release-overlap.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **200 — One Kubernetes entry page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/200-k8s-entry-page.md

You own only these files:
- `infra/k8s/INFRA-K8S.md`
- `infra/k8s/K8S.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `200-k8s-entry-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **201 — CI Docker page matches the compose file**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/201-ci-docker-pointer.md

You own only these files:
- `infra/docker/ci/INFRA-DOCKER-CI.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `201-ci-docker-pointer.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **210 — QA tools page becomes a short pointer**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/210-qa-tools-pointer.md

You own only these files:
- `tools/qa/TOOLS-QA.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `210-qa-tools-pointer.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **211 — Web performance index: the two working commands**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/211-web-perf-index.md

You own only these files:
- `tools/web-perf/TOOLS-WEB-PERF.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `211-web-perf-index.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **212 — Bundle analyzer page: the web command**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/212-bundle-analyzer-page.md

You own only these files:
- `tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `212-bundle-analyzer-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **213 — Lighthouse page: logged-out runbook**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/213-lighthouse-page.md

You own only these files:
- `tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `213-lighthouse-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **214 — Delete the web performance comparison notes**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/214-delete-web-perf-comparison-notes.md

You own only these files:
- `tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework-summary.md`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-001-monorepo-migration-and-helpers-rewrite-summary.md`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-003-i18n-locale-optimization-summary.md`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-004-post-joi-client-removal-summary.md`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-005-lazy-loading-continued-summary.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `214-delete-web-perf-comparison-notes.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **222 — Local env page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/222-local-env-page.md

You own only these files:
- `docs/development/env/LOCAL-ENV-OVERRIDES.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `222-local-env-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

## Phase 2 — Pages that follow a saved path (14 prompts)

Files each prompt owns are listed in the prompt and in `00-EXECUTION-ORDER.md`.

- [x] **12 — Remote GitOps page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/12-remote-gitops-page.md

Plan 10 is already saved. Follow this plan's Runs after.

You own only these files:
- `docs/development/k8s/REMOTE-K8S-GITOPS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `12-remote-gitops-page.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **84 — Drop restated setup from the LNURL guide**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/84-lnurl-guide-drop-restated-setup.md

Plan 81 is already saved. Follow this plan's Runs after.

You own only these files:
- `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `84-lnurl-guide-drop-restated-setup.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **181 — i18n catalog pointer**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/181-i18n-catalog-pointer.md

Plan 141 is already saved. Follow this plan's Runs after.

You own only these files:
- `packages/i18n-catalog/PACKAGES-I18N-CATALOG.md`
- `packages/i18n-catalog/README.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `181-i18n-catalog-pointer.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **182 — Playback-core matrix link**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/182-playback-core-link.md

Plan 170 is already saved. Follow this plan's Runs after.

You own only these files:
- `packages/playback-core/PACKAGES-PLAYBACK-CORE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `182-playback-core-link.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **183 — Planning-workspace context pages**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/183-llm-context-pages.md

Plan 140 is already saved. Follow this plan's Runs after.

You own only these files:
- `.llm/LLM.md`
- `.llm/context/architecture.md`
- `.llm/context/conventions.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `183-llm-context-pages.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **191 — Point the mobile guide's testing section at the E2E how-to**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/191-mobile-guide-testing-pointer.md

Plan 190 is already saved. Follow this plan's Runs after.

You own only these files:
- `apps/mobile/APPS-MOBILE.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `191-mobile-guide-testing-pointer.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **202 — GitHub scripts page points at the label catalog**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/202-github-scripts-pointer.md

Plan 121 is already saved. Follow this plan's Runs after.

You own only these files:
- `scripts/github/SCRIPTS-GITHUB.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `202-github-scripts-pointer.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **203 — Publish script index matches the Docker Compose alpha page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/203-publish-alpha-blurb.md

Plan 10 is already saved. Follow this plan's Runs after.

You own only these files:
- `scripts/publish/README.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `203-publish-alpha-blurb.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **220 — README points at the task pages**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/220-readme-front-door.md

Plan 10 is already saved. Follow this plan's Runs after.

You own only these files:
- `README.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `220-readme-front-door.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **221 — Quickstart stays the local-setup page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/221-quickstart-local-setup.md

Plan 222 is already saved. Follow this plan's Runs after.

You own only these files:
- `docs/QUICKSTART.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `221-quickstart-local-setup.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **223 — Development index**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/223-development-index.md

Plan 10 is already saved. Follow this plan's Runs after.

You own only these files:
- `docs/development/DEVELOPMENT.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `223-development-index.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **224 — Operations index**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/224-operations-index.md

Plans 10, 20 are already saved. Follow this plan's Runs after.

You own only these files:
- `docs/operations/DOCS-OPERATIONS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `224-operations-index.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **225 — Contributing points at the task pages**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/225-contributing-pointers.md

Plans 10, 132 are already saved. Follow this plan's Runs after.

You own only these files:
- `docs/development/CONTRIBUTING.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `225-contributing-pointers.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **226 — Proposal links to the publish page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/226-proposal-publish-urls.md

Plan 10 is already saved. Follow this plan's Runs after.

You own only these files:
- `docs/proposals/mobile/initial-decisions/DOCS-MOBILE.md`
- `docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md`
- `docs/proposals/mobile/_master-plan_/phase-1/details/155-workflow-mobile-production.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `226-proposal-publish-urls.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

## Phase 3 — Pages that follow a phase 2 edit (3 prompts)

Files each prompt owns are listed in the prompt and in `00-EXECUTION-ORDER.md`.

- [x] **180 — App directory docs**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/180-app-directory-docs.md

Plans 12, 140, 151 are already saved. Follow this plan's Runs after.

You own only these files:
- `apps/api/APPS-API.md`
- `apps/web/APPS-WEB.md`
- `apps/workers/APPS-WORKERS.md`
- `apps/management-api/APPS-MANAGEMENT-API.md`
- `apps/management-web/APPS-MANAGEMENT-WEB.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `180-app-directory-docs.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **227 — Cursor links to moved docs**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/227-cursor-doc-urls.md

Plan 181 is already saved. Follow this plan's Runs after.

You own only these files:
- `.cursor/rules/i18n-management.mdc`
- `.cursor/rules/infra-k8s.mdc`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `227-cursor-doc-urls.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

- [x] **228 — GitOps page drops the extra Kubernetes link**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-docs-essential/228-gitops-k8s-link.md

Plans 12, 200 are already saved. Follow this plan's Runs after.

Plan 12 has saved `docs/development/k8s/REMOTE-K8S-GITOPS.md`. Change the References sentence on that saved page.

You own only these files:
- `docs/development/k8s/REMOTE-K8S-GITOPS.md`

Edit only the files you own. Report an error in any other file in your final message and leave that file unchanged.
This plan's release scratchpad is none. Under "Release notes entry" in your final message, write none. Leave `release-notes/scratchpad.md` unchanged.
Leave `COPY-PASTA.md` unchanged.
Do not run tests. Do not end with operator verification commands.

When the plan is done, create `.llm/plans/completed/pre-beta-docs-essential/` if needed and move only `228-gitops-k8s-link.md` into `.llm/plans/completed/pre-beta-docs-essential/`. If you stop blocked, leave the plan file in `active/`. Leave `00-*` and `COPY-PASTA.md` in `active/`.
```

## Phase 4 — Archive

- [x] **Close — Archive the set**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** low

```
You are the last prompt of pre-beta-docs-essential. Follow .cursor/skills/plan-completion/SKILL.md and .cursor/skills/response-ending-make-verify/SKILL.md § Plan sets.

Earlier prompts move their own plan files into `.llm/plans/completed/pre-beta-docs-essential/`. That directory may already exist. Move each file that remains under `.llm/plans/active/pre-beta-docs-essential/` into `.llm/plans/completed/pre-beta-docs-essential/`, including `00-REQUEST.md`, `00-SUMMARY.md`, `00-EXECUTION-ORDER.md`, and `COPY-PASTA.md`. Then remove the empty active directory. Move files into the completed directory. Do not place the active directory inside the completed directory.

Every plan's release scratchpad is none. Leave `release-notes/scratchpad.md` unchanged.

This set changes documentation only. No plan adds a unit test, an API integration test, a Playwright spec, or a Maestro flow. Do not run those suites.

End your response with one fenced bash block for the Root tab. The block is the leftover-link search below and nothing else. Do not run the search yourself.

git grep -n -F \
  -e 'docs/development/release/STAGING-MAIN-PROMOTION.md' \
  -e 'docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md' \
  -e 'docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md' \
  -e 'docs/testing/VERIFICATION-RUN-ISSUES.md' \
  -e 'docs/v4v/boostbox/BOOSTBOX-REGISTRY-SPEC.md' \
  -e 'docs/v4v/bitcoin/lnd/V4V-METABOOST-FLOW.md' \
  -e 'docs/image-shrinking/ARCHITECTURE/01-FLOW.md' \
  -e 'docs/image-shrinking/ARCHITECTURE/02-CACHE-RECHECK.md' \
  -e 'docs/image-shrinking/ARCHITECTURE/03-DELETION-ORPHANS.md' \
  -e 'docs/development/OPENAPI-PR-CHECKLIST.md' \
  -e 'docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md' \
  -e 'tools/qa/ENV.md' \
  -e 'infra/k8s/K8S.md' \
  -e 'packages/i18n-catalog/README.md' \
  -e 'tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework-summary.md' \
  -e 'tools/web-perf/bundle-analyzer/reports/web/bundle-report-001-monorepo-migration-and-helpers-rewrite-summary.md' \
  -e 'tools/web-perf/bundle-analyzer/reports/web/bundle-report-003-i18n-locale-optimization-summary.md' \
  -e 'tools/web-perf/bundle-analyzer/reports/web/bundle-report-004-post-joi-client-removal-summary.md' \
  -e 'tools/web-perf/bundle-analyzer/reports/web/bundle-report-005-lazy-loading-continued-summary.md' \
  -- ':!.llm/plans'
```
