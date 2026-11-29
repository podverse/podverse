**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Shared skills that copy cleanly

Copy the Podverse skills whose practice is the same in MetaBoost into the store, apply the listed edits, and delete the Podverse copies. Same-name skills whose paths or examples would be false in one repo stay in Podverse. Plan 23 edits `git-worktree-sibling` in place and does not move it.

## Rows

R3, R4, R7, R12, R30

## Runs after

21

## Files

Created:

- llm-guidance/skills/unit-tests-security-authz-template/SKILL.md
- llm-guidance/skills/styles-import-last/SKILL.md
- llm-guidance/skills/plan-completion/SKILL.md
- llm-guidance/skills/abcmemory/SKILL.md
- llm-guidance/skills/env-file-formatting/SKILL.md
- llm-guidance/skills/unit-test-design-no-overgranularity/SKILL.md
- llm-guidance/skills/prefer-named-exports/SKILL.md
- llm-guidance/skills/ui-component-promotion/SKILL.md
- llm-guidance/skills/abcagentoptimize/SKILL.md
- llm-guidance/skills/abcagentoptimize/transcript_metrics.py
- llm-guidance/skills/documentation-conventions/SKILL.md

Deleted (the Podverse folders, after the store copy exists):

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

none

## Release scratchpad

none

## Issue

none

## Where to write

Same checkout and the same prohibitions as plan 20 while copying files. Do not edit store files that plans 20 and 21 wrote. The commit and push are in `## Git writes`, after the copies are in the tree.

Copy each skill folder's `SKILL.md`. For `abcagentoptimize`, also copy `transcript_metrics.py`. Do not copy `__pycache__`. Delete the Podverse folder, including `__pycache__` when it is present. Then run `./llm-guidance/link-into-consumer.sh` from the Podverse root. Confirm exit 0 and that each moved skill path under `.cursor/skills/` is a symlink into `llm-guidance`.

Do not add a comment that names a plan or says a file was moved. Do not remove `skills/.gitkeep`.

## Copy verbatim

- unit-tests-security-authz-template
- styles-import-last
- plan-completion
- abcmemory

`styles-import-last` names `simple-import-sort/imports`. That is the practice both repos follow from here. MetaBoost's copy names `perfectionist/sort-imports`. Do not keep that plugin name.

`plan-completion` does not mention MetaBoost's `plan-execution-completion-tracking` rule. That rule stays MetaBoost-only. Area D does not put it back into this skill.

## Edits after the copy

`unit-test-design-no-overgranularity`: replace `Podverse logic` with `this repo's logic`.

`env-file-formatting`: in the example list of server keys, delete `METABOOST_*`, and the comma that belongs to it. Leave the other examples.

`prefer-named-exports`: replace `Use in Podverse and Metaboost` with `Use in this repo`. Replace `` `export { Input } from '@podverse/ui'` `` with "export `{ Input }` from the workspace UI package (`packages/ui`)".

`ui-component-promotion`: replace each `@podverse/ui` with `packages/ui`. Leave the `shared-ui-i18n` pointers. That rule stays in each repo under the same name.

`abcagentoptimize`: the prose already says to pass one `--root` per folder open in the window. Replace the sample command with:

```bash
python3 .cursor/skills/abcagentoptimize/transcript_metrics.py --since 2026-10-19 --root . --json
```

Do not name the other repo in the sample. Copy `transcript_metrics.py` unchanged. The directory symlink is what makes that path resolve.

`documentation-conventions`: set frontmatter `name` to `documentation-conventions`. In the description, replace `the Podverse monorepo` with `this repo`. Leave the path-to-filename table, including the workers row. It is the naming pattern. Area D reconciles MetaBoost's separate `single-readme` skill with this file. Do not merge that skill into this one.

## Same names that stay in Podverse

Do not copy or delete these. Area D keeps MetaBoost's file.

- abcdeploysteps
- api
- api-testing
- build-order
- crud-tables-resources
- docker-runtime-workspace-parity
- e2e-authz-matrix
- e2e-crud-state-matrix
- e2e-page-tests
- e2e-readability
- e2e-report-order
- e2e-screenshot-verified-element
- e2e-seed-nano-id-limits
- e2e-url-state-contracts
- entitlement-gating-rollout
- env-defaults-match-code
- env-expiration-naming
- feature-implementation-testing
- git-worktree-sibling
- github
- global
- import-specifiers-tiered
- interactive-prompts
- k8s
- llm-cursor-source
- logging
- management-post-save-navigation
- membership-expiry-ux-contract
- migration-readiness-marker-sync
- modal-layout-contract
- native-deps-platform-mismatch
- npm-audit
- observability
- parallel-plan-execution
- rate-limit-message
- response-ending-make-verify
- reusable-components
- routing-url-params
- sort-prefs-cookie-by-path
- startup-validation-env-order
- styles-source-of-truth
- table-sort-defaults
- tables-support-sorting
- time-format-local
- trust-foundation-schema-only
- ui-e2e-screenshot-report
- unit-test-new-code-gate
- unit-test-priority-confident
- web

Why they stay: the bodies name different apps, schema constants, package catalogs, Docker paths, E2E examples, or command lists. `llm-cursor-source` stays because plan 11 edits the Podverse skill and area D edits the MetaBoost skill. `git-worktree-sibling` stays because the directory name is `podverse_<branch_slug>`; plan 23 adds the submodule line there.

Every other Podverse skill, including the mobile skills and the Podverse-only abc skills, stays in Podverse. Do not move a skill MetaBoost does not already have.

## Git writes

The operator authorized this plan to run the commands below. That is the explicit request. Do not stop for a person to run them. Do not force-push. Do not open a pull request.

After plans 20, 21, and 22 are in the working tree, commit from the Podverse repo root. The store commit is inside the submodule. The Podverse commit records the pointer, the symlink changes, the load contract, and plan 23's worktree edit when that edit is already in the tree.

```bash
git -C llm-guidance add rules skills
git -C llm-guidance commit -m 'Share the rules and skills both repos follow.'
git -C llm-guidance push origin develop
```

Run `git rev-parse --abbrev-ref HEAD` in the Podverse repo. When it is not `feature/shared-org-guidance`, stop. Do not push.

```bash
git add .gitmodules llm-guidance .cursor/rules .cursor/skills docs/development/llm/DOCS-DEVELOPMENT-LLM.md
git commit -m 'Load shared LLM guidance and drop the Podverse copies that moved.'
git push -u origin HEAD
```

Push `llm-guidance` `develop` before the Podverse push, so the recorded submodule commit is already on the remote. Do not push Podverse `develop`, `staging`, or `main`.

## Reuse

The parity source is the current Podverse skill. MetaBoost text is not merged in.
