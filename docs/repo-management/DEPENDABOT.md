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
