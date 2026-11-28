# Essential documentation — execution order

72 plans. Documentation only. Behavior stays the same.

Phases run in order. Prompts in one phase edit disjoint files and run at the same time.
`00-SUMMARY.md` records which plans cover each ledger row.

Shared files from parallel-plan-execution that this set leaves unchanged: i18n `originals/` catalogs, `apps/api/openapi.yml`, Maestro `*.yaml` flows, `apps/mobile/vitest.config.ts`, `apps/mobile/src/navigation/index.tsx`, and `release-notes/scratchpad.md`. Each prompt leaves `COPY-PASTA.md` unchanged; the runner ticks its own checkbox.

Plan 228 runs after plan 12 and plan 200. Both 12 and 228 edit `docs/development/k8s/REMOTE-K8S-GITOPS.md`. Plan 12 leaves the References sentence. Plan 228 removes the `infra/k8s/K8S.md` link from that sentence after plan 200 deletes the page.

The last prompt runs alone. It archives the set and carries the leftover-link search. No plan adds a test.

## Phase 1 — Pages with no earlier plan

55 prompts. Cursor Grok 4.7, reasoning high.

- **10** Publish, promote, and the Docker alpha host. Owns `docs/operations/deploy/PUBLISH.md`, `docs/operations/deploy/PRODUCTION-RELEASE.md`, `docs/operations/deploy/ALPHA-DEPLOYMENT.md`, `docs/development/release/STAGING-MAIN-PROMOTION.md`.
- **11** GitHub Actions secrets page. Owns `docs/operations/deploy/SECRETS.md`.
- **20** Management database console. Owns `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md`, `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md`.
- **21** Migration operating model. Owns `docs/operations/database/LINEAR-MIGRATIONS.md`.
- **30** Strike setup points at the shared tunnel and secret. Owns `docs/billing/BILLING-STRIKE.md`.
- **31** Strike sandbox walkthrough drops the repeated storefront policy. Owns `docs/billing/BILLING-STRIKE-SANDBOX.md`.
- **32** Apple sandbox points at the grant ledger and the real reconcile command. Owns `docs/billing/BILLING-APPLE-SANDBOX.md`.
- **33** Google Play local docs: one upload section, one reconcile name, one product heading. Owns `docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md`, `docs/billing/BILLING-GOOGLE-PLAY-DEVICE.md`.
- **34** Maintenance calendar matches the pinned libraries. Owns `docs/billing/BILLING.md`.
- **35** Enabling a processor points at the configuration rules. Owns `docs/billing/BILLING-OPERATIONS.md`.
- **40** Delete the closed mobile PG-3 verification checklist. Owns `docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md`.
- **41** Correct the release runbook's iOS submit-id paragraph. Owns `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md`.
- **50** Sync the mobile E2E flow lists. Owns `apps/mobile/e2e/HOW-TO-RUN.md`, `docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md`.
- **51** Shorten the mobile E2E environment contract. Owns `apps/mobile/e2e/TEST-ENV.md`.
- **52** Shorten the mobile E2E directory page. Owns `apps/mobile/e2e/README.md`.
- **53** Delete the closed verification incident log. Owns `docs/testing/VERIFICATION-RUN-ISSUES.md`.
- **54** Correct the Android E2E speed note's upgrade status. Owns `docs/testing/MOBILE-E2E-ANDROID-VS-IOS-SPEED.md`.
- **60** Media engine docs — current status. Owns `apps/mobile/modules/podverse-media-engine/README.md`, `apps/mobile/modules/podverse-media-engine/GO-NO-GO.md`, `apps/mobile/modules/podverse-media-engine/CARPLAY-ENTITLEMENT.md`, `apps/mobile/modules/podverse-media-engine/NATIVE-CACHE-SPIKE-IOS.md`, `apps/mobile/modules/podverse-media-engine/NATIVE-CACHE-SPIKE-ANDROID.md`, `apps/mobile/modules/podverse-media-engine/CARPLAY-SIMULATOR-CHECKLIST.md`, `apps/mobile/modules/podverse-media-engine/ANDROID-AUTO-DHU-CHECKLIST.md`, `apps/mobile/modules/podverse-media-engine/ANDROID-AUTO-DECLARATION.md`.
- **70** Add by RSS restatements. Owns `docs/features/ADD-BY-RSS.md`.
- **71** OPML archive sentence. Owns `docs/features/OPML.md`.
- **80** Delete the Boostbox registry spec. Owns `docs/v4v/boostbox/BOOSTBOX-REGISTRY-SPEC.md`.
- **81** Merge the MetaBoost flow diagram into the LNURL guide. Owns `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md`, `docs/v4v/bitcoin/lnd/V4V-BITCOIN-LN-SETUP-DIAGRAM.md`, `docs/v4v/bitcoin/lnd/V4V-METABOOST-FLOW.md`.
- **82** Name the Value4Value task pages on the index. Owns `docs/v4v/DOCS-V4V.md`.
- **83** Drop the duplicate Alby steps from the Nigiri guide. Owns `docs/v4v/bitcoin/lnd/LOCAL-LIGHTNING.md`.
- **90** Image shrink service. Owns `docs/image-shrinking/SERVICE.md`, `docs/image-shrinking/CACHE-RECHECK.md`, `docs/image-shrinking/ARCHITECTURE/02-CACHE-RECHECK.md`, `docs/image-shrinking/ARCHITECTURE/01-FLOW.md`, `docs/image-shrinking/ARCHITECTURE/03-DELETION-ORPHANS.md`.
- **91** Image shrink testing. Owns `docs/image-shrinking/TESTING.md`.
- **100** Keep the platform task pages and trim the alpha triage walkthrough. Owns `docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md`.
- **110** Rebranding page wordmarks. Owns `docs/development/REBRANDING-CDN.md`.
- **120** Dependabot page. Owns `docs/repo-management/DEPENDABOT.md`.
- **121** GitHub labels catalog. Owns `docs/repo-management/GITHUB-LABELS.md`.
- **122** Branch protection page. Owns `docs/repo-management/BRANCH-PROTECTION.md`.
- **130** Nix wrapper page. Owns `docs/development/tooling/CURSOR-NIX-WITH-ENV.md`.
- **131** Npm audit allowlist. Owns `docs/development/security/NPM-AUDIT-ALLOWLIST.md`.
- **132** OpenAPI PR checklist. Owns `docs/development/OPENAPI-PR-CHECKLIST.md`.
- **133** Lockfile contributing link. Owns `docs/development/tooling/LOCKFILE-LINUX.md`.
- **140** Architecture page. Owns `docs/architecture/ARCHITECTURE.md`.
- **141** Localization page. Owns `docs/localization/I18N.md`.
- **142** RSS archive pages. Owns `docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md`, `docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md`.
- **150** API env catalog: required-variable note. Owns `apps/api/ENV.md`.
- **151** Workers env catalog: drop missing module paths. Owns `apps/workers/ENV.md`.
- **152** Management-web env catalog: fix two paths. Owns `apps/management-web/ENV.md`.
- **153** Lighthouse env catalog: committed template paths. Owns `tools/web-perf/lighthouse/docker/env/ENV.md`.
- **154** Delete the empty QA env page. Owns `tools/qa/ENV.md`.
- **160** Faker doc links. Owns `tools/qa/docs/faker/01-architecture.md`, `tools/qa/docs/faker/08-llm-skills.md`.
- **161** Faker membership tier label. Owns `tools/qa/docs/faker/03-lookup-tables.md`, `tools/qa/docs/faker/04a-account-core.md`, `tools/qa/docs/faker/04c-account-membership.md`, `tools/qa/docs/faker/04e-account-devices-purchases.md`.
- **170** Media player decision matrix pointers. Owns `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`.
- **190** Keep the mobile contributor guide and drop the release-runbook repeat. Owns `apps/mobile/APPS-MOBILE.md`.
- **200** One Kubernetes entry page. Owns `infra/k8s/INFRA-K8S.md`, `infra/k8s/K8S.md`.
- **201** CI Docker page matches the compose file. Owns `infra/docker/ci/INFRA-DOCKER-CI.md`.
- **210** QA tools page becomes a short pointer. Owns `tools/qa/TOOLS-QA.md`.
- **211** Web performance index: the two working commands. Owns `tools/web-perf/TOOLS-WEB-PERF.md`.
- **212** Bundle analyzer page: the web command. Owns `tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md`.
- **213** Lighthouse page: logged-out runbook. Owns `tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md`.
- **214** Delete the web performance comparison notes. Owns `tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework-summary.md`, `tools/web-perf/bundle-analyzer/reports/web/bundle-report-001-monorepo-migration-and-helpers-rewrite-summary.md`, `tools/web-perf/bundle-analyzer/reports/web/bundle-report-003-i18n-locale-optimization-summary.md`, `tools/web-perf/bundle-analyzer/reports/web/bundle-report-004-post-joi-client-removal-summary.md`, `tools/web-perf/bundle-analyzer/reports/web/bundle-report-005-lazy-loading-continued-summary.md`.
- **222** Local env page. Owns `docs/development/env/LOCAL-ENV-OVERRIDES.md`.

