# AGENTS.md

## Git, worktree, and publish

A change is an issue, a `<type>/<slug>` branch in a sibling worktree, and a PR into `develop`.
The primary checkout is read-only: never edit, stage, commit, stash, reset, switch branches,
clean, or push from it. Every write, including plans, starts in a sibling worktree on a
`<type>/<slug>` branch from `origin/develop`; plan-only work uses `llm/<slug>` and opens a PR.
Keep the primary checkout clean; do not plan if one shot suffices.

When done, commit, push, and open the PR (URL to the operator). Open it as a draft only when
unsafe to merge as is (incomplete, stacked, or checks/live verification owed) or it includes
unmerged plan changes. Mark it ready yourself as soon as it is safe. Ask only on ambiguity, a
failing check needing a decision, or an operator step. Never edit or commit in primary
checkout unless told to.

Before marking a PR with completed plan files ready, move them to `.llm/plans/completed/`,
commit and push, then delete them in a second commit and push; they remain only in history.
See **plan-completion**.

A Podverse behavior change needs a GitHub issue before the first edit; include its number in
the commit subject. Never merge, publish, or push a protected branch unless the message or
skill says so. Protected: `develop`, `staging`, `main`, `master`.

The finished v4-to-v5 inventory pass authorizes no commit or push. App SQL migrations go in
`infra/k8s/base/ops/source/database/linear-migrations/app/`; run `make db_regen_linear_baseline`.
Do not hand-edit baselines.

## Operator shorthand

**next** = do what's next; a lone `r` repeats the prior recommendation. Do not ask again.

One Cursor window: do not open another or run abcplan unless the message says it. Worktrees
are required for writes and need no command; `abcwtpr` runs only when named.

`abcdeploysteps`/`abcdeployrun` need `podverse` or `metaboost`, then `alpha`, `beta`, or
`production`; `abcreleasenotes` needs the repo word; `abcworktreesclean` needs the GitHub org or
username; `abcplan`/`abctestall` need the checkout with the work. Ask when any is missing.

Operator commands: fish-safe `bash` fence (no heredoc, `VAR=value`, `[[ ]]`, arrays); agent
shell may use those. Name terminal tab from `org-shared/.vscode/terminals.json`; keep
leave-running servers separate.

## Commands

Run from repo root; do not `cd` into a workspace or pass `-w` to a root-only script.
Mobile is not an npm workspace. Web and management-web E2E use `make`; one spec:
`make e2e_test_web_report_spec SPEC=e2e/home.spec.ts`. Catalog:
`commands-from-monorepo-root`.

Lower tiers cannot depend on higher; read `architecture-tier-dependencies` before an import
crosses a tier.

## Nix

Tools come from the Nix flake; there is no global Node. From the repo root:
`eval "$(direnv export zsh)" && node --version`. If `node` is missing, prefix with
`./scripts/nix/with-env`.

## Secrets

Treat every repository as public. Never commit or paste a key, token, password, real `.env`
value, decrypted secret, database dump, or personal/account data; counts and product ids are
fine. The one allowed committed account is rehearsal `mitch@podverse.fm` (v4 `eFv5NFx`). v4
rehearsal rows and `V4_DATABASE_URL` stay out (counts only; see `v4-backend-reference`). Mobile
signing stays on EAS; `eas.json` may hold profile names, tracks, and `REPLACE_WITH_*`
placeholders. Use the secret script/card and `read -r -s`; after a pasted secret, tell the
operator to delete that history entry.

## Checks

Before other work, run `./org-shared/llm/scripts/check-submodule.sh`; stop if it fails.

Run lint, type-check, and narrow unit test for touched code. API integration and E2E stay with
the operator. The last abcplan prompt and every abcrenovate step still run lint,
type-check, build, and `npm run test:unit`.

End an implementation response with a fish-safe `bash` block only for unrun checks: API
integration, web E2E, and mobile Maestro. Catalog: `response-ending-make-verify`.

Answer briefly. Keep operator commands and risks; say when work leaves the request and wait.
