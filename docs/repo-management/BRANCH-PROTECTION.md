# Branch Protection and Required Checks

This document describes merge protection for Podverse.

## Configuration Location

Primary configuration lives in GitHub Rulesets:

- GitHub Repository -> Settings -> Rules -> Rulesets

The active ruleset **`develop-protection`** targets **`develop`**, **`main`**, and **`staging`** and requires
`validate` as a status check, plus PR, code review, and branch safety rules (see table below). The
`staging` branch is the preprod / publish-train trigger.

Do not duplicate the same merge policy under Settings -> Branches. Keep Rulesets
as the single source of truth to avoid conflicting enforcement behavior.

## Ruleset: `develop-protection` (covered branches)

**Include ref patterns:** `refs/heads/develop`, `refs/heads/main`, `refs/heads/staging`

| Setting                               | Value      |
| ------------------------------------- | ---------- |
| Require a pull request before merging | Yes        |
| Required approving reviews            | 1          |
| Dismiss stale pull request approvals  | Yes        |
| Require review from Code Owners       | Yes        |
| Require status checks to pass         | Yes        |
| Required status checks                | `validate` |
| Require branches to be up to date     | Yes        |
| Block deletions / non-FF              | Yes        |
| Allow force pushes                    | No         |
| Allow deletions                       | No         |

Bypass: configured teams/integrations in the ruleset (e.g. for automation that must push to these branches with `--no-verify` only where policy allows).

## Local enforcement

`scripts/git-hooks/pre-push` blocks a push of `main`, `staging`, `develop`, or `master`,
including a refspec that names one of those branches from another checkout. A push that only
updates tags is allowed. The refspec check uses `org-shared/llm/hooks/pre-push-protected.sh`.

The same hook accepts a branch whose name starts with `feature/`, `fix/`, `chore/`, `docs/`,
`hotfix/`, `release/`, or `llm/`. A defect uses `fix/`. `bug/` is not a type. Rename
`bug/<slug>` to `fix/<slug>` before the push. Any other name stops the push. In a terminal the
hook offers an override. A non-interactive push has no override and stops.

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

## Vendor-Specific Note

This guide is GitHub-specific (Rulesets, branch protection, required status
checks). Forks hosted on other git platforms (GitLab, Gitea, Bitbucket, etc.)
must configure equivalent protected-branch and required-pipeline/check policies
using that host's native controls.
