# 05 (future): Shared web components, `@podverse/org-react-web`

Read `00-INDEX.md` first. This is a future plan. When you are given it, write a detailed plan
(or a small set) in its place, then stop for the operator. Do not implement.

## Start when

- `org-shared-later` plan 03 and `org-shared-now` plan 05 are merged, so both monorepos use the
  org token names.
- A component has been stable in both repos for at least one release.

## Why it waits

Button, Modal, and TableWithFilter exist in both `@podverse/ui` and `@metaboost/ui`, but their
APIs differ. MetaBoost's `TableWithFilter` reads MetaBoost cookies and helpers, and Podverse's
Button has many more variants. Sharing one means designing a common API, not moving a file.

## Layers

- **Org** (`@podverse/org-react-web` in `org-shared/packages/react-web`): presentational parts
  with no app logic, no routing, no data fetching, and no strings. Text comes in as props.
- **Repo** (`@podverse/ui`, `@metaboost/ui`): composes org parts, adds product behavior, and
  passes localized strings.
- **App:** app-local wrappers, as each repo's rules allow.

A component moves to the org layer only when all of these hold: both products need it, it uses
only org tokens, it has no product imports, and both repos agree on its props.

## What the detailed plan covers

1. Inventory: components with the same purpose in both repos, with a prop-by-prop comparison.
2. First options, smallest first: Divider, LoadingSpinner, then Button. For each, the common API
   and the call-site changes in each repo.
3. Package setup: React and Next as peer dependencies, CSS modules or plain SCSS using org
   tokens, build to `dist`, Storybook (MetaBoost already runs Storybook 11 in `packages/ui`), and
   tag-triggered publish like `@podverse/org-tokens`.
4. Adoption: one plan per repo, so each switches and is verified on its own. Each adoption
   plan follows **Clean branches** in `00-INDEX.md`: a new worktree from `origin/develop`, and
   a pull request into `develop`. It does not edit the primary checkout.
5. Guidance: the promotion criteria above go in the `org-shared-design-layers` skill under
   `org-shared/llm/skills/`, which this plan creates.
