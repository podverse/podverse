**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# GitHub scripts page points at the label catalog

`scripts/github/SCRIPTS-GITHUB.md` says `setup-all-labels.sh` creates 23 labels and then lists them. That list does not match the script. `docs/repo-management/GITHUB-LABELS.md` is the catalog (plan 121). This page keeps how to run the one script in the directory and does not list labels.

Do not run tests. Do not edit `scripts/github/setup-all-labels.sh`. Do not edit `docs/repo-management/GITHUB-LABELS.md`. Do not edit `.cursor/`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

121

Plan 121 rewrites the catalog at the same path. Link that path. Do not copy its tables.

## Files

- `scripts/github/SCRIPTS-GITHUB.md`

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

`scripts/github/SCRIPTS-GITHUB.md` and `docs/repo-management/GITHUB-LABELS.md` stay at those paths.

## Replace the page

Replace `scripts/github/SCRIPTS-GITHUB.md` with the page below. Do not add a label count, a color list, or a workflow section. The catalog owns those. The bash fence is part of the doc.

~~~~markdown
# GitHub scripts

`setup-all-labels.sh` creates and updates the repository labels.

Run it for a new repository or fork, after labels were removed, or after a color or description change in the script.

```bash
gh auth login
./scripts/github/setup-all-labels.sh
```

The script creates a missing label and updates a label whose color or description changed. When the repo has labels the script does not define, it lists them. In a terminal it can delete those extras. Deleting a label does not remove it from issues or pull requests that already have it.

Names, colors, descriptions, and which workflow applies which label: [GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md).

## Requirements

- GitHub CLI (`gh`): [installation](https://github.com/cli/cli#installation)
- `gh auth login` once

## Adding a label

Add a `name|color|description` entry to `LABELS` in `setup-all-labels.sh`, run the script, and add the row on [GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md). Do not record the label on this page.

## Troubleshooting

### "gh: command not found"

Install GitHub CLI: https://github.com/cli/cli#installation

### "Not authenticated with GitHub"

Run `gh auth login` and follow the prompts.

### "Failed to create label"

Check the current set:

```bash
gh label list
```

### Want to recreate labels with new colors?

Edit the label in `setup-all-labels.sh`, then run the script again. To remove labels not in the script, run it in a terminal and answer yes when it prompts to delete extra labels.
~~~~
