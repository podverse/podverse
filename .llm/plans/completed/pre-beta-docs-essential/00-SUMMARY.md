# Essential documentation — summary

Docs only. Behavior stays the same. The code tidy is `pre-beta-code-tidy` and is not planned here.
`docs/proposals/` stays, including mobile and v4-to-v5 migration. A page that is already acceptable
stays. Do not invent a new information architecture.

Standing rows for every area: R8–R17 and R21–R36. Each plan lists the standing rows plus the task
rows named on its area.

## Requirement ledger

- **R1** (area V) "Reorganize operator and contributor docs so each task someone runs has one obvious page: local setup" — Plan: 220, 221, 222, 223, 224, 225, 226
- **R2** (areas O, V) "env" — Plan: 150, 151, 152, 153, 154, 220, 221, 222, 223, 224, 225
- **R3** (area A) "deploy" — Plan: 10, 11, 12
- **R4** (area C) "billing" — Plan: 30, 31, 32, 33, 34, 35
- **R5** (area D) "mobile release" — Plan: 40, 41
- **R6** (area E) "verification" — Plan: 50, 51, 52, 53, 54
- **R7** (areas B, D, F, G, H, I, J, K, L, M, N, P, Q, R, S, T, U, V) "and the same kind of task" — Plan: 20, 21, 40, 41, 60, 70, 71, 80, 81, 82, 83, 84, 90, 91, 100, 110, 120, 121, 122, 130, 131, 132, 133, 140, 141, 142, 160, 161, 170, 180, 181, 182, 183, 190, 191, 200, 201, 202, 203, 210, 211, 212, 213, 214, 220, 221, 222, 223, 224, 225, 226, 227, 228
- **R8** (all areas) "Delete or merge a page when it is not helpful or necessary: a duplicate, a page that restates another page, or a page with no remaining reader." — Plan: all numbered plans except 227, 228
- **R9** (all areas) "The test is usefulness, not whether beta has shipped." — Plan: all numbered plans except 226, 227, 228
- **R10** (all areas) "Shorten a page that stays when the extra length is not helpful." — Plan: all numbered plans except 226, 227, 228
- **R11** (all areas) "Do not shorten a page that is already the short path for a real task." — Plan: all numbered plans except 226, 227, 228
- **R12** (all areas) "URLs may change." — Plan: all 72 numbered plans
- **R13** (all areas) "Every inbound link in the repo that points at a moved or deleted page is part of the same change, including links in `.cursor/`, `AGENTS.md`, and comments." — Plan: all 72 numbered plans
- **R14** (all areas) "Fix the link. Do not rewrite the guidance around it." — Plan: all 72 numbered plans
- **R15** (all areas) "Keep `docs/proposals/` as it is, including `docs/proposals/mobile/` and `docs/proposals/v4-to-v5-migration/`." — Plan: all 72 numbered plans
- **R16** (all areas) "The migration docs stay until that migration is finished and broad. They are not a cleanup target." — Plan: all 72 numbered plans
- **R17** (all areas) "A later removal is its own task after the migration." — Plan: all 72 numbered plans
- **R18** (areas R, S, T, U, V) "Keep path-named docs required by `.cursor/skills/documentation-conventions/SKILL.md` (one root `README.md`, one `docs/QUICKSTART.md`, and files such as `APPS-API.md`)." — Plan: 180, 181, 182, 183, 190, 191, 200, 201, 202, 203, 210, 211, 212, 213, 214, 220, 221, 222, 223, 224, 225, 226
- **R19** (areas R, S, T, U, V) "If one of those pages is not helpful, reduce it to a short pointer." — Plan: 180, 181, 182, 183, 190, 191, 200, 201, 202, 203, 210, 211, 212, 213, 214, 220, 221, 222, 223, 224, 225, 226
- **R20** (areas R, S, T, U, V) "Do not delete the file the convention requires." — Plan: 180, 181, 182, 183, 190, 191, 200, 201, 202, 203, 210, 211, 212, 213, 214, 220, 221, 222, 223, 224, 225, 226
- **R21** (all areas) "When a page is acceptable, leave it." — Plan: all 72 numbered plans
- **R22** (all areas) "Do not invent a new information architecture for its own sake." — Plan: all 72 numbered plans
- **R23** (all areas) "One change per plan: one doc area, or one set of pages that must move together because they link to each other." — Plan: all 72 numbered plans
- **R24** (all areas) "A plan that would edit unrelated doc trees is two plans." — Plan: all 72 numbered plans
- **R25** (all areas) "A product or behavior bug you find while reading docs is not a docs edit." — Plan: all 72 numbered plans
- **R26** (all areas) "Search open issues first (`gh issue list`, then `gh issue view` on each match). Create one issue only when you strongly recommend the work, the code confirms the claim, and no open issue already covers it." — Plan: all 72 numbered plans
- **R27** (all areas) "Follow `.cursor/skills/github/SKILL.md` § Creating and updating issues." — Plan: all 72 numbered plans
- **R28** (all areas) "Do not file an issue for style, for this cleanup, or for a change you are unsure about." — Plan: all 72 numbered plans
- **R29** (all areas) "behavior stays the same, a practice that is already acceptable stays, and agent guidance under `.cursor/` stays except when a moved doc forces a link fix." — Plan: all 72 numbered plans
- **R30** (all areas) "That work is the other set, `pre-beta-code-tidy`. This set does not plan it." "Do not write code-extraction plans here." — Plan: all 72 numbered plans
- **R31** (all areas) "minimize documentation to only what is most essential, and we want to organize documentation to be as essential and simple and operator friendly as we can make it." — Plan: all 72 numbered plans
- **R32** (all areas) "I think I want option A, but the criteria I am thinking about is more so if the documentation is just not all that helpful or necessary." — Plan: all 72 numbered plans
- **R33** (all areas) "If you think a practice is acceptable, you should just keep it as is, as we don't want to create noise, but we do want you to look for opportunities for improvement." — Plan: all 72 numbered plans
- **R34** (all areas) "avoid over-engineering" — Plan: all 72 numbered plans
- **R35** (all areas) "We are comfortable with URLs to documentation changing as we have never gone to beta yet for a public release." — Plan: all 72 numbered plans
- **R36** (all areas) "Do not open an issue for this set." — Plan: all 72 numbered plans