## Phase 2 — Pages that follow a saved path

14 prompts. Cursor Grok 4.7, reasoning high.

- **12** Remote GitOps page. After 10. Owns `docs/development/k8s/REMOTE-K8S-GITOPS.md`.
- **84** Drop restated setup from the LNURL guide. After 81. Owns `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md`.
- **181** i18n catalog pointer. After 141. Owns `packages/i18n-catalog/PACKAGES-I18N-CATALOG.md`, `packages/i18n-catalog/README.md`.
- **182** Playback-core matrix link. After 170. Owns `packages/playback-core/PACKAGES-PLAYBACK-CORE.md`.
- **183** Planning-workspace context pages. After 140. Owns `.llm/LLM.md`, `.llm/context/architecture.md`, `.llm/context/conventions.md`.
- **191** Point the mobile guide's testing section at the E2E how-to. After 190. Owns `apps/mobile/APPS-MOBILE.md`.
- **202** GitHub scripts page points at the label catalog. After 121. Owns `scripts/github/SCRIPTS-GITHUB.md`.
- **203** Publish script index matches the Docker Compose alpha page. After 10. Owns `scripts/publish/README.md`.
- **220** README points at the task pages. After 10. Owns `README.md`.
- **221** Quickstart stays the local-setup page. After 222. Owns `docs/QUICKSTART.md`.
- **223** Development index. After 10. Owns `docs/development/DEVELOPMENT.md`.
- **224** Operations index. After 10, 20. Owns `docs/operations/DOCS-OPERATIONS.md`.
- **225** Contributing points at the task pages. After 10, 132. Owns `docs/development/CONTRIBUTING.md`.
- **226** Proposal links to the publish page. After 10. Owns `docs/proposals/mobile/initial-decisions/DOCS-MOBILE.md`, `docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md`, `docs/proposals/mobile/_master-plan_/phase-1/details/155-workflow-mobile-production.md`.

## Phase 3 — Pages that follow a phase 2 edit

3 prompts. Cursor Grok 4.7, reasoning high.

- **180** App directory docs. After 12, 140, 151. Owns `apps/api/APPS-API.md`, `apps/web/APPS-WEB.md`, `apps/workers/APPS-WORKERS.md`, `apps/management-api/APPS-MANAGEMENT-API.md`, `apps/management-web/APPS-MANAGEMENT-WEB.md`.
- **227** Cursor links to moved docs. After 181. Owns `.cursor/rules/i18n-management.mdc`, `.cursor/rules/infra-k8s.mdc`.
- **228** GitOps page drops the extra Kubernetes link. After 12, 200. Owns `docs/development/k8s/REMOTE-K8S-GITOPS.md`.

## Phase 4 — Archive

One prompt. Cursor Grok 4.7, reasoning low.

- **Close** moves the remaining set files to `.llm/plans/completed/pre-beta-docs-essential/` and ends with the leftover-link search for the Root tab. No product test command.
