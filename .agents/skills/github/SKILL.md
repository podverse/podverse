---
name: github
description: Use when using gh for Podverse issues or PRs.
version: 1.0.0
---

# GitHub Workflows & Issue Management

## Agent policy: `gh` is a git operation

`gh` follows the Git and publish section of the root `AGENTS.md`. Agents commit, push the
working branch, and open the pull request. Open it as a draft only when it is not safe to
merge as is (incomplete, stacked on an unmerged PR, or checks/live verification still owed),
or when it includes plan changes whose plan has not been merged yet. The agent marks its own
PR ready as soon as it is safe to merge; do not leave that to the operator and do not leave a
safe PR in draft. Read-only `gh` is fine (`gh pr view`, `gh issue list`, `gh run list`).

Never merge, publish, or push a protected branch unless the current message or the active
skill says so. Agents may create, comment on, edit, close, and reopen issues. Never delete an
issue; deletion stays with the operator.

`gh issue create` when **plan-github-issue** says a bug fix, feature, or other behavior
change has no open issue. File it before the first product edit. Commit messages for that
work include the issue number.

**abcrenovate** may `gh pr comment` on the pull request it is finishing. It does not merge,
approve, close, or edit. See **abcrenovate**.

Branch types and pull request titles are the `branch-naming` skill. Hand the operator a
protected step in a fish-safe `bash` block.

## Completion and PR health

At a completion point — after guidance edits, after every push/open/update of a PR before
reporting complete or handing off, and before marking a PR ready — check repo and PR health
yourself and fix agent-fixable failures while context is loaded:

- Run `node org-shared/agent-tools/guidance-inventory/check.mjs --name podverse` after any
  always-on guidance, skill, rule, `AGENTS.md`, or opencode instruction change. Fix failures in
  the same change and keep always-on guidance under 4096 bytes.
- After pushing or updating a PR, inspect `gh pr checks <number>` or
  `gh pr view <number> --json statusCheckRollup`. Fix failing agent-fixable required checks
  (guidance, lint, type, test, label). If truly blocked on CI or the operator, record the
  pending or failing check names and exact follow-up in the PR `## Handoff` section or top
  blocked line. Do not report done while a fixable required check is failing or a guidance
  check is unrun.
- Before declaring complete or marking ready, verify a clean worktree, pushed commits, a
  current `## Handoff`, and no unrecorded open questions or operator steps.

This is normal safe agent work, not automatic invocation of `@abcrunbyagent`. `@abcarchive`
readiness checks stay read-only and operator-invoked.

## Repository Information

- **Repository**: `podverse/podverse`
- **Full URL**: https://github.com/podverse/podverse
- **Issues**: https://github.com/podverse/podverse/issues
- **Pull Requests**: https://github.com/podverse/podverse/pulls

This information is also available in `package.json`:

```json
{
  "repository": {
    "type": "git",
    "url": "https://github.com/podverse/podverse.git"
  },
  "bugs": {
    "url": "https://github.com/podverse/podverse/issues"
  },
  "homepage": "https://github.com/podverse/podverse#readme"
}
```

## Accessing PRs and Issues

### Using GitHub CLI (when available)

```bash
# View a specific PR
gh pr view 35

# List open PRs
gh pr list

# View a specific issue
gh issue view 42

# List open issues
gh issue list
```

**Note**: The `gh` CLI requires network permissions. If certificate errors occur, the command may need `required_permissions: ['all']`.

### Direct URLs

When `gh` CLI is unavailable, construct URLs directly:

- **PR**: `https://github.com/podverse/podverse/pull/{number}`
- **Issue**: `https://github.com/podverse/podverse/issues/{number}`

### Web Search Fallback

If the user provides a GitHub URL or mentions a PR/issue number, you can:

1. Ask the user for the PR/issue title or description
2. Search for it in git history: `git log --all --oneline --grep="#35"`
3. Check the external links provided by the user in the conversation

## Common Renovate PR Patterns

Renovate opens dependency PRs against `develop` and never merges them. The rules are in
`renovate.json` and the shared preset `podverse/renovate-config`. See
[RENOVATE.md](/docs/repo-management/RENOVATE.md). Renovate PRs live on `renovate/` branches.