R2 is split by file, not by a second reading of the task. Area O owns the per-app variable
catalogs. Area V owns the one obvious local-setup env page (`docs/development/env/` and the env
part of the operator map). R13 and R14 are split the same way: each area fixes links inside files
it owns; area V fixes links in the shared files below, and may edit an earlier area's file only
to replace a URL.

## Areas

### A — Deploy, promotion, and cluster

- Rows: R3, standing rows
- Plan numbers: 10–19
- Wave: 1
- Depends on: none
- Starts from: `docs/operations/deploy/ALPHA-DEPLOYMENT.md`, `docs/operations/deploy/PUBLISH.md`, `docs/development/k8s/REMOTE-K8S-GITOPS.md`
- Owns: `docs/operations/deploy/`, `docs/development/release/`, `docs/development/k8s/`
- Shares: no files with another wave 1 area. Does not edit `infra/k8s/INFRA-K8S.md` or `infra/k8s/K8S.md` (area T).

### B — Database operations

- Rows: R7, standing rows
- Plan numbers: 20–29
- Wave: 1
- Depends on: none
- Starts from: `docs/operations/database/DB-MIGRATIONS.md`, `docs/operations/database/LINEAR-MIGRATIONS.md`
- Owns: `docs/operations/database/`
- Shares: none

### C — Billing

- Rows: R4, standing rows
- Plan numbers: 30–39
- Wave: 1
- Depends on: none
- Starts from: `docs/billing/BILLING.md`, `docs/billing/BILLING-OPERATIONS.md`
- Owns: `docs/billing/`
- Shares: none

### D — Mobile release and mobile contributor notes

- Rows: R5, R7, standing rows
- Plan numbers: 40–49
- Wave: 1
- Depends on: none
- Starts from: `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md`, `docs/development/mobile/MOBILE-AUTO-DOWNLOAD.md`
- Owns: `docs/operations/mobile/`, `docs/development/mobile/`
- Shares: none. Does not edit `apps/mobile/APPS-MOBILE.md` (area S). If that guide should become a pointer to the release runbook, say so in Notes for later prompts. Write separate plans when the release pages and the contributor notes do not need to move together.

### E — Verification

