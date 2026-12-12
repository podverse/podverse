## Protected branch pushes are refused by refspec

- Surfaces: git hook
- Change: The pre-push hook refuses a push of `main`, `master`, `develop`, or `staging` even
  when the checkout is on another branch. A tag-only push is allowed. Cursor and OpenCode ask
  before that push, a force push, a merge, or a publish.
- Who notices: anyone pushing from a checkout
- Operator steps: none
