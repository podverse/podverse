# GitHub scripts

Label names, colors, and descriptions live in org-shared. Sync this repo from a checkout of that
repo:

```bash
gh auth login
../org-shared/labels/sync-labels.sh --repo podverse/podverse
../org-shared/labels/sync-labels.sh --apply --repo podverse/podverse
```

The script creates a missing label and updates a label whose color or description changed. When
the repo has labels the org list does not define, the script prints them under "Not in the org
list" and leaves them in place.

Who applies each label in this repo:
[GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md). The org list:
[LABELS.md](https://github.com/podverse/org-shared/blob/main/docs/LABELS.md).

## Requirements

- GitHub CLI (`gh`): [installation](https://github.com/cli/cli#installation)
- `jq`
- `gh auth login` once

## Adding a label

Add it to one profile in org-shared `labels/labels.json`, add the row on the org list, then run
the sync script. Do not record the label on this page.