- Rows: R6, standing rows
- Plan numbers: 50–59
- Wave: 1
- Depends on: none
- Starts from: `docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md`, `apps/mobile/e2e/HOW-TO-RUN.md`
- Owns: `docs/testing/`, `apps/mobile/e2e/HOW-TO-RUN.md`, `apps/mobile/e2e/README.md`, `apps/mobile/e2e/TEST-ENV.md`
- Shares: none. Write separate plans when `docs/testing/` and `apps/mobile/e2e/` do not need to move together.

### F — Media engine docs

- Rows: R7, standing rows
- Plan numbers: 60–69
- Wave: 1
- Depends on: none
- Starts from: `apps/mobile/modules/podverse-media-engine/README.md`
- Owns: markdown under `apps/mobile/modules/podverse-media-engine/`
- Shares: none

### G — Feature docs

- Rows: R7, standing rows
- Plan numbers: 70–79
- Wave: 1
- Depends on: none
- Starts from: `docs/features/ADD-BY-RSS.md`, `docs/features/POPULARITY-AND-TASTE-PROFILE.md`
- Owns: `docs/features/`
- Shares: none

### H — Value4Value

- Rows: R7, standing rows
- Plan numbers: 80–89
- Wave: 1
- Depends on: none
- Starts from: `docs/v4v/DOCS-V4V.md`
- Owns: `docs/v4v/`
- Shares: none

### I — Image shrinking

- Rows: R7, standing rows
- Plan numbers: 90–99
- Wave: 1
- Depends on: none
- Starts from: `docs/image-shrinking/SERVICE.md`
- Owns: `docs/image-shrinking/`
- Shares: none

### J — Platform capabilities

- Rows: R7, standing rows
- Plan numbers: 100–109
- Wave: 1
- Depends on: none
- Starts from: `docs/operations/platform/DOCS-OPERATIONS-PLATFORM.md`, `docs/operations/observability/AGENT-ALERT-TRIAGE.md`
- Owns: `docs/operations/observability/`, `docs/operations/integrations/`, `docs/operations/extensions/`, `docs/operations/platform/`
- Shares: none. Does not edit `docs/operations/DOCS-OPERATIONS.md` (area V).

### K — Branding

- Rows: R7, standing rows
- Plan numbers: 110–119
- Wave: 1
- Depends on: none
- Starts from: `docs/operations/branding/REMOTE-CUSTOM-THEMES.md`, `docs/development/REBRANDING-CDN.md`
- Owns: `docs/operations/branding/`, `docs/development/REBRANDING-CDN.md`
- Shares: none

### L — Repo management

- Rows: R7, standing rows
- Plan numbers: 120–129
- Wave: 1
- Depends on: none
- Starts from: `docs/repo-management/DEPENDABOT.md`, `.github/ISSUE_TEMPLATE/`
- Owns: `docs/repo-management/`, `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`
- Shares: none

### M — Development tooling

- Rows: R7, standing rows
- Plan numbers: 130–139
- Wave: 1
- Depends on: none
- Starts from: `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md`, `docs/development/API-CLIENT-BOUNDARIES.md`
- Owns: `docs/development/tooling/`, `docs/development/security/`, `docs/development/OPENAPI-PR-CHECKLIST.md`, `docs/development/API-CLIENT-BOUNDARIES.md`
- Shares: none. Does not edit `docs/development/DEVELOPMENT.md` (area V).

### N — Architecture, localization, and RSS archive pages

- Rows: R7, standing rows
- Plan numbers: 140–149
- Wave: 1
- Depends on: none
- Starts from: `docs/architecture/ARCHITECTURE.md`, `docs/localization/I18N.md`, `docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md`
- Owns: `docs/architecture/`, `docs/localization/`, `docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md`, `docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md`
- Shares: none. Write one plan per tree.

### O — App environment catalogs

- Rows: R2, standing rows
- Plan numbers: 150–159
- Wave: 1
- Depends on: none
- Starts from: `apps/api/ENV.md`. Read `docs/development/env/LOCAL-ENV-OVERRIDES.md` and do not edit it.
- Owns: `apps/api/ENV.md`, `apps/web/ENV.md`, `apps/workers/ENV.md`, `apps/management-api/ENV.md`, `apps/management-web/ENV.md`, `tools/qa/ENV.md`, `tools/web-perf/lighthouse/docker/env/ENV.md`
- Shares: none. These are the per-app variable lists. The one obvious local-setup env page is area V.

