# LLM and Cursor configuration

## Source of truth

Authoritative repo-only AI guidance for this repository lives only in:

- `.agents/skills/**` — one `SKILL.md` per directory, shared by Cursor and OpenCode
- `.cursor/rules/**` — Cursor rules (`.mdc`), path-scoped
- `.cursor/prompts/**` — reusable agent-facing prompt snippets
- `.cursor/hooks/**` and `.cursor/hooks.json` — optional Cursor project hooks (when used)
- `AGENTS.md` — root always-on core
- `.cursorignore` — path-level ignores for Cursor

Cursor reads this repo's own `.cursor` files after `git pull`. Shared rules and skills follow
the recorded `org-shared` commit, so a pull that changes that commit needs
`git submodule update --init --recursive` before those files change; the git hooks installed
by the root dependency install inside Linux `org-sandbox` (`make sandbox_deps`, or
`npm run deps:init` / `npm install` inside the container) do that automatically. There is no generated mirror tree in the repo.

**`.llm/` is not abcmemory.** It is a planning workspace (plans, templates, context). **abcremember** writes skills under `.agents/skills/` and rules under `.cursor/rules/`, not `.llm/`, unless you explicitly say otherwise. See [.llm/LLM.md](/.llm/LLM.md).

## Shared LLM guidance

Shared LLM guidance is the `org-shared` submodule. Author those rules, skills, and prompts in
that repo, under `llm/`.

This checkout loads them through symlinks in `.cursor/rules`, `.agents/skills`, and
`.cursor/prompts`. Those symlinks are already committed. After a clone, run this from the
repo root:

```bash
git submodule update --init --recursive
```

The root dependency install inside Linux `org-sandbox` (`make sandbox_deps`, or
`npm run deps:init` / `npm install` inside the container) installs the git hooks and enables
`submodule.recurse`. After that, a `git pull`,
a branch checkout, or a new worktree updates `org-shared` to the recorded commit automatically.
The hook leaves a dirty, ahead, or diverged submodule checkout unchanged. The command checks
out the commit this repo records. Leave `--remote` off. `--remote` checks out the tip of
`main`.

`org-shared/llm/MARKER` should then be readable. `git submodule status` prints a leading space
when the folder matches the record. There is no generated copy of the shared files.

`./org-shared/llm/link-into-consumer.sh` is for a shared file that was added or removed. Run it
from this repo root after the marker is readable, and commit the symlink changes here with the
submodule pointer. A body edit is a commit in org-shared and a submodule pointer update here.

`org-shared/llm/test/link-into-consumer.sh` checks the linker in a temporary directory. It leaves
this checkout unchanged.

`.cursor/rules/org-shared-load.mdc` stays a normal file in this repo.

## What to commit

When you add or change repo-only skills, rules, prompts, hooks, or root Cursor config:

1. Edit files under `.cursor/`, `.agents/skills/`, `AGENTS.md`, or `.cursorignore`.
2. Commit and push **only** those source paths in your PR.

A shared-guidance change includes the commit in the org-shared repo and this repo's submodule
pointer. When the shared file list changed, also commit the new or removed symlinks. Do not
commit only `.cursor/` for that kind of change.

Do not duplicate guidance under `.github/` or other ad-hoc trees. See the **llm-cursor-source** skill
(`.agents/skills/llm-cursor-source/SKILL.md`) and rule (`.cursor/rules/llm-cursor-source.mdc`).

## Branch naming

A branch name is `<type>/<slug>`. The slug is kebab-case and starts with a lowercase letter, then
lowercase letters, digits, and hyphens. One segment follows the slash. Example:
`feature/add-podcast-chapters`.

The GitHub issue number goes in the commit message (`#379`). The slug leaves it out.

| Type       | Use                                          |
| ---------- | -------------------------------------------- |
| `feature/` | New behavior                                 |
| `fix/`     | A defect                                     |
| `chore/`   | Internal work that is not a feature or a fix |
| `docs/`    | Documentation outside the LLM paths below    |
| `hotfix/`  | An urgent production fix                     |
| `release/` | A release branch                             |
| `llm/`     | LLM guidance only                            |

A defect uses `fix/`. `bug/` is not a type. Rename `bug/<slug>` to `fix/<slug>` before the push.

`llm/<slug>` is for a change that stays inside these paths:

- `.cursor/**`, `.agents/skills/**`, `.cursorignore`, root `AGENTS.md`
- `docs/development/llm/**`, and the LLM sections of `AGENTS.md`
- `.llm/**` (plans, templates, context)

When a path outside that list changes, use `feature/`, `fix/`, `chore/`, `docs/`, `hotfix/`, or
`release/`.

This section is for this product repo. The org-shared repo lands changes through a
`llm/<slug>` branch and a pull request into `main`; it has no `develop` branch. Do not commit
on or push `main`.

A change starts in a sibling worktree from `origin/develop` on a new branch. The pull request
merges into `develop`. Do not switch the primary checkout's branch. From the primary checkout:

```bash
git fetch origin develop
git worktree add -b feature/your-description ../podverse_feature_your_description origin/develop
```

Follow the shared **git-worktree-sibling** skill for submodule and env setup
(`make sandbox_deps` and `make sandbox_exec CMD="make local_env_worktree_setup"` in the
worktree's `org-sandbox` container).

The local pre-push hook accepts these types. See
[BRANCH-PROTECTION.md](/docs/repo-management/BRANCH-PROTECTION.md). Agents follow the shared
**branch-naming** rule.

## Plans

- **Plans:** active work under `.llm/plans/active/`; completed sets under `.llm/plans/completed/`.
  Each plan file holds one change one agent can finish. Plan-only requests use a sibling
  worktree on an `llm/<slug>` branch and a draft PR that stays draft until the implementation
  work is complete; never merge plan files to `develop`. A draft may be updated, split into
  smaller independent draft PRs, or closed after its plan context moves to successor draft
  PRs. Never leave plan files in the primary checkout. When you finish a plan, move it per
  `.agents/skills/plan-completion/SKILL.md`.
- **Layout overview:** [.llm/LLM.md](/.llm/LLM.md).

## Related

- Cross-tree markdown links use repo-root paths (leading `/`); see
  [documentation-conventions](/.agents/skills/documentation-conventions/SKILL.md).
- [AGENTS.md](/AGENTS.md) — AI development guide for the monorepo
- [.llm/LLM.md](/.llm/LLM.md) — `.llm/` directory layout
