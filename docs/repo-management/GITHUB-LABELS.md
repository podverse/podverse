# GitHub labels

Names, colors, and descriptions are the org list in
[org-shared](https://github.com/podverse/org-shared/blob/main/docs/LABELS.md). Sync them from a
checkout of that repo:

```bash
gh auth login
../org-shared/labels/sync-labels.sh --repo podverse/podverse
../org-shared/labels/sync-labels.sh --apply --repo podverse/podverse
```

The script creates and updates this repo's labels. It prints labels that are not in the org list
and leaves them in place.

## Who applies labels

### Vulnerability scanner

`.github/workflows/vulnerability-scanner.yml` applies `security` and `dependencies` to each issue
it creates. It also applies one priority label from the advisory severity: `critical` →
`priority:critical`, `high` → `priority:high`, `moderate` → `priority:medium`, `low` →
`priority:low`. Any other severity gets no priority label.

### Renovate

The shared Renovate preset applies `dependencies` to every update, `major` on major updates, and
`security` on security fixes. See [Renovate](RENOVATE.md).

### PR labeler

`.github/workflows/pr-labeler.yml` runs on `pull_request_target` (`opened`, `synchronize`) and
applies:

- `packages` for `packages/`
- `apps` for `apps/`
- `docs` for `docs/`
- `infra` for `infra/`
- `ci` for `.github/`
- `scripts` for `scripts/`
- `tools` for `tools/`
- `i18n` when the path contains `/i18n/`

`llm` is applied by hand.

### Issue templates

Front matter on the template applies the label when the issue is opened:

- Bug Report → `bug`
- Feature Request → `enhancement`
- Technical Improvement → `technical-improvement`
- Infrastructure → `infra`
- Documentation → `docs`
- Question → `question`

### By hand

People apply the remaining labels, including `duplicate`, `invalid`, `wontfix`, `blocked`,
`more info needed`, `task`, `accessibility`, `documentation`, `translations`, `docker`,
`published: awaiting verification`, `triage-bot`, `env:alpha`, `env:beta`, and `env:prod`. Any
label can also be applied by hand.
