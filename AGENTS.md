# AGENTS.md
Git:
Change: issue (# in commit subject), <type>/<slug> sibling-worktree branch, PR to develop. Never edit/stage/commit/stash/reset/switch/clean/push primary unless told; writes in sibling worktree from origin/develop. Plans: llm/<slug>+draft PR until complete; keep primary clean; skip one-shot planning.
Done: commit/push, open PR (URL). Draft only if unsafe (incomplete, stacked, checks/live-verify owed) or unmerged plans; mark ready when safe. Never merge/ask merge drafts; plan-only drafts stay draft; move plans to another draft PR. Ask only on ambiguity, failing check, operator step.
Keep operator Git identity; never override (-c user.name/user.email, --author, GIT_AUTHOR_*, GIT_COMMITTER_*), agent/tool/placeholder email; stop if missing. Split/close per plan-lifecycle; before ready move to .llm/plans/completed/, commit/push, delete in second commit (plan-completion). Never merge/publish/push protected branch unless told/skill says: develop/staging/main/master.
v4-to-v5 inventory: no commit/push; SQL migrations in infra/k8s/base/ops/source/database/linear-migrations/app/; run make db_regen_linear_baseline; never hand-edit baselines.
Ops shorthand:
next = proceed; no re-ask. One Cursor window; no abcplan unless asked. Writes need worktrees; abcwtpr only when named. Missing args stop/ask: abcdeploysteps needs podverse/metaboost+alpha/beta/production; abcreleasenotes repo; abcworktreesclean GitHub org/user; abcplan/abctestall checkout+work.
Operator commands: fish-safe bash fence (no heredoc/VAR=value/[[ ]]/arrays); agent shell may. Name tabs from org-shared/.vscode/terminals.json; servers separate.
Commands:
Repo root only; no cd into workspace or -w for root-only scripts. Mobile not npm workspace. Web/management-web E2E: make; one spec: make e2e_test_web_report_spec SPEC=e2e/home.spec.ts. Catalog: commands-from-monorepo-root. Lower tiers never depend on higher; read architecture-tier-dependencies for imports.
Nix:
Nix flake tools; no global Node. Root: eval "$(direnv export zsh)" && node --version. Missing: prefix ./scripts/nix/with-env.
Secrets:
Repos public. Never commit/paste key/token/password/.env/secret/DB dump/personal data; counts/product ids ok. One committed account: rehearsal mitch@podverse.fm (v4 eFv5NFx); v4 rehearsal rows/V4_DATABASE_URL out (counts only; v4-backend-reference). Mobile signing: EAS; eas.json may hold profile/track/REPLACE_WITH_*. Use secret script/card+read -r -s; after pasted secret tell operator delete history.
Checks:
First run ./org-shared/llm/scripts/check-submodule.sh; stop on fail. Touched code: lint/type-check/narrow unit test. Inside org-sandbox run supported API integration and web/management-web E2E via make targets; hand off only operator-only checks or env gaps; report exact setup gaps. Last abcplan prompt + every abcrenovate step run lint, type-check, build, unit tests.
End implementation responses with fish-safe bash block only for unrun operator-only checks such as mobile Maestro (response-ending-make-verify), not supported org-sandbox API/E2E. Be brief; keep commands/risks; say when leaving request and wait. After shell approval offer safe allowlist entries at end (alpha/non-critical, never beta/prod): explain how/rate confidence/ask; never unasked.
