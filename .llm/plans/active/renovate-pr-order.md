# Renovate pull requests — handle one at a time

Status: order only. This is not a plan-runner set. There is no `COPY-PASTA.md`. Do not
implement the whole list in one pass.

Written: 5 December 2026. The list below is what is still open. Re-read GitHub before
starting an item. Renovate rebases these branches.

## When an item is finished

A pull request is finished when it is merged to `develop`, or when it is closed because
the work landed some other way. In that same change to this file:

- Delete that item from **Order**.
- Delete any **Hard order** row that names it. If the row still names a pull request that
  is open, keep the row and drop only the finished number.
- Renumber **Order** from 1 so the first remaining item is the next one to take.
- Do not add a "done" section, and do not leave the finished item anywhere in this file.

When **Order** has no items left, delete this file. Do not move it to `completed/`. The
plan is finished only when the file is gone.

## How to take the next item

Take the item numbered 1. One pull request, then stop. Merge it and remove it here, or
leave a note on that row and move on only when this one is blocked on a decision.

When GitHub reports the branch conflicting, merge `origin/develop` into that `renovate/*`
branch and push the result to the same remote ref. The local pre-push hook rejects a
branch named `renovate/*`. From a typed local branch, push with
`git push origin HEAD:renovate/<name>`.

A pull request that edits `.github/workflows/` cannot be merged by a `gh` token that has
`repo` without `workflow`. Merge that one on the GitHub website, or run
`gh auth refresh -s workflow` first.

Do not tick boxes on the Dependency Dashboard.

## Hard order

These are requirements, not preferences.

| First | Then | Why |
| --- | --- | --- |
| 18.7 is on develop; start a database on it | #578 Postgres 19 | 19 is a major upgrade. Start a database on 18.7 before `pg_upgrade`. |
| everything else | #591 lockfile maintenance | That branch rewrites both lockfiles. |

## Order

### Database major, then lockfiles

1. **[#578](https://github.com/podverse/podverse/pull/578) Postgres 19.** 18.7 is on develop.
   **Left for review (5 Dec).** The diff only swaps image tags to `postgres:19.0`. There is
   no `pg_upgrade` and no regenerated baseline. Start a database on 18.7 before that work.
2. **[#591](https://github.com/podverse/podverse/pull/591) Lockfile maintenance.** Last.
   **Left for review (5 Dec).** The root lockfile refresh resolves `puppeteer-core` from
   26.0.0 down to 25.19.0. `http-proxy-agent` stays at 7.0.2. Rebase after any package
   bump above, then decide whether that downgrade is acceptable.