### P — QA faker reference

- Rows: R7, standing rows
- Plan numbers: 160–169
- Wave: 1
- Depends on: none
- Starts from: `tools/qa/docs/faker/00-index.md`
- Owns: `tools/qa/docs/faker/`
- Shares: none. Does not edit `tools/qa/TOOLS-QA.md` (area U). Leave the set when it is the short path for the faker.

### Q — Media player decision record

- Rows: R7, standing rows
- Plan numbers: 170–179
- Wave: 1
- Depends on: none
- Starts from: `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`
- Owns: that file
- Shares: none

### R — App, package, and planning-workspace directory docs

- Rows: R7, R18, R19, R20, standing rows
- Plan numbers: 180–189
- Wave: 2
- Depends on: areas A–Q (steps 02–18)
- Starts from: `apps/api/APPS-API.md`, `packages/ui/PACKAGES-UI.md`, `.llm/LLM.md`
- Owns: `apps/api/APPS-API.md`, `apps/web/APPS-WEB.md`, `apps/workers/APPS-WORKERS.md`, `apps/management-api/APPS-MANAGEMENT-API.md`, `apps/management-web/APPS-MANAGEMENT-WEB.md`, `packages/design-tokens/PACKAGES-DESIGN-TOKENS.md`, `packages/external-services-apple-app-store/PACKAGES-EXTERNAL-SERVICES-APPLE-APP-STORE.md`, `packages/external-services-google-play/PACKAGES-EXTERNAL-SERVICES-GOOGLE-PLAY.md`, `packages/i18n-catalog/README.md`, `packages/integrations-web/PACKAGES-INTEGRATIONS-WEB.md`, `packages/playback-core/PACKAGES-PLAYBACK-CORE.md`, `packages/ui/PACKAGES-UI.md`, `.llm/LLM.md`, `.llm/context/`, `.llm/templates/`
- Shares: none with other wave 2 areas. Does not edit `.llm/plans/`. Write separate plans for the app pages, the package pages, and the `.llm/` pages when they do not need to move together.

### S — Mobile app guide

- Rows: R7, R18, R19, R20, standing rows
- Plan numbers: 190–199
- Wave: 2
- Depends on: areas A–Q (steps 02–18), and read area D's plan before deciding whether `APPS-MOBILE.md` becomes a pointer
- Starts from: `apps/mobile/APPS-MOBILE.md`
- Owns: `apps/mobile/APPS-MOBILE.md`, `apps/mobile/src/data/README.md`, `apps/mobile/src/downloads/README.md`, `apps/mobile/store-metadata/README.md`
- Shares: none with other wave 2 areas. Does not edit `apps/mobile/AGENTS.md` (area V), `apps/mobile/e2e/` (area E), or `apps/mobile/modules/podverse-media-engine/` (area F).

### T — Infra, scripts, and extensions directory docs

- Rows: R7, R18, R19, R20, standing rows
- Plan numbers: 200–209
- Wave: 2
- Depends on: areas A–Q (steps 02–18)
- Starts from: `infra/k8s/INFRA-K8S.md`, `infra/k8s/K8S.md`
- Owns: `infra/k8s/INFRA-K8S.md`, `infra/k8s/K8S.md`, `infra/k8s/argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md`, `infra/k8s/scripts/INFRA-K8S-SCRIPTS.md`, `infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md`, `infra/k8s/alpha/examples/alert-triage-read/README.md`, `infra/k8s/alpha/examples/optional-alerting/README.md`, `infra/k8s/alpha/examples/optional-extension-metrics/README.md`, `infra/docker/ci/INFRA-DOCKER-CI.md`, `infra/docker/local/extensions/README.md`, `infra/data/dev/podcast-index-feeds/INFRA-DATA-DEV-PODCAST-INDEX-FEEDS.md`, `infra/pipelines/jenkins/alpha/PIPELINES-JENKINS-ALPHA.md`, `extensions/README.md`, `scripts/github/SCRIPTS-GITHUB.md`, `scripts/publish/README.md`, `release-notes/mobile/README.md`, `release-notes/web/README.md`
- Shares: none with other wave 2 areas. Does not edit versioned files under `release-notes/` or `release-notes/scratchpad.md`.

### U — Tools directory docs

