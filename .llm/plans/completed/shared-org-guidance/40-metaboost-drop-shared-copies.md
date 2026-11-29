**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# MetaBoost drops its copies of shared guidance

Delete the MetaBoost files whose names plans 20–22 put in the llm-guidance store, keep the MetaBoost-only sentences those shared bodies do not contain, and run the link script. Do not rewrite a store file. Podverse text in the store is the shared body.

## Rows

R3, R4, R7, R12, R30

## Runs after

12, 22

Plan 22 runs after 21 and 20, so the store already holds every shared rule and skill. Plan 12 has created MetaBoost branch `llm/guidance` and the submodule. When that branch does not exist, stop and report that plan 12 has not created it. Do not create a different branch.

## Files

All paths are in `/Users/mitcheldowney/repos/pv/metaboost`.

New normal files:

- .cursor/rules/abcmemory-vocabulary-metaboost.mdc
- .cursor/rules/operator-only-git-operations-metaboost.mdc
- .cursor/rules/e2e-suite-title-auth-mode.mdc

Edited:

- .cursor/skills/single-readme/SKILL.md
- .cursor/rules/single-readme.mdc

Deleted when they are still normal files or normal directories. The link script then creates symlinks for the store names. `abcagentoptimize` includes `transcript_metrics.py`. Delete that directory too. Do not delete `__pycache__` by hand if the directory delete already removes it.

- .cursor/rules/architecture-tier-dependencies.mdc
- .cursor/rules/avoid-type-assertions.mdc
- .cursor/rules/build-order-doc-sync.mdc
- .cursor/rules/css-custom-properties-no-var-fallbacks.mdc
- .cursor/rules/documentation-updates.mdc
- .cursor/rules/env-expiration-naming.mdc
- .cursor/rules/env-file-formatting.mdc
- .cursor/rules/eqeqeq-strict-equality.mdc
- .cursor/rules/fish-operator-commands.mdc
- .cursor/rules/github-actions-yaml.mdc
- .cursor/rules/import-specifiers-tiered.mdc
- .cursor/rules/infra-k8s.mdc
- .cursor/rules/markdown-formatting.mdc
- .cursor/rules/nix-terminal-wrapper.mdc
- .cursor/rules/no-runtime-change-schema-phase.mdc
- .cursor/rules/openapi-sync.mdc
- .cursor/rules/plan-creation.mdc
- .cursor/rules/semicolons-required.mdc
- .cursor/rules/startup-validation-env-order.mdc
- .cursor/rules/test-timeout-budget.mdc
- .cursor/rules/type-imports-separate-line.mdc
- .cursor/rules/e2e-suite-title.mdc
- .cursor/rules/e2e-run-with-make-only.mdc
- .cursor/rules/app-internal-import-aliases.mdc
- .cursor/rules/app-local-ui-wrappers.mdc
- .cursor/rules/prefer-shared-ui-web-management.mdc
- .cursor/rules/config-type-safety.mdc
- .cursor/rules/abcmemory-vocabulary.mdc
- .cursor/rules/public-repo-no-secrets.mdc
- .cursor/rules/operator-only-git-operations.mdc
- .cursor/rules/llm-cursor-source.mdc
- .cursor/skills/unit-tests-security-authz-template/
- .cursor/skills/styles-import-last/
- .cursor/skills/plan-completion/
- .cursor/skills/abcmemory/
- .cursor/skills/env-file-formatting/
- .cursor/skills/unit-test-design-no-overgranularity/
- .cursor/skills/prefer-named-exports/
- .cursor/skills/ui-component-promotion/
- .cursor/skills/abcagentoptimize/
- .cursor/skills/documentation-conventions/

## Tests

none. Agent guidance. The link script's shell test stays in plan 10.

## Release scratchpad

none

## Issue

none

## Where to write

Edit `/Users/mitcheldowney/repos/pv/metaboost` on `llm/guidance`. Do not edit the Podverse tree. Do not edit store bodies, `MARKER`, `link-into-consumer.sh`, or `test/link-into-consumer.sh`. Do not edit `.cursor/rules/llm-guidance-load.mdc`. Do not edit `.cursorrules` (plan 42), `docs/development/llm/DOCS-DEVELOPMENT-LLM.md` or `.cursor/skills/llm-cursor-source/SKILL.md` (plan 41), or `.cursor/skills/git-worktree-sibling/SKILL.md` (plan 43). Do not edit `.cursorignore`. Do not edit `eslint.config.mjs` or `package.json`. Do not commit MetaBoost. Do not wire PartyTime. Do not edit the offshoot reminder files.

Do not add a comment that names a plan or says a file was moved.

## Store must be present before any delete

Read these paths in the MetaBoost checkout:

- llm-guidance/MARKER
- llm-guidance/rules/plan-creation.mdc
- llm-guidance/rules/llm-cursor-source.mdc
- llm-guidance/skills/documentation-conventions/SKILL.md
- llm-guidance/skills/abcagentoptimize/transcript_metrics.py