### PR Title Format

```
chore(deps): update dependency {package} to v{new-version}
chore(deps): update {group name}
```

Examples:

- `chore(deps): update dependency openai to v6`
- `chore(deps): update npm non-major`
- `chore(deps): update node to v26`

### Labels

Renovate PRs carry `dependencies`, plus `major` on a major update and `security` on a security
fix. The PR labeler adds the workspace labels:

- `dependencies` - Changes to dependencies
- `apps Changes to apps/` - Affects apps workspace
- `packages Changes to packages/` - Affects packages workspace
- `tools Changes to tools/` - Affects tools workspace

### Dependency Dashboard

The Dependency Dashboard issue lists pending updates. A major update, and every update in
`apps/mobile`, opens a PR only after someone checks its box there. CI runs on a PR when
someone with write access comments a message that is exactly `/test`.

### Finding Affected Files

When working on a Renovate PR, search for the package in all `package.json` files:

```bash
# Find all instances of a package
grep -r "@types/node" --include="package.json"

# Or use the Grep tool
grep pattern="@types/node" glob="package.json"
```

## Workflow for Completing Dependency Updates

1. **Identify affected files**: Search for the package across all workspaces
2. **Update versions**: Change all instances to the target version
3. **Verify**: Inside Linux `org-sandbox`, run `npm install` (or `make sandbox_exec CMD="npm install"`) to update lock files (root workspaces are Linux-canonical; use `make sandbox_deps` to re-provision container deps; do not install root `node_modules` on macOS)
4. **Test**: Run `make sandbox_exec CMD="npm run lint"` and `make sandbox_exec CMD="npm run type-check"` inside `org-sandbox`
5. **Commit**: Use conventional commit format

## Git History for PRs

Search for PR references in git history:

```bash
# Search for a specific PR number
git log --all --oneline --grep="#35"

# Search for recent dependency updates
git log --all --oneline --grep="chore(deps)"

# View current branch status
git branch -vv
```

## Creating and updating issues

When the operator asks for a GitHub issue, new or edited, use the shape of
[#398](https://github.com/podverse/podverse/issues/398). That is the usual level of detail.
**plan-github-issue** uses this same shape when it creates an issue for a feature plan. That
create does not need a separate request in the message.

Read the code before writing. A claim that something already exists, or that a flow gets a
case wrong, has to come from that reading.

### Title

Name the behavior the issue is responsible for. Include every part a reader would otherwise
treat as out of scope. A mechanism (a button, an export, a screen) is the wrong title when the
work also decides ordering, what is kept, or what is cleared.

Prefix with the surface when sibling issues do (`Mobile:`, `Web:`).

If the body covers more than the title, retitle before finishing.

### Body

Two sections, plus a third when the request touched behavior that is already done:

**Summary.** One short paragraph. The outcome.

**What to add.** The work, as points an implementer can finish without guessing the cases that
change the result:

- Where it shows up, including every path that shares the screen or action
- What the person sees, and what each action does (confirm, cancel, skip, failure)
- Ordering that changes the result, such as what must happen before a session ends, and which
  server a request uses
- What the change includes, and what it leaves out
- The test that has to cover the new behavior

**Already in place.** Behavior you checked that this issue must leave as it is. One or two
sentences each. Record a non-change when the operator's request included it and the code
already does it. Leave out behavior the request never touched.

Skip the feature-request template's empty sections. Skip a file-by-file implementation plan.
Skip restating an inventory the product already shows, except to say that inventory stays.

## Planning from an issue

A pasted issue that should be planned follows **abcissue**. This skill does not plan or implement
it, and it does not post the reply.

A bug fix, feature, or other behavior change that did not start from an issue follows
**plan-github-issue**: search first, create when no open issue covers the work, and put that
issue number in the commit message. After the change is merged into `develop`, post a short
comment and close the issue. Never delete an issue without the operator's explicit request.

## Related Documentation

- [GitHub Labels](/docs/repo-management/GITHUB-LABELS.md) - Who applies labels in this repo.
  The org list is in org-shared.
- [Contributing Guide](/docs/development/CONTRIBUTING.md) - Contribution workflow
- [Global Skill](/.agents/skills/global/SKILL.md) - General patterns and workflows