- Rows: R7, R18, R19, R20, standing rows
- Plan numbers: 210–219
- Wave: 2
- Depends on: areas A–Q (steps 02–18)
- Starts from: `tools/web-perf/TOOLS-WEB-PERF.md`, `tools/qa/TOOLS-QA.md`
- Owns: `tools/qa/TOOLS-QA.md`, `tools/test-assets/TOOLS-TEST-ASSETS.md`, `tools/web-perf/TOOLS-WEB-PERF.md`, `tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md`, `tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md`, and markdown reports under `tools/web-perf/`
- Shares: none. Does not edit `tools/qa/docs/faker/` (area P), `tools/qa/ENV.md` (area O), or `tools/web-perf/lighthouse/docker/env/ENV.md` (area O).

### V — Operator entry, local setup, env, and shared inbound links

- Rows: R1, R2, R7, R18, R19, R20, standing rows
- Plan numbers: 220–229
- Wave: 3
- Depends on: areas A–U (steps 02–22)
- Starts from: `docs/QUICKSTART.md`, `README.md`, `docs/development/DEVELOPMENT.md`. Read every earlier plan's move list first.
- Owns: `README.md`, `AGENTS.md`, `apps/web/AGENTS.md`, `apps/mobile/AGENTS.md`, `apps/management-web/AGENTS.md`, `docs/QUICKSTART.md`, `docs/development/DEVELOPMENT.md`, `docs/development/CONTRIBUTING.md`, `docs/development/IDE-SETUP.md`, `docs/development/AGENTS-REFERENCE.md`, `docs/development/llm/`, `docs/development/env/`, `docs/operations/DOCS-OPERATIONS.md`
- Shares: may edit an earlier area's file only to replace the URL of a page that area moved, merged, or deleted. Does not rewrite that page. Does not edit `.cursor/` except to change a URL. Does not edit `docs/proposals/` except to change a URL. Does not edit the ENV.md catalogs (area O).

## Shared files

Wave 1 areas do not edit these. Wave 2 areas do not edit these except area V in wave 3.

- `README.md`
- `AGENTS.md`, `apps/web/AGENTS.md`, `apps/mobile/AGENTS.md`, `apps/management-web/AGENTS.md`
- `docs/QUICKSTART.md`
- `docs/development/DEVELOPMENT.md`
- `docs/development/CONTRIBUTING.md`
- `docs/development/IDE-SETUP.md`
- `docs/development/AGENTS-REFERENCE.md`
- `docs/development/llm/`
- `docs/development/env/`
- `docs/operations/DOCS-OPERATIONS.md`
- `.cursor/` (URL only, area V)
- `docs/proposals/` (URL only, area V; no other change)
- Comments in source files that link to a moved page (URL only, area V)

A wave 1 or wave 2 plan records every move, merge, or deletion as old path to new path so area V can update these.

## Order

Wave 1 is every area that can be researched without another area's plan. Their files are disjoint,
so they run together.

Wave 2 is directory docs whose links point at pages wave 1 may move. They run together because
their files are disjoint. They do not edit wave 1 files.

Wave 3 is the operator map. It runs last because `docs/QUICKSTART.md` and the indexes link at
the other trees, and because inbound links in `AGENTS.md`, `.cursor/`, comments, and
`docs/proposals/` have to follow the final paths.

Implementation phases are in `00-EXECUTION-ORDER.md`. They follow each plan's Runs after.
Plan 228 also follows plan 12: both edit `docs/development/k8s/REMOTE-K8S-GITOPS.md`, and plan 12
leaves the References sentence for plan 228.

## Out of scope

- Code extraction and new modules. That is `pre-beta-code-tidy`.
- `docs/proposals/` content, including `docs/proposals/mobile/` and `docs/proposals/v4-to-v5-migration/`. Area V may change a URL there and nothing else.
- Rewriting `.cursor/` guidance. Area V may change a URL there and nothing else.
- `.llm/plans/` (active plans, including this set).
- Product copy: `apps/api/legal/`, `apps/api/managed-copy/`.
- Versioned release notes and `release-notes/scratchpad.md`. The two release-notes README indexes are area T.

## Decisions to review

Collected from each area step's `## Decisions`. Step 18 is the only `none`. The first planning pass accepted every item as written. See `00-REQUEST.md` under `### Review of the first planning pass`. No plan edits.

