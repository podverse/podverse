# Release scratchpad

Agents append unreleased change entries to one file per branch in this directory. The file
name is the branch name with `/` replaced by `-`, plus `.md`
(`feature/play-start-spinner` → `feature-play-start-spinner.md`). Later commits on the same
branch append to the same file. Do not edit another branch's file, and do not edit this README.

## Structured fragment format

Fragments are structured so the deterministic alpha-deploy stitcher can turn them into version
release notes without an LLM session. Start every fragment with YAML frontmatter and one or more
`##` entries:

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

- Frontmatter keys are optional: `order` is an integer (default `100`; lower sorts first),
  `audiences` is a comma-separated list of `github`, `web`, `mobile`, or `none` (Podverse
  supports all three audiences), and `category` is `added`, `changed`, `fixed`, `security`,
  `operator`, or `removed` (default `changed`).
- One fragment may hold multiple `##` entries. A fragment without `##` is one implicit entry.
  Entry lines `Order:`, `Audiences:`, and `Category:` override the file defaults.
- Plain `- ` bullets target the entry's default audiences, so one entry can target multiple
  audiences with the same text. `### GitHub`, `### Web`, and `### Mobile` sections target
  exactly the named audience with audience-specific text; an entry that uses only sections
  ignores the default audiences. Mixing plain bullets with sections still requires a non-`none`
  default `audiences`.
- `Audiences: none` is internal-only: the entry is consumed and reported without writing a note.
- Categories sort in the order listed above within the same `order` number. Ties break
  deterministically by category, fragment path, and document order.

## Stitching and limits

The operator-only alpha deploy `ship` automatically stitches structured fragments (see
`org-shared/docs/ALPHA-DEPLOY.md`). Operators can preview with
`./scripts/alpha-deploy/run-alpha-deploy.sh stitch-notes --product podverse --dry-run` from the
org-shared checkout.

The stitcher preserves existing bullets in the version note files, appends new bullets in
sorted order, deduplicates exact bullets, and enforces limits by failing clearly instead of
truncating: Podverse GitHub at most 6 bullets, web at most 6 bullets, mobile at most 4 bullets
and 500 characters, and every product version note file must exist and be non-empty. On failure
nothing is written or deleted. On success it writes the notes and deletes the consumed fragment
files; this README stays.

## Legacy fallback

Legacy/free-form fragments (no structured frontmatter) and a non-empty leftover
`../scratchpad.md` fail automatic stitching with an actionable message. Convert them to
structured fragments, or use the manual fallback: an agent may run `abcreleasenotes` to move
fragments into the version notes and delete consumed files, and the operator may use
`prepare-notes` plus `ship --notes-worktree`. The staging sync and store builds refuse while any
entry file remains.
