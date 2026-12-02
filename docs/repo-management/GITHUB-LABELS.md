# GitHub Labels

Names, colors, and descriptions for every label `scripts/github/setup-all-labels.sh` creates.
That script is the source of truth. This page lists them and shows which workflow applies them.

Recreate or refresh the set with:

```bash
gh auth login
./scripts/github/setup-all-labels.sh
```

The script creates missing labels and updates a label whose color or description changed. When
the repo has labels the script does not define, it lists them. In a terminal it can delete those
extras. Deleting a label does not remove it from issues or pull requests that already have it.

## GitHub defaults

| Label       | Color   | Description                                 |
| ----------- | ------- | ------------------------------------------- |
| bug         | #990000 | Something isn't working                     |
| duplicate   | #888888 | This issue or pull request already exists   |
| enhancement | #00FF99 | New feature or request                      |
| invalid     | #999999 | This issue is invalid                       |
| question    | #9900FF | A question for the maintainers or community |
| wontfix     | #999999 | This will not be worked on                  |

## Custom type

| Label                 | Color   | Description                                                            |
| --------------------- | ------- | ---------------------------------------------------------------------- |
| technical-improvement | #0075ca | Code quality, refactoring, optimization, and architecture improvements |

## Additional types

| Label            | Color   | Description                            |
| ---------------- | ------- | -------------------------------------- |
| accessibility    | #0d9488 | Accessibility (a11y) improvements      |
| documentation    | #bfd4f2 | Documentation improvements or requests |
| task             | #7f8c8d | Task or chore                          |
| more info needed | #fbcb04 | Needs more information from the author |
| translations     | #d4c5f9 | Translations and localization          |

## Code areas

| Label    | Color   | Description                                                                                |
| -------- | ------- | ------------------------------------------------------------------------------------------ |
| apps     | #0e8a16 | Changes to apps/                                                                           |
| packages | #1d76db | Changes to packages/                                                                       |
| docs     | #fef2c0 | Changes to docs/                                                                           |
| infra    | #d93f0b | Changes to infra/                                                                          |
| ci       | #fbca04 | Changes to .github/                                                                        |
| llm      | #6e5499 | Changes to .cursor skills, rules, or .cursorrules—non-Cursor: re-run LLM alignment on pull |
| scripts  | #5319e7 | Changes to scripts/                                                                        |
| tools    | #e99695 | Changes to tools/                                                                          |
| i18n     | #c5def5 | Changes to internationalization files                                                      |

## Workflow and security

| Label                            | Color   | Description                                             |
| -------------------------------- | ------- | ------------------------------------------------------- |
| blocked                          | #990099 | The work on this issue is blocked by another issue      |
| published: awaiting verification | #2da44e | Published to production; awaiting operator verification |
| security                         | #550000 | Security vulnerabilities                                |

## Dependencies and priority

| Label             | Color   | Description                                            |
| ----------------- | ------- | ------------------------------------------------------ |
| dependencies      | #0366d6 | Dependency updates and security issues                 |
| docker            | #384d54 | Docker image and container updates                     |
| priority:critical | #e11d21 | Critical priority issues requiring immediate attention |
| priority:high     | #eb6420 | High priority issues                                   |
| priority:medium   | #d4c5f9 | Medium priority issues                                 |
| priority:low      | #1f8b84 | Low priority issues                                    |

## Alert triage

Environment labels share one hue, and a darker shade is closer to users.
`triage-bot` uses a separate warm gray.

| Label      | Color   | Description                                |
| ---------- | ------- | ------------------------------------------ |
| triage-bot | #57534E | Opened or updated by the alert triage app. |
| env:alpha  | #818CF8 | Affects the alpha environment.             |
| env:beta   | #4338CA | Affects the beta environment.              |
| env:prod   | #1E1B4B | Affects the production environment.        |

## Who applies labels

### Vulnerability scanner

`.github/workflows/vulnerability-scanner.yml` applies `security` and `dependencies` to each
issue it creates. It also applies one priority label from the advisory severity: `critical` →
`priority:critical`, `high` → `priority:high`, `moderate` → `priority:medium`, `low` →
`priority:low`. Any other severity gets no priority label.

### Renovate

The shared Renovate preset applies `dependencies` to every update it opens. `renovate.json` adds
`major` on major updates, and the preset adds `security` on security fixes. See
[Renovate](RENOVATE.md) for how to work with those pull requests.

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

`llm` is applied by hand. Its description is the script text.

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
`more info needed`, `task`, `accessibility`, `documentation`, `translations`,
`published: awaiting verification`, `triage-bot`, `env:alpha`, `env:beta`, and `env:prod`.
Any label in the tables can also be applied by hand.

## Adding a label

Add a `name|color|description` entry to `LABELS` in `scripts/github/setup-all-labels.sh`, run
the script, and add the row to the matching table on this page.

## Quick filters

Keep only filters for labels the script creates:

```text
is:issue is:open label:security
is:issue is:open label:priority:critical
is:issue is:open label:dependencies
```
