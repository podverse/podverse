**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# GitHub labels catalog

Make `docs/repo-management/GITHUB-LABELS.md` a catalog of the labels
`scripts/github/setup-all-labels.sh` creates. The script is the source of truth for name, color,
and description. This page is the readable list, plus which workflow applies which label.

Do not edit the script, `scripts/github/SCRIPTS-GITHUB.md`, workflows, or `.cursor/`.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/repo-management/GITHUB-LABELS.md`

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

`docs/repo-management/GITHUB-LABELS.md` stays at that path. Nothing in this plan is merged or
deleted.

## Leave as they are

Reviewed and not edited:

- `docs/repo-management/DEPENDABOT.md` (plan 120)
- `docs/repo-management/BRANCH-PROTECTION.md` (plan 122)
- `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md`
- `scripts/github/setup-all-labels.sh` (read it; do not change it)

## What is wrong today

The page contradicts itself and the script:

- The title says 28 labels. The "Label System Design" section says 23 and "Custom Type | 1".
  The script's `LABELS` array is the full set. Do not print a total on the page.
- Tables omit `llm`, `published: awaiting verification`, and the script's priority wording.
- Priority descriptions on the page ("maximum urgency", "important issues") are not the script
  text.
- "23 distinct colors, no duplicates" is false. `invalid` and `wontfix` share `999999`.
  `priority:medium` and `translations` share `d4c5f9`.
- Quick filters for `bounty` and `good first issue` name labels the script does not create.
  The design section says `good first issue` was removed, then the filter still searches for it.
- Placeholder images (`via.placeholder.com`) sit beside the hex. The hex is the color.
- "One-Time Setup" and "Recreating All Labels" are the same two commands.
- The Dependabot link promises a "Node.js LTS policy". Plan 120 removes that policy from
  `DEPENDABOT.md`. Point at the procedure, not a policy heading.
- The issue-template list omits Question → `question`. The template file is
  `.github/ISSUE_TEMPLATE/question.md`.

## Page to write

Replace the file. Read `LABELS` in `scripts/github/setup-all-labels.sh` (the array that starts
after the `name|color|description` comment, through the `env:prod` entry). One table per group
comment in that array, in this order, with these headings:

- GitHub defaults
- Custom type
- Additional types
- Code areas
- Workflow and security
- Dependencies and priority
- Alert triage

Each table has three columns: Label, Color, Description. Copy `name` and `description`
character for character, including the em dash in the `llm` description and the trailing periods
on the alert-triage descriptions. Prefix each color with `#` and keep the script's hex digits
as written (case included). Row order follows the array. Do not add an Origin column. Do not add
placeholder images. Do not put a count in a heading or a summary table.

Above the tables, write this introduction. The `~~~~` fence is the plan wrapper. The file starts
at the `# GitHub Labels` heading. On the labels page, the setup commands are a bash fence with a
blank line before and after it.

~~~~markdown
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
~~~~

One sentence under the Alert triage heading, before that table: environment labels share one
hue, and a darker shade is closer to users. `triage-bot` uses a separate warm gray. Do not add
a palette essay beyond that sentence.

## Who applies labels

After the tables, this section and no other essay.

### Vulnerability scanner

`.github/workflows/vulnerability-scanner.yml` applies `security` and `dependencies` to each
issue it creates. It also applies one priority label from the advisory severity: `critical` →
`priority:critical`, `high` → `priority:high`, `moderate` → `priority:medium`, `low` →
`priority:low`. Any other severity gets no priority label.

### Dependabot

`.github/dependabot.yml` applies `dependencies` to every update it opens, and `docker` as well
on Docker updates. See [Dependabot](DEPENDABOT.md) for how to work with those pull requests.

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

Delete the `bounty` and `good first issue` filters.

## Drop these sections

Do not carry over:

- Color scheme, color families, and design principles
- Label System Design, including the 23-label table and "Removed from Defaults"
- Why These Labels and Label Philosophy
- The second copy of the setup commands
- `Last updated: 2026-01-29`

## Links

The only doc link is same-directory `DEPENDABOT.md`, with the anchor text in the Dependabot
subsection above. Do not use the words "Node.js LTS policy". No inbound URL changes, because
this path stays.

## Out of scope

`pr-labeler.yml` does not apply `llm`. That is existing behavior. Do not change the workflow
and do not file an issue for it.

`scripts/github/SCRIPTS-GITHUB.md` still says the script creates 23 labels. Area T owns that
file. Do not edit it here.
