**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Dependabot page

Replace `docs/repo-management/DEPENDABOT.md` with a short procedure that matches
`.github/dependabot.yml`. The yml stays the list of ecosystems, groups, ignore rules, and
limits. The page tells an operator how to work with the pull requests.

Do not edit `.github/dependabot.yml`. Do not edit workflows, scripts, issue templates, or
`.github/PULL_REQUEST_TEMPLATE.md`.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/repo-management/DEPENDABOT.md`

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

`docs/repo-management/DEPENDABOT.md` stays at that path. Nothing in this plan is merged or
deleted.

## Leave as they are

Reviewed and not edited:

- `docs/repo-management/GITHUB-LABELS.md` (plan 121)
- `docs/repo-management/BRANCH-PROTECTION.md` (plan 122)
- `.github/ISSUE_TEMPLATE/` (six templates and `config.yml`)
- `.github/PULL_REQUEST_TEMPLATE.md`
- `.github/dependabot.yml`

The templates are the forms GitHub shows. They are the short path for filing. The pull request
template's OpenAPI checklist matches the `openapi:check` step in `.github/workflows/ci.yml`.

## What is wrong today

`docs/repo-management/DEPENDABOT.md` restates the yml and the restatement is false:

- It documents a `dev-dependencies` group. The yml has `production-minor-patch` and
  `typescript-ecosystem` only, and `allow` is production dependencies.
- It says Docker ignores odd Node majors. The yml ignores the official `node` image entirely
  (`dependency-name: "node"` on each Docker entry).
- It says `@types/node` ignores odd majors only. The yml also ignores not-yet-adopted lines,
  including `26.x`.
- It says every ecosystem runs Monday at 08:00 America/Chicago. Only the npm entry sets
  `day`, `time`, and `timezone`. Docker and GitHub Actions set `interval: weekly` only.
- The Node release calendar (18 through 26, with end dates) is a second copy of the public
  schedule. It is already behind the pin in root `.nvmrc`.

Drop those sections. Do not replace them with a new calendar.

## Page to write

Replace the file with the following. The `~~~~` fence is the plan wrapper. The file starts at
the `# Dependabot` heading. Wrap prose at 100 characters. Keep the bash fence.

~~~~markdown
# Dependabot

Dependabot opens pull requests against `develop`. The configuration is
[`.github/dependabot.yml`](/.github/dependabot.yml). That file is the list of ecosystems,
groups, ignore rules, and limits. This page is how to work with the pull requests.

## Schedule

npm checks run weekly on Monday at 08:00 America/Chicago. Docker and GitHub Actions are
weekly and do not set a day or time in the file. Security updates open when GitHub publishes
them and do not wait for the weekly run.

## What the file decides

- npm updates are production dependencies. Vulnerabilities in dev dependencies stay visible as
  alerts on the Security tab. The open pull request limit is 10. The label is `dependencies`.
  Commit messages use the prefix `chore(deps)`. The groups are `production-minor-patch` and
  `typescript-ecosystem`.
- Docker is one entry per app directory in the file. Labels are `dependencies` and `docker`.
  Updates to the official `node` image are ignored. Node moves when the root `.nvmrc`, CI, and
  Dockerfiles move together. The root `.nvmrc` is the pin.
- GitHub Actions uses directory `/` and the label `dependencies`. The PR labeler also adds `ci`
  when the pull request changes `.github/`. See [GitHub Labels](GITHUB-LABELS.md).

## Working with the pull requests

Close a pull request you do not want:

```bash
gh pr close <number> --comment "Closing: reason"
```

Closing one pull request does not change the configuration. Add an `ignore` entry in
`.github/dependabot.yml` when that dependency should stay closed.

Rebase from a comment on the pull request with `@dependabot rebase`. To run a check outside the
schedule, open <https://github.com/podverse/podverse/network/updates> and use Check for updates.

After you change `.github/dependabot.yml`, merge that change to `develop`. Pull requests that
are already open stay open until someone closes them. Later runs follow the edited file.

## Related

- [GitHub Labels](GITHUB-LABELS.md)
~~~~

## Links

Same-directory link to `GITHUB-LABELS.md`. Repo-root link to `/.github/dependabot.yml`. Do not
link `docs/development/CONTRIBUTING.md` or `/.github/workflows`. Those links are on the page
today and leave with the sections that used them. No inbound URL changes, because this path
stays.

## Out of scope

Do not document Renovate. Do not copy ignore-version lists or Docker directory paths out of the
yml. Do not file an issue about dependency policy.
