**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Branch protection page

Correct the local-hook and `validate` sections of `docs/repo-management/BRANCH-PROTECTION.md`
so they match `scripts/git-hooks/pre-push` and `.github/workflows/ci.yml`. Leave the ruleset
table as it is. The ruleset is stored in GitHub, not in this repo, so this plan does not
rewrite it.

Do not edit `.github/workflows/ci.yml`, the git hooks, or `.gitmessage`.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/repo-management/BRANCH-PROTECTION.md`

## Tests

none

## Release scratchpad

none

Do not append `release-notes/scratchpad.md`. This page does not change a shipped surface.

## Issue

none

This set reorganizes documentation. Do not open a GitHub issue.

## Moves

none

`docs/repo-management/BRANCH-PROTECTION.md` stays at that path. Nothing in this plan is merged
or deleted.

## Leave as they are

Keep these parts of the file word for word:

- The title and the opening sentence
- `## Configuration Location` through the end of the bypass paragraph (the ruleset
  `develop-protection`, the settings table, and the bypass sentence)
- `## Vendor-Specific Note` and its paragraph

Do not add a ruleset export. Do not look up the live ruleset. Do not change a Yes/No in the
table.

Reviewed and not edited:

- `docs/repo-management/DEPENDABOT.md` (plan 120)
- `docs/repo-management/GITHUB-LABELS.md` (plan 121)
- `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md`
- `.github/workflows/ci.yml` (read the `validate` job; do not change it)

## What is wrong today

`## Required Status Checks` says `validate` runs lint, type check, build packages, and build
apps. The job `validate` in `.github/workflows/ci.yml` also runs the migration and contract
checks, installs dependencies, runs mobile unit tests, and runs the OpenAPI check. Type check
runs inside `npm run lint` (`scripts/ci/lint-with-summary.mjs`), not as its own workflow step.
The job's Test step prints that root unit tests, API integration, Playwright, and Maestro stay
local. Mobile unit tests run in the job.

`## Comment-Triggered CI` says CI does not run automatically on pull requests from external
contributors. The workflow's only trigger is `issue_comment`. The job's `if` requires a comment
body that contains `/test` and an author association of `OWNER`, `MEMBER`, or `COLLABORATOR`.
Opening a pull request does not start `validate`, including a pull request from a maintainer.

A comment in that workflow mentions adding `ci-dependabot`. The `if` does not check for that
label. Do not document it.

`## Local Enforcement` matches the hook's protected branches and prefixes. It does not say that
a terminal can override a name outside the prefix list, or that a non-interactive push cannot.
Replace that section so the hook's behavior is the whole description. Keep the `.gitmessage`
sentence.

## Sections to write

Replace `## Local Enforcement`, `## Required Status Checks`, and `## Comment-Triggered CI`
with the two sections below. Delete the Comment-Triggered heading. Its facts live in the
required-check section. Wrap prose at 100 characters.

```markdown
## Local enforcement

`scripts/git-hooks/pre-push` blocks a direct push to `main`, `staging`, or `develop`.

The same hook accepts a branch whose name starts with `feature/`, `fix/`, `chore/`, `docs/`,
`hotfix/`, `release/`, or `llm/`. Any other name stops the push. In a terminal the hook offers
an override. A non-interactive push has no override and stops.

The commit message template (`.gitmessage`) suggests optional GitHub issue references (`#123`).
The hook implementations live in `scripts/git-hooks/`.

## Required status check

The required check is the job `validate` in `.github/workflows/ci.yml`. Opening a pull request
does not start that job. It runs when a comment on the pull request contains `/test` and the
commenter's association is `OWNER`, `MEMBER`, or `COLLABORATOR`. The workflow adds a rocket
reaction to that comment.

The comment the job posts on the pull request names each check:

- Linear migration files valid
- Linear baselines 0004/0005 (vs generator)
- Bootstrap init contract (0001–0005)
- Runtime CREATE EXTENSION guard
- CronJob contract
- Dependencies installed
- Build packages
- Mobile dependencies installed
- Mobile unit tests
- Lint (type-check, ESLint, Prettier; includes apps/mobile ESLint)
- OpenAPI check
- Build apps

The job's Test step does not run root unit tests, API integration, Playwright, or Maestro. That
comment names the local commands. Mobile unit tests run inside `validate`.
```

Do not copy the local-command block from the workflow comment onto this page. Verification docs
own those commands.

Use the heading capitalization above (`## Local enforcement`, `## Required status check`). The
kept headings stay in their current capitalization.

## Links

This file has no markdown links today. Keep paths in backticks. Do not add a link. Inbound
links use this path and stay valid:

- `docs/operations/deploy/ALPHA-DEPLOYMENT.md`
- `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`

Do not edit those files.

## Out of scope

Do not file an issue about the `ci-dependabot` comment or about which GitHub association may
post `/test`. Do not document `.github/workflows/i18n.yml`. It is not the `validate` check.
