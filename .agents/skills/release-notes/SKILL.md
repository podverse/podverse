---
name: release-notes
description: Read when a change ships, or when giving a release, store, or publish step. Append a scratchpad fragment and quote the release notes. This is release-notes-scratchpad and release-notes-suggest.
---

# Release notes

A shipped change gets a fragment in this branch's file under `release-notes/scratchpad/`,
committed with the change. The file name is the branch name with `/` replaced by `-`, plus
`.md`. Later commits on the same branch append. Do not edit another branch's file, and do
not edit `release-notes/scratchpad/README.md`.

**abcreleasenotes** turns fragments into the GitHub, store, and web notes and deletes the
fragment files. Write more detail here than a release note would. Do not pick the audience.

## What gets a fragment

A change to a shipped surface: a feature, a fix, user-visible copy, an API request or
response, server behavior, an env var, a migration, a GitOps key, or mobile build config.

No fragment for plan files, agent guidance, tests alone, comments, or a refactor that leaves
behavior the same. When unsure, add the fragment. A line that says there is no shipped change
is a valid fragment when the check below fires on a refactor.

The check fails when the branch touches `apps/`, `packages/`, or `infra/k8s/` and this file
is missing or empty. Tests, e2e specs, `scripts/`, docs, and guidance do not count. Protected
branches are skipped. Run `scripts/publish/require-release-scratchpad-fragment.sh`.

## Entry

Append one entry per change:

```markdown
## Short title

- Surfaces: api, web
- Change: what changed, in enough detail to write the note later
- Who notices: who would see it after it ships
- Operator steps: none, or the step someone running the software must take
```

Leave out secrets, account ids, and anything **public-repo-no-secrets** forbids.

A plan-set prompt that shares a phase with other prompts does not write the file. It puts
the entry in its final message. The set's last prompt appends those entries.

Do not delete another branch's fragment file. The staging sync and store builds refuse while
any fragment file remains. **abcreleasenotes** clears them.

## Ship steps

When the reply gives a ship step, quote the notes for that destination. Ship steps include a
store release, an EAS build or submit, a Git tag, a GitHub release, an npm publish, and the
staging to main promotion. Agents do not run those steps. The notes travel with the command
list. Destinations, tone, and the tag command are in [reference.md](reference.md).