### Step 02 — Deploy, promotion, and cluster

- Plan 10: Merge `STAGING-MAIN-PROMOTION.md` into `PUBLISH.md` and delete it. The other option was to keep that essay. The unimplemented stricter-policy list is not copied over.
- Plan 10: Keep `ALPHA-DEPLOYMENT.md` at the same path as the Docker Compose host page. The other option was to delete it. `make alpha_workers_up` is not a target, and the app compose files are templates with no render target, so the new page says that.
- Plan 10: Remove the runtime-config section from `PUBLISH.md`. The other option was to move it. `apps/web/ENV.md` and `apps/management-web/ENV.md` already state that contract, and this area does not edit those files.
- Plan 10: Leave the force-push reset out of the RTM runbook. The other option was to copy it onto `PRODUCTION-RELEASE.md`, which already says how to align `main` with `staging`.
- Plan 12: Point the GitOps metrics and alerting subsections at the example READMEs, and drop the closing verification block that repeats step 8. The other option was to leave those lists in the cluster page.
- Plan 12: Leave the sync-wave contract and the teardown runbook unchanged. The other option was to fold them into the GitOps page.

### Step 03 — Database operations

- Plan 21: Keep the migration runbook and the baseline contract as two pages. The alternative was one combined migrations page.
- Plan 20: Point the console page at `TABLE_POLICIES` and delete the rollout page, keeping only the enable and disable steps. The alternative was a refreshed copy of the allowlist.

### Step 04 — Billing

- Plans 30–35: Keep all nine files under `docs/billing/`. The other shape was one billing manual.
- Plan 30: The named tunnel stays on `BILLING-PAYPAL-SANDBOX.md`. Strike section 6 points there. The other shape was a new tunnel page.
- Plan 31: Storefront policy stays in `BILLING-STRIKE.md` section 7. The sandbox walkthrough points there.
- Plan 33: The Play Console upload steps stay in `BILLING-GOOGLE-PLAY-SANDBOX.md` under `## App on a testing track`. The Make command list points at the mobile release runbook.
- Plan 34: The maintenance calendar stays, with the library generations updated to the pins in `package.json`. The other shape was deleting the table.
- Plan 35: The v4 expiry import stays in `BILLING-OPERATIONS.md` under `#v4-membership-carryover`. The other shape was moving it under `docs/proposals/`.

### Step 05 — Mobile release and mobile contributor notes

- Plan 40: Delete the PG-3 checklist rather than rewrite its end-to-end steps onto the runbook. The other option was to merge a corrected checklist into the runbook.
- Plan 41: Replace the runbook paragraph that says to swap `REPLACE_WITH_ASC_APP_ID` and `REPLACE_WITH_APPLE_TEAM_ID`. The other option was to leave the runbook untouched. Those placeholders are gone; `submit.beta.ios` and `submit.production.ios` in `apps/mobile/eas.json` already set `ascAppId` and `appleTeamId`.
- Plan 40: Leave `MOBILE-BETA-TESTER-ONBOARDING.md`, the rest of the runbook, and all four files under `docs/development/mobile/` where they are. The other option was to fold tester onboarding into the runbook and fold the chip narratives into the baselines page.

### Step 06 — Verification

- Plan 53: Delete `docs/testing/VERIFICATION-RUN-ISSUES.md`. The alternative was to keep the log. Every item in it is already fixed, and nothing links to the file.
- Plan 54: Keep the Android-versus-iOS measurement and only correct the upgrade status. The alternative was to delete the page. The medians are still the 2.5.1 run.
- Plan 50: List `alternate-enclosure`, `authenticator-settings`, `perf-browse-chip-switch`, `recommendations`, and `remote-item-stubs` as API-backed, because those flows sign in or type a seeded account. The alternative was to copy `flow_needs_e2e_api` and call them UI-only. The runner script is not edited.

### Step 07 — Media engine docs

- Plan 60: No file is renamed, merged, or deleted. The alternative was to drop the spike pages onto the checklists.
- Plan 60: `README.md` keeps that filename. The alternative was a path-named rename.
- Plan 60: `CARPLAY-SIMULATOR-CHECKLIST.md`, `ANDROID-AUTO-DHU-CHECKLIST.md`, and `ANDROID-AUTO-DECLARATION.md` stay unchanged. The alternative was to fold them into the README.
- Plan 60: False "stub / not yet / follow-up" sentences are corrected, including the cache method table and the browse tree. The alternative was to leave the historical wording. The 2026-07-13 GO stays, and the plan does not say the manual checklists have been run.

