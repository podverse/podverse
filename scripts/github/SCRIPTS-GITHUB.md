# GitHub scripts

`setup-all-labels.sh` creates and updates the repository labels.

Run it for a new repository or fork, after labels were removed, or after a color or
description change in the script.

```bash
gh auth login
./scripts/github/setup-all-labels.sh
```

The script creates a missing label and updates a label whose color or description changed. When the
repo has labels the script does not define, it lists them. In a terminal it can delete those
extras. Deleting a label does not remove it from issues or pull requests that already have it.

Names, colors, descriptions, and which workflow applies which label:
[GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md).

## Requirements

- GitHub CLI (`gh`): [installation](https://github.com/cli/cli#installation)
- `gh auth login` once

## Adding a label

Add a `name|color|description` entry to `LABELS` in `setup-all-labels.sh`, run the script, and add
the row on [GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md). Do not record the label on
this page.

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

Edit the label in `setup-all-labels.sh`, then run the script again. To remove labels not in the
script, run it in a terminal and answer yes when it prompts to delete extra labels.
