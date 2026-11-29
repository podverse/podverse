**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Shared rule boundaries

Split three Podverse rules into a shared body and a Podverse remainder, and put the updated source-of-truth rule in the store. Plan 20 has already moved the rules that copy cleanly.

## Rows

R3, R4, R6, R7, R12, R21, R30

## Runs after

20

## Files

- llm-guidance/rules/abcmemory-vocabulary.mdc
- llm-guidance/rules/public-repo-no-secrets.mdc
- llm-guidance/rules/operator-only-git-operations.mdc
- llm-guidance/rules/llm-cursor-source.mdc
- .cursor/rules/abcmemory-vocabulary.mdc
- .cursor/rules/abcmemory-vocabulary-podverse.mdc
- .cursor/rules/public-repo-no-secrets.mdc
- .cursor/rules/public-repo-no-secrets-podverse.mdc
- .cursor/rules/operator-only-git-operations.mdc
- .cursor/rules/operator-only-git-operations-podverse.mdc
- .cursor/rules/llm-cursor-source.mdc

The four `llm-guidance/rules/` paths are new store files. The three `*-podverse.mdc` paths are new Podverse files. The four existing `.cursor/rules/` paths without the `-podverse` suffix are deleted after the store file is written. The link script recreates those four names as symlinks.

## Tests

none

## Release scratchpad

none

## Issue

none

## Where to write

Same checkout and the same prohibitions as plan 20. Plan 20's moves are already in the tree. Do not edit those store files. Do not commit.

Write the four store files, write the three Podverse remainder files, delete the four Podverse sources, then run `./llm-guidance/link-into-consumer.sh` from the Podverse root. Confirm exit 0. The three `*-podverse.mdc` files stay normal files. `llm-guidance-load.mdc` stays a normal file.

Do not add a comment that names a plan or says a file was moved.

## abcmemory vocabulary

Shared `llm-guidance/rules/abcmemory-vocabulary.mdc` starts as the current Podverse `.cursor/rules/abcmemory-vocabulary.mdc`, including its frontmatter.

Keep `## abcmemory`, `## abcremember`, `## next`, and `## r`.

Under `## abc* commands`, keep the two intro paragraphs (every abc command is a skill, and a new command is a new skill). Keep the line `These hold even before the skill is read:` and only these bullets:

- **abcdeploysteps**
- **abcagentoptimize**

Delete the other bullets in that list. Delete `## legacy app` and `## livestreams` through the end of the file.

New Podverse file `.cursor/rules/abcmemory-vocabulary-podverse.mdc`:

```markdown
---
description: Podverse abc command catalog, legacy app, and livestreams
alwaysApply: true
---

# Podverse abc vocabulary

Also follow **abcmemory-vocabulary**. These hold even before the skill is read.
```

Then the deleted bullets (abcplan, abcissue, abcdeployrun, abcresume, abccommitmsg, abcbranchesmerge, abctriagereply), then `## legacy app` and `## livestreams` copied from the current Podverse file. Do not rewrite those sections.

## Public repo secrets

Shared `llm-guidance/rules/public-repo-no-secrets.mdc` starts as the current Podverse file, including its frontmatter.

Delete these parts from the shared file:

- The bullet that starts `v4 rehearsal output`.
- The paragraph that starts `The one account that may appear`.
- The sentence `Signing material for mobile stays on EAS`.
- The two sentences in `## Fine to commit` that name `apps/mobile/eas.json`. Keep the sentence that starts `Product identifiers are not credentials`.

In the personal-information bullet, replace `` `contact@podverse.fm` `` with "a published company contact address".

In `## When unsure`, the last sentence is `Prefer SOPS or the operator's home config over the git tree.`

New Podverse file `.cursor/rules/public-repo-no-secrets-podverse.mdc` is `alwaysApply: true`. Description: `Podverse rehearsal account, v4 output, and mobile signing`. Opening sentence: `Also follow **public-repo-no-secrets**.` Then paste back the deleted bullet, paragraph, EAS sentence, and `eas.json` sentences unchanged.

## Operator-only git

The current Podverse file has no frontmatter. The shared file needs frontmatter so both checkouts load it. MetaBoost's copy is already `alwaysApply: true`. Use:

```markdown
---
description: Git and gh write operations are operator-only; agents implement locally and give copy-paste commands.
alwaysApply: true
---
```

Then the Podverse body, with these edits:

- Replace `` `gh issue create` is allowed only under the **plan-github-issue** exception below. `` with `` `gh issue create` is not allowed unless a rule in this repo says so. ``
- In the numbered step that mentions a PR target, replace `` `staging` for Podverse publish tags `` with "the branch this repo publishes from".
- Delete the whole `## Exception` section (plan-github-issue, abcbranchesmerge, abcdeployrun, and the v4 migration prompts).
- In `## Related`, the github bullet is `**github** skill — no agent merges, comments, or closes`. Keep the user-rule bullet and the argocd bullet.

New Podverse file `.cursor/rules/operator-only-git-operations-podverse.mdc` is `alwaysApply: true`. Description: `Podverse exceptions to operator-only git`. Opening sentence: `These exceptions apply in this repo on top of **operator-only-git-operations**.` Then the deleted `## Exception` section, unchanged.

## Source of truth rule

Do not edit `.cursor/skills/llm-cursor-source/SKILL.md`. Plan 11 adds the shared-org section there. This rule matches that section. Write this file to `llm-guidance/rules/llm-cursor-source.mdc` and delete `.cursor/rules/llm-cursor-source.mdc`:

```markdown
---
description: AI guidance source of truth is the repo .cursor tree plus the llm-guidance submodule
globs:
  - ".cursor/skills/**"
  - ".cursor/rules/**"
  - ".cursor/prompts/**"
  - ".cursor/hooks/**"
  - ".cursorrules"
  - "llm-guidance/**"
alwaysApply: true
---

# LLM / Cursor source of truth

Committed repo-only authoring guidance lives only in:

- `.cursor/skills/**`
- `.cursor/rules/**`
- `.cursor/prompts/**`
- `.cursor/hooks/**` and `.cursor/hooks.json` (when present)
- `.cursorrules`
- `.cursorignore`

Shared LLM guidance is authored in the `llm-guidance` submodule. This checkout loads it through symlinks. It is not a second copy under `.cursor/`.

## Shared LLM guidance

Shared LLM guidance is the `llm-guidance` submodule. Author those rules, skills, and prompts in that repo.

This checkout loads them through symlinks in `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts` that `llm-guidance/link-into-consumer.sh` creates.

A clone or worktree needs `git submodule update --init --recursive` before `llm-guidance/MARKER` is present. There is no generated copy of the shared files.

A body edit is a commit in llm-guidance and a submodule pointer update here. A new or removed shared file also needs `./llm-guidance/link-into-consumer.sh` from this repo root, and the symlink change committed here.

`.cursor/rules/llm-guidance-load.mdc` stays a normal file in this repo.

When you change repo-only AI guidance, commit and push only the repo-only paths above. When you change shared guidance, commit it in the llm-guidance repo and update this repo's submodule pointer.

Contributor policy: [docs/development/llm/DOCS-DEVELOPMENT-LLM.md](docs/development/llm/DOCS-DEVELOPMENT-LLM.md).
```

Area D deletes MetaBoost's normal `llm-cursor-source.mdc` and runs the link script. Area D still updates MetaBoost's skill and MetaBoost's contributor doc. Area D does not rewrite this store file.

## Reuse

The parity source is the current Podverse rule. The shared body is that text with the repo-only sections removed. The Podverse remainder is those sections, not a rewrite.
