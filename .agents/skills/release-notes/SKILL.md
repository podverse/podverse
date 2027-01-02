---
name: release-notes
description: Read when giving a release, store, or publish step. Append a scratchpad fragment and quote the release notes. This is release-notes-scratchpad and release-notes-suggest.
---

# Release notes

A shipped change gets a structured fragment in this branch's file under
`release-notes/scratchpad/`, committed with the change. The file name is the branch name with
`/` replaced by `-`, plus `.md`. Later commits on the same branch append. Do not edit another
branch's file, and do not edit `release-notes/scratchpad/README.md`.

**abcreleasenotes** turns fragments into the GitHub, store, and web notes and deletes the
fragment files. The deterministic alpha-deploy stitcher does the same automatically during
operator-only `ship` (see `org-shared/docs/ALPHA-DEPLOY.md`).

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

Start with YAML frontmatter; one fragment may hold multiple `##` entries:

```markdown
---
order: 20
audiences: github, web
category: added
---

## Playlist tags

Order: 30
Audiences: github, web, mobile
Category: fixed

### GitHub
- Playlist owners can save tags on create and edit.

### Web
- Add and remove playlist tags.

### Mobile
- Add and remove playlist tags on the phone.

## Internal-only cleanup

Audiences: none
- Refactor with no shipped behavior.
```

- Frontmatter keys are optional: `order` integer (default `100`; lower sorts first),
  `audiences` comma-separated `github`, `web`, `mobile`, or `none` (Podverse supports all), and
  `category` one of `added`, `changed`, `fixed`, `security`, `operator`, `removed` (default
  `changed`). Entry lines `Order:`, `Audiences:`, and `Category:` override file defaults.
- Plain `- ` bullets target the entry's default audiences. `### GitHub`, `### Web`, and
  `### Mobile` sections target exactly that audience; an entry using only sections ignores the
  default audiences. `Audiences: none` is internal-only and writes no note. Plain bullets
  mixed with sections still require a non-`none` default `audiences`.
- Categories sort in the listed order within the same `order`. Ties break by category,
  fragment path, and document order.
- The stitcher preserves existing bullets, deduplicates exact bullets, and enforces limits by
  failing clearly: GitHub at most 6 bullets, web at most 6, mobile at most 4 and 500 characters,
  and every version note file non-empty. It deletes consumed fragments only on success.
- Legacy/free-form fragments (no frontmatter) and a non-empty `release-notes/scratchpad.md` fail
  automatic stitching; convert them or use the manual `abcreleasenotes` / `prepare-notes` +
  `--notes-worktree` fallback. See [reference.md](reference.md) and
  `release-notes/scratchpad/README.md`.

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