When any path is missing, do not delete a local file and do not copy files out of the Podverse working tree. The operator authorized this plan to publish the store and fast-forward the submodule. That is the explicit request. Do not stop for a person to run them. Do not force-push.

From the Podverse repo root:

```bash
git -C llm-guidance push origin develop
```

From the MetaBoost repo root, on `llm/guidance`:

```bash
git -C llm-guidance fetch origin develop
git -C llm-guidance checkout develop
git -C llm-guidance pull --ff-only origin develop
```

Read the five paths again. When they are readable, continue. When they are not, stop with the error. Do not commit MetaBoost in this plan.

## Remainder files

Write these three files before deleting. They stay normal files. The link script must not replace them, because their names are not in the store.

`.cursor/rules/abcmemory-vocabulary-metaboost.mdc`:

```markdown
---
description: MetaBoost abcdeploysteps applies only to this repo and only to alpha
alwaysApply: true
---

# MetaBoost abc vocabulary

Also follow **abcmemory-vocabulary**. These hold even before the skill is read.

- **abcdeploysteps** applies in this repo only when the repo word is `metaboost`. Only alpha is in use. Alpha means `alpha.metaboost.cc`. This repo has no mobile app.
```

The shared vocabulary already says `abcdeploysteps` writes a checklist and does not deploy. This file adds the repo limit. The long procedure stays in `.cursor/skills/abcdeploysteps/SKILL.md`, which this plan does not edit.

`.cursor/rules/operator-only-git-operations-metaboost.mdc`:

```markdown
---
description: MetaBoost publish workflows stay operator-only
alwaysApply: true
---

# MetaBoost operator-only git

Also follow **operator-only-git-operations**.

Do not run a command that triggers **Publish (main)** or Metaboost signing publish. Publish tags for this repo come from `staging`.
```

`.cursor/rules/e2e-suite-title-auth-mode.mdc`:

```markdown
---
description: MetaBoost E2E suite titles name the non-default auth mode
globs:
  - "apps/web/e2e/**/*.spec.ts"
  - "apps/management-web/e2e/**/*.spec.ts"
alwaysApply: false
---

# E2E suite title auth mode

Also follow **e2e-suite-title**.

When the spec runs in a non-default auth mode, end the top-level suite title with `(admin_only_email)` or `(user_signup_email)`. Do not use the word "mode". Default `admin_only_username` has no suffix.
```

Those two modes still exist (`ACCOUNT_SIGNUP_MODE` in `apps/web/playwright.e2e-server-env.ts`). The shared `e2e-suite-title` rule does not carry this suffix. Do not put the suffix back into the store file.

No `public-repo-no-secrets-metaboost.mdc`. MetaBoost's local copy repeats mobile signing sentences (`eas credentials`, `apps/mobile/eas.json`). This repo has no mobile app. The shared file already omits those sentences and keeps the personal-information rule. Deleting the local file is the whole change for that name.

## single-readme

Keep both single-readme files. Do not move them into the store. The shared `documentation-conventions` skill already states one root `README.md`, full-path doc names, and plan index names `00-master-plan.md` and `00-overview.md`.

At the top of the body of `.cursor/skills/single-readme/SKILL.md` and of `.cursor/rules/single-readme.mdc`, add this sentence and leave the existing prohibitions in place:

Full-path documentation names and plan index names are **documentation-conventions**. This file keeps two Metaboost checks: one `README.md`, at the repo root, and one `INDEX.md`, at `.cursor/skills/INDEX.md`.

Do not copy the shared skill's path table into these files.

## Delete, then link

Delete each path in the deleted list when it is a normal file or a normal directory. When it is already a symlink whose target contains `llm-guidance`, leave it.

Then run this once from the MetaBoost repo root:

```bash
./llm-guidance/link-into-consumer.sh
```

Confirm the script exits 0. Confirm each deleted store name under `.cursor/rules/` and `.cursor/skills/` is a symlink whose target contains `llm-guidance`. Confirm the three remainder files, both single-readme files, and `.cursor/rules/llm-guidance-load.mdc` are normal files.

These same names stay normal files. Do not delete them. They are not in the store:

- .cursor/rules/e2e-seed-id-text-limits.mdc
- .cursor/rules/end-with-targeted-make-report-verify.mdc
- .cursor/rules/release-notes-suggest.mdc
- .cursor/rules/shared-ui-i18n.mdc

`styles-import-last` in the store names `simple-import-sort/imports`. MetaBoost `eslint.config.mjs` still uses `perfectionist/sort-imports`. Do not change that config and do not edit the store skill. The later practice sweep owns the plugin alignment.

`plan-execution-completion-tracking.mdc` stays. Do not fold it into the shared `plan-completion` skill. `openapi-sync.mdc` in the store does not point at the `swagger-openapi` skill. That skill stays local. Do not add the pointer to the store rule.

## Reuse

The shared body is the store file plans 20–22 wrote. This plan only removes the MetaBoost duplicate and links it. MetaBoost sentences that the shared body does not contain live in the three remainder files above, or in a file this plan does not delete.