### Step 08 — Feature docs

- No plan: Leave `docs/features/POPULARITY-AND-TASTE-PROFILE.md` as the stats contract. The alternative was shortening it.
- No plan: Leave `docs/features/EMBED-PLAYER.md` as the embed route, builder, and showcase-seed page. The alternative was trimming historical clauses and the brand paragraph that overlaps `docs/development/REBRANDING-CDN.md`.
- Plan 70: Keep one copy of the signed-out credential rules, under Basic Auth. The alternative was leaving the same rules in two places.
- Plan 71: Delete the OPML archive sentence. The alternative was leaving it.

### Step 09 — Value4Value

- Plan 80: Delete the Boostbox registry spec. The other option was to leave the unlinked design.
- Plan 81: Put the one-page MetaBoost flowchart on the LNURL guide. The other option was to leave it as its own file.
- Plan 83: Remove the Alby connection steps from the Nigiri guide and keep the CLI section. The other option was to leave both copies of the Alby steps.
- Plan 84: Remove the two unimplemented hardening bullets from the LNURL guide. The other option was to leave them.

### Step 10 — Image shrinking

- Plan 90: Delete `ARCHITECTURE/01-FLOW.md` and `ARCHITECTURE/03-DELETION-ORPHANS.md`. The other option was to keep the diagram pages.
- Plan 90: Move the cache page to `docs/image-shrinking/CACHE-RECHECK.md`. The other option was to leave `ARCHITECTURE/02-CACHE-RECHECK.md`.
- Plan 90: Keep cache and recheck as its own page. The other option was to fold the sequence diagram into `SERVICE.md`.
- Plan 91: Correct the testing row for "Image shrink is disabled." The other option was to leave the sentence.

### Step 11 — Platform capabilities

- Plan 100: Remove the `## Alpha trial results` log. The alternative is to keep the first-run issue numbers and handoff counts.
- Plan 100: Split the three glued step numbers and keep the words. The alternative is to leave those lines collapsed.

### Step 12 — Branding

- Plan 110: Keep the CDN page at `docs/development/REBRANDING-CDN.md` and the theme pack at `docs/operations/branding/REMOTE-CUSTOM-THEMES.md`. The other option was to move the CDN page under `docs/operations/branding/`.
- Plan 110: Remove the `logo.svg` / `logo-dark.svg` paragraph. The other option was to keep it for a CDN that still uses those filenames.

### Step 13 — Repo management

- Plan 120: Keep a short Dependabot page. The alternative was to delete `docs/repo-management/DEPENDABOT.md` and leave only `.github/dependabot.yml`.
- Plan 121: Keep the labels catalog. The alternative was to delete `docs/repo-management/GITHUB-LABELS.md` and leave only the setup script.
- Plan 122: Leave the `develop-protection` ruleset table unchanged. The alternative was to remove it and say the ruleset lives only in GitHub settings. The table is not stored in this repo, so it was not checked against GitHub.

### Step 14 — Development tooling

- Plan 130: Nix page stays at the same path and loses the other-repo tutorial. The alternative was to delete it and send readers to `.cursor/rules/nix-terminal-wrapper.mdc`.
- Plan 131: The audit page keeps why each pin exists and stops copying version numbers. The alternative was to refresh the table.
- Plan 132: The OpenAPI checklist is deleted. The alternative was to keep a third copy of the evidence list already in `CONTRIBUTING.md`, the pull request template, and `openapi-sync`.

### Step 15 — Architecture, localization, and RSS archive pages

- Plan 140: Build order stays on the tooling page. The alternative was rewriting the architecture tier table in place.
- Plan 140: The directory tree and entity list are replaced with the current layout. The alternative was leaving Podcast, Episode, MediaRef, and `infra/database` on the page.
- Plan 141: The localization page stays at full length. The alternative was merging it into the package README.
- Plan 142: The flaws page is deleted. The alternative was refreshing the recommendation options.
- Plan 142: The three lifecycle diagrams are removed. The alternative was drawing a new diagram.

### Step 16 — App environment catalogs

