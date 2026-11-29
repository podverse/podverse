**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# MetaBoost guidance that stays

Add the submodule init line to the MetaBoost worktree skill. Leave every other MetaBoost-only guidance file where it is. Do not add a MetaBoost practice to the store. Plans 40–42 already drop the shared copies, update the source-of-truth docs, and align plan length.

## Rows

R6, R21, R30

## Runs after

12, 40, 41, 42

The worktree edit does not read those plans' files. The operator commit at the end of this plan is for the whole MetaBoost branch, so this plan runs after those edits are in the tree.

## Files

All paths are in `/Users/mitcheldowney/repos/pv/metaboost`:

- .cursor/skills/git-worktree-sibling/SKILL.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Where to write

Edit `/Users/mitcheldowney/repos/pv/metaboost` on `llm/guidance`. When that branch does not exist, stop and report that plan 12 has not created it.

Do not edit the Podverse tree while editing the skill. Do not edit the store, `MARKER`, or `link-into-consumer.sh`. Do not edit `.cursor/rules/llm-guidance-load.mdc`. Do not edit `.cursorrules` or `.cursorignore`. Do not commit inside `llm-guidance/`. Do not wire PartyTime. Do not edit the offshoot reminder files. Do not add a comment that names a plan. The MetaBoost commit and push are in `## Git writes`, after the skill edit.

## Worktree submodule

In `.cursor/skills/git-worktree-sibling/SKILL.md`, under `## Create a worktree`, after the first `git worktree add` example (the block that ends with `git worktree add ../metaboost_feature_my_feature feature/my-feature`), add this paragraph and command. Do not rename the section. Do not change the `metaboost_<branch_slug>` paths.

A new worktree does not populate the llm-guidance submodule. From the new worktree root, before agent work in that window:

```bash
git submodule update --init --recursive
```

Do not add the paragraph under `## Remove a worktree`. This skill has no `## Plan sets in a worktree` section. Do not create one. MetaBoost has no `scripts/abcplan/` runner, and that section in Podverse is about abcplan worktrees.

## No store additions

Do not copy any MetaBoost-only rule or skill into `llm-guidance/`. Podverse has no equivalent file for the names below, and the bodies are still MetaBoost's: they name MetaBoost helpers, catalogs, component paths, publish hosts, or a practice Podverse has not adopted. Putting one in the store would load it in Podverse. They stay normal files in this repo.

Rules:

- api-no-pii-credentials-in-responses
- commands-from-metaboost-root
- i18n-locale-language
- path-casing-imports
- plan-execution-completion-tracking
- single-readme

Skills:

- argocd-gitops-push
- avoid-line-height
- avoid-unknown-types
- avoid-unused-props-vars
- avoid-wrapper-elements
- button-loading-async
- catch-unused-error
- database-schema-naming
- e2e-permission-actor-matrix
- focus-outline-visible
- generate-data-sync
- helpers-requests-req-pattern
- i18n
- linear-baseline-gz-sync
- linear-db-migrations
- local-docker-env-alignment
- management-edit-breadcrumbs
- management-edit-page-tabs
- nested-resource-prefix-naming
- password-strength-on-set-update
- path-casing-imports
- plan-files-convention
- roles-schema-sync
- single-focus-indicator
- single-readme
- storybook-component-docs
- swagger-openapi
- tab-active-state-url-match
- typeorm-orderby-property-names
- unit-tests-confident-granularity
- unit-tests-risk-first
- use-form-component

`api-no-pii-credentials-in-responses` names `userToJson`, `userToPublicSummary`, and `managementUserToJson`. `path-casing-imports` names MetaBoost `packages/ui` component directories, including `bucket`. `commands-from-metaboost-root` is this repo's pair to Podverse `commands-from-monorepo-root`, which stays in Podverse. `i18n-locale-language` globs this repo's `i18n/originals` tree. `swagger-openapi` stays local because the shared `openapi-sync` rule does not point at it.

Same-name skills that plans 20–22 left in each repo stay as MetaBoost's own files. Do not replace them with the Podverse text. That includes `git-worktree-sibling` apart from the paragraph above, `llm-cursor-source` apart from plan 41, and `global` and `plan-files-convention` apart from plan 42.

Also leave these in place. Do not turn them into symlinks.

- `.cursorignore`. It ignores `docs/development/llm/LLM-HISTORY-WORKFLOW-ARCHIVE.md`. Podverse's file ignores mobile build output. They stay separate.
- `.cursor/prompts/CURSOR-PROMPTS.md` and `.cursor/prompts/.gitkeep`. No prompt moves. The store `prompts/` directory stays empty of bodies from this set.
- `.cursor/hooks/CURSOR-HOOKS.md` and `.cursor/hooks/.gitkeep`. The text matches Podverse. The store `hooks/` directory stays empty.
- `.cursor/skills/CURSOR-SKILLS.md` and `.cursor/skills/INDEX.md`. The link script only links a skill folder that contains `SKILL.md`. These indexes stay.
- `.cursor/rules/CURSOR-RULES.md`.
- `.cursor/rules/llm-guidance-load.mdc`.
- `AGENTS.md`. Its opening still says authoritative guidance lives under `.cursor/` and `.cursorrules`. Do not open it for this sentence.

## Git writes

The operator authorized this plan to commit and push MetaBoost branch `llm/guidance`. That is the explicit request. Do not stop for a person to run it. Do not force-push. Do not open a pull request.

After plans 40, 41, and 42 are in this working tree, run `git rev-parse --abbrev-ref HEAD` in the MetaBoost checkout. When it is not `llm/guidance`, stop. Do not push.

When `.gitmodules` and the `llm-guidance` gitlink are already committed, leave them out of `git add`. When `git -C llm-guidance status` shows uncommitted files inside the submodule, stop. This plan does not commit store changes.

```bash
git add .gitmodules llm-guidance .cursor .cursorrules docs/development/llm/DOCS-DEVELOPMENT-LLM.md
git commit -m 'Load shared LLM guidance and keep Metaboost-only guidance local.'
git push -u origin HEAD
```

Do not push MetaBoost `develop` or `main`. Do not commit the Podverse move of this plan set to `completed/`.

## Reuse

The worktree paragraph matches plan 23 and plan 10: a worktree does not run `git submodule update` on its own. The directory name stays `metaboost_<branch_slug>`.
