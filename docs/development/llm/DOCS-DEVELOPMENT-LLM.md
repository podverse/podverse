# LLM and Cursor configuration

## Source of truth

Authoritative repo-only AI guidance for this repository lives only in:

- `.cursor/skills/**` — one `SKILL.md` per directory
- `.cursor/rules/**` — Cursor rules (`.mdc`)
- `.cursor/prompts/**` — reusable agent-facing prompt snippets
- `.cursor/hooks/**` and `.cursor/hooks.json` — optional Cursor project hooks (when used)
- `.cursorrules` — root-level rules
- `.cursorignore` — path-level ignores for Cursor

Cursor reads this repo's own `.cursor` files after `git pull`. Shared rules and skills follow
the recorded `llm-guidance` commit, so a pull that changes that commit still needs
`git submodule update --init --recursive` before those files change. There is no generated
mirror tree in the repo.

**`.llm/` is not abcmemory.** It is a planning workspace (plans, templates, context). **abcremember** writes to `.cursor/` by default, not `.llm/`, unless you explicitly say otherwise. See [.llm/LLM.md](/.llm/LLM.md).

## Shared LLM guidance

Shared LLM guidance is the `llm-guidance` submodule. Author those rules, skills, and prompts in
that repo.

This checkout loads them through symlinks in `.cursor/rules`, `.cursor/skills`, and
`.cursor/prompts`. Those symlinks are already committed. After a clone, in each new worktree,
and after a `git pull` or branch checkout that changes the recorded `llm-guidance` commit,
run this from the repo root:

```bash
git submodule update --init --recursive
```

A pull updates the recorded commit and leaves the `llm-guidance/` folder on the previous
commit. `git pull --recurse-submodules` updates the record and the folder together. The
command checks out the commit this repo records. Leave `--remote` off. `--remote` checks out
the tip of `develop`.

`llm-guidance/MARKER` should then be readable. `git submodule status` prints a leading space
when the folder matches the record. There is no generated copy of the shared files.

`./llm-guidance/link-into-consumer.sh` is for a shared file that was added or removed. Run it
from this repo root after the marker is readable, and commit the symlink changes here with the
submodule pointer. A body edit is a commit in llm-guidance and a submodule pointer update here.

`llm-guidance/test/link-into-consumer.sh` checks the linker in a temporary directory. It leaves
this checkout unchanged.

`.cursor/rules/llm-guidance-load.mdc` stays a normal file in this repo.

## What to commit

When you add or change repo-only skills, rules, prompts, hooks, or root Cursor config:

1. Edit files under `.cursor/`, `.cursorrules`, or `.cursorignore`.
2. Commit and push **only** those source paths in your PR.

A shared-guidance change includes the commit in the llm-guidance repo and this repo's submodule
pointer. When the shared file list changed, also commit the new or removed symlinks. Do not
commit only `.cursor/` for that kind of change.

Do not duplicate guidance under `.github/` or other ad-hoc trees. See the **llm-cursor-source** skill
(`.cursor/skills/llm-cursor-source/SKILL.md`) and rule (`.cursor/rules/llm-cursor-source.mdc`).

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

- `.cursor/**`, `.cursorrules`, `.cursorignore`
- `docs/development/llm/**`, and the LLM sections of `AGENTS.md`
- `.llm/**` (plans, templates, context)

When a path outside that list changes, use `feature/`, `fix/`, `chore/`, `docs/`, `hotfix/`, or
`release/`.

This section is for this product repo. The llm-guidance repo commits on `develop` and pushes
`git push origin develop`. The agent-tools repo commits on `main` and pushes
`git push origin main`. Those two repos do not use a `<type>/<slug>` branch or a pull request.

The branch starts at `develop`. The pull request merges into `develop`. `npm run start-feature`
asks for the type and the slug. Or:

```bash
git checkout -b feature/your-description develop
```

The local pre-push hook accepts these types. See
[BRANCH-PROTECTION.md](/docs/repo-management/BRANCH-PROTECTION.md). Agents follow the shared
**branch-naming** rule.

## Plans

- **Plans:** active work under `.llm/plans/active/`; completed sets under `.llm/plans/completed/`.
  Each plan file holds one change one agent can finish (see `.cursorrules` § Plan Management).
  When you finish a plan, move it per
  `.cursor/skills/plan-completion/SKILL.md`.
- **Layout overview:** [.llm/LLM.md](/.llm/LLM.md).

## Related

- Cross-tree markdown links use repo-root paths (leading `/`); see
  [documentation-conventions](/.cursor/skills/documentation-conventions/SKILL.md).
- [AGENTS.md](/AGENTS.md) — AI development guide for the monorepo
- [.llm/LLM.md](/.llm/LLM.md) — `.llm/` directory layout
