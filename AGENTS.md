# AGENTS.md

## Git, worktree, and publish

A change is an issue, a `<type>/<slug>` branch in a sibling worktree, and a PR into `develop`.
Never edit, stage, commit, stash, reset, switch branches, clean, or push from the primary
checkout unless told to. Every write uses a sibling worktree from `origin/develop`; plan-only
work uses `llm/<slug>` and a draft PR until complete. Keep primary clean; do not plan when
one shot suffices.

When done, commit, push, and open the PR (URL to operator). Draft only when unsafe to merge
(incomplete, stacked, checks/live verification owed), or includes unmerged plans. Mark ready
once safe. Never merge a draft PR or ask the operator to merge one; plan-only draft PRs stay
draft and are never merged. If plan content is needed in another draft PR, move the plans into
that PR instead of merging the plan draft. Ask only on ambiguity, failing check, or operator
step.

Commits must keep the operator's configured Git identity. Never override it (`-c user.name`/
`user.email`, `--author`, `GIT_AUTHOR_*`, `GIT_COMMITTER_*`) or use an agent/tool name or
placeholder email. Stop if identity is missing.

Plan-only PRs stay draft until complete; never merge plans to `develop`. Split/close per
**plan-lifecycle**. Before marking completed plans ready, move them to
`.llm/plans/completed/`, commit and push, then delete them in a second commit and push. See
**plan-completion**.
Behavior changes need a GitHub issue first; include its number in the commit subject.
Never merge/publish/push a protected branch unless the message or skill says so.
Protected: `develop`, `staging`, `main`, `master`.

v4-to-v5 inventory pass: no commit or push. SQL migrations go in
`infra/k8s/base/ops/source/database/linear-migrations/app/`; run `make db_regen_linear_baseline`;
do not hand-edit baselines.

## Operator shorthand

**next** = do what's next. Do not ask again.

One Cursor window: do not open another or run abcplan unless asked. Worktrees are required for
writes; `abcwtpr` runs only when named.

`abcdeploysteps`/`abcdeployrun` need `podverse`/`metaboost` and `alpha`/`beta`/`production`;
`abcreleasenotes` needs the repo; `abcworktreesclean` the GitHub org/user;
`abcplan`/`abctestall` the checkout with the work. Ask if any is missing.

Operator commands: fish-safe `bash` fence (no heredoc, `VAR=value`, `[[ ]]`, arrays); agent
shell may use those. Name tabs from `org-shared/.vscode/terminals.json`; keep servers separate.

## Commands

Run from repo root; never `cd` into a workspace or pass `-w` to root-only scripts.
Mobile is not an npm workspace. Web/management-web E2E use `make`; one spec:
`make e2e_test_web_report_spec SPEC=e2e/home.spec.ts`. Catalog:
`commands-from-monorepo-root`.

Lower tiers never depend on higher; read `architecture-tier-dependencies` for cross-tier
imports.

## Nix

Tools come from the Nix flake; no global Node. From repo root:
`eval "$(direnv export zsh)" && node --version`. If `node` is missing, prefix with
`./scripts/nix/with-env`.

## Secrets

Treat every repo as public. Never commit or paste a key, token, password, `.env` value,
secret, database dump, or personal data; counts and product ids are fine. The one committed
account is rehearsal `mitch@podverse.fm` (v4 `eFv5NFx`); v4 rehearsal rows and
`V4_DATABASE_URL` stay out (counts only; see `v4-backend-reference`). Mobile signing stays on
EAS; `eas.json` may hold profile names, tracks, and `REPLACE_WITH_*` placeholders. Use the
secret script/card and `read -r -s`; after a pasted secret, tell the operator to delete that
history entry.

## Checks

Before other work, run `./org-shared/llm/scripts/check-submodule.sh`; stop if it fails.

Run lint, type-check, and narrow unit test for touched code. API integration and E2E stay with
the operator. The last abcplan prompt and every abcrenovate step still run lint, type-check,
build, and unit tests.

End implementation responses with a fish-safe `bash` block only for unrun checks: API
integration, web E2E, mobile Maestro. Catalog: `response-ending-make-verify`.

Answer briefly; keep operator commands and risks; say when work leaves the request and wait.

After an approved shell prompt, offer safe allowlist entries at task end (alpha/non-critical,
never beta/prod); explain how, rate confidence, ask; never add unasked.
