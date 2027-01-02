# Release note destinations

One formal version (`X.Y.Z` from root `package.json`, suffix removed). Update each file in
place until that version ships. The next version starts new files. Do not copy the previous
version forward.

**GitHub** — `release-notes/X.Y.Z.md`. At most six bullets. User-facing changes, plus short
operator notes when a server release includes them. Each staging cut publishes this file as
the `X.Y.Z-staging.N` prerelease body. The production release uses the same file from the
`staging` commit. `sync-develop-to-staging.sh`, `preflight-rtm-promote.sh`, and
`sync-staging-to-main.sh` refuse when it is missing, empty, or uncommitted.

**Stores** — `release-notes/mobile/X.Y.Z.md`. Only changes a regular user would notice. At
most four bullets, and 500 characters or fewer. iOS and Android share this file. Add
`release-notes/mobile/X.Y.Z.ios.md` or `release-notes/mobile/X.Y.Z.android.md` only when that
store should differ. Store `build` and `submit` refuse without the resolved file committed
on HEAD. EAS uploads the binary only. The script prints the text to paste. Do not paste the
GitHub file into a store unless they are intentionally the same.

**Web** — `release-notes/web/X.Y.Z.md`. Changes a web user would notice, at most six bullets.
The web app does not display it yet, and no script requires it. Write it when a version has
web-facing changes.

Alpha deploys are **operator-only** on the host through
`org-shared/scripts/alpha-deploy/run-alpha-deploy.sh` (see `org-shared/docs/ALPHA-DEPLOY.md`).
Agents never run the wrapper or engine. `ship` automatically stitches valid structured
fragments for Podverse and MetaBoost; `prepare-notes` still creates a worktree for manual
legacy/free-form notes or hand edits, and `ship --notes-worktree` uses that manual path. `ship`
does not promote `main` or run store steps. Agents may author structured fragments or write
notes in a prepared notes worktree and hand the next operator step back. If fragments are
legacy/invalid or the notes would fail limits, the engine stops with an actionable message.

## Structured fragments

The deterministic stitcher reads fragments from `release-notes/scratchpad/<branch>.md` (see
`org-shared/docs/ALPHA-DEPLOY.md#release-notes-fragment-format` and
`release-notes/scratchpad/README.md` for the example). An operator can preview with
`./scripts/alpha-deploy/run-alpha-deploy.sh stitch-notes --product podverse --dry-run` from the
org-shared checkout.

- Each fragment starts with YAML frontmatter. Keys are optional: `order` integer (default
  `100`; lower sorts first), `audiences` comma-separated `github`, `web`, `mobile`, or `none`
  (Podverse supports all), and `category` one of `added`, `changed`, `fixed`, `security`,
  `operator`, `removed` (default `changed`).
- One fragment may hold multiple `##` entries. A fragment without `##` is one implicit entry.
  Entry metadata lines `Order:`, `Audiences:`, and `Category:` override file defaults.
- Plain `- ` bullets target the entry's default audiences. `### GitHub`, `### Web`, and
  `### Mobile` sections target exactly the named audience with audience-specific text; an entry
  that uses only sections ignores the default audiences. `Audiences: none` is internal-only:
  consumed with no note. Plain bullets mixed with sections still require a non-`none` default
  `audiences`.
- The stitcher preserves existing bullets in `release-notes/X.Y.Z.md` (and the web/mobile
  version files), appends new bullets in `(order, category, fragment path, document order)`,
  and deduplicates exact bullets.
- Limits are enforced by failure, not truncation: Podverse GitHub at most 6 bullets, web at
  most 6, mobile at most 4 bullets and 500 characters, and every product version note file must
  exist and be non-empty. On failure nothing is written or deleted. On success the notes are
  written and consumed fragments are deleted, leaving `release-notes/scratchpad/README.md`.
- Legacy/free-form fragments (no structured frontmatter) and a non-empty leftover
  `release-notes/scratchpad.md` fail automatic stitching with an actionable message. Convert
  them to structured fragments, or use the manual `abcreleasenotes` / `prepare-notes` +
  `--notes-worktree` fallback.

When the destination file exists, quote it. Otherwise run **abcreleasenotes**. With a blank
scratchpad it drafts from the commits since the last formal tag:

```bash
LAST_TAG="$(git tag --list --sort=-v:refname | rg '^v?[0-9]+\.[0-9]+\.[0-9]+$' | head -1)"
git log --no-merges --format='%s' "$LAST_TAG"..HEAD -- apps/mobile
```

Formal tags have no suffix. A prerelease tag marks an intermediate build. Read the diff when
a subject line is too vague. Never describe a change the commits do not show. Leave out
refactors, tests, tooling, CI, docs, and dependency bumps without a visible effect.

Store and web files are plain text, one bullet per line. GitHub files are short Markdown.
Put an unsaved draft in a fenced `text` block and say it is a suggestion to edit before they
commit it.