- Plan 154: Delete empty `tools/qa/ENV.md` instead of writing a catalog. Nothing links to it.
- Plan 153: Lighthouse source lines name `infra/config/env-templates/*.env.example` instead of gitignored `infra/config/local/*.env`.
- Plan 151: The workers catalog drops the missing module paths and does not add links to package docs.
- Plan 150: The API required-variable note is corrected in place. The rest of that page stays.

### Step 17 — QA faker reference

- Plan 160: Keep all 30 faker pages. The alternative was to delete the cookbook because the generator code is not built.
- Plan 160: Repair the "Next Steps" links with the same "through" shape the user-content line already uses. The alternative was to replace that section with one link to the index.
- Plan 160: Leave `podverse-qa` and `podverse-orm` path strings, except the two documentation paths that name a missing page. The alternative was to rewrite every package path to `tools/qa` and `packages/orm`.
- Plan 161: Use `premium` for the membership tier in the spec samples, and keep the `basic-*` example emails. The alternative was to leave `basic` as the tier word.

### Step 18 — Media player decision record

none

### Step 19 — App, package, and planning-workspace directory docs

- Plan 180: App directory docs become short pointers, and `APPS-API.md` keeps the account-event rules the architecture page does not contain. The alternative was to leave the setup chapters.
- Plan 181: The i18n package README becomes the path-named pointer `PACKAGES-I18N-CATALOG.md`. The alternative was to leave the second layer table.
- Plan 183: The tier table in `.llm/context/architecture.md` stays and is corrected from each package's dependencies. The alternative was to delete it.
- Plan 183: `.llm/context/conventions.md` becomes a list of task pages. The alternative was to patch the samples and keep the rest of the copy.

### Step 20 — Mobile app guide

- Plan 190: Keep `APPS-MOBILE.md` as the contributor guide. The other option was to reduce the whole file to a pointer to the release runbook.
- Plan 190: Keep the three `README.md` paths. The other option was to rename them to path-named files.
- Plan 191: Drop the Testing command blocks. The other option was to leave the second copy of the E2E how-to.

### Step 21 — Infra, scripts, and extensions directory docs

- Plan 200: Delete `infra/k8s/K8S.md`. The other option was a pointer stub at that path.
- Plan 200: Take the `kubectl apply` steps for `alpha-application.yaml` off the entry page. The other option was to keep them as an in-repo bootstrap.
- Plans 200 and 201: Leave subdirectory `README.md` files and `PIPELINES-JENKINS-ALPHA.md` at their current paths. The other option was to rename them to the full-path filenames in the documentation convention.

### Step 22 — Tools directory docs

- Plan 210: `TOOLS-QA.md` becomes a pointer to `tools/qa/docs/faker/00-index.md`. The other option was leaving the one-line title.
- Plan 211: `TOOLS-WEB-PERF.md` stays a short chooser for the two tools. The other option was a one-line pointer.
- Plans 211 and 212: The index and the bundle page document `analyze:web` only. The other option was documenting `analyze:management-web`.
- Plan 213: The Lighthouse page describes the logged-out homepage and channel page, and it tells the operator to set `WEB_PORT` to `3111`. The other option was keeping the signed-in and test-user sections, and leaving the example file's `3002` unmentioned. This area does not edit `.env.lighthouse.example`.
- Plan 214: The five comparison notes are deleted. The other option was keeping the January size write-ups. The HTML and JSON reports stay.

### Step 23 — Operator entry, local setup, env, and shared inbound links

- Plan 220: `README.md` Quick Start becomes a pointer to `docs/QUICKSTART.md`. The other option was to keep the short command block.
- Plan 221: The quickstart architecture drawing comes out. The other option was to keep it. System design stays on `docs/architecture/ARCHITECTURE.md`.
- Plan 221: The quickstart image-size note comes out. The other option was to keep it.
- Plan 225: The contributing release-train command block comes out. The other option was to keep a second copy of the four scripts. Those scripts stay on `PRODUCTION-RELEASE.md`.
- Plan 221: Quickstart Next Steps gains one link to `docs/features/EMBED-PLAYER.md`. The other option was to leave embed unlisted on the operator entry pages.
- Plan 222, then plan 221: The five app `ENV.md` links live on the env page. Quickstart's customizing section points there. The other option was to keep a three-link list on quickstart and omit management.
