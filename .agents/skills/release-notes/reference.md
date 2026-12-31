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
Agents never run the wrapper or engine. The operator uses `prepare-notes` to create a notes
worktree and `ship` to commit and deploy the notes for Podverse and MetaBoost; `ship` does not
promote `main` or run store steps. Agents may write notes in a prepared notes worktree and hand
the next operator step back. If the notes file or the scratchpad would make the sync refuse,
the engine stops.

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
