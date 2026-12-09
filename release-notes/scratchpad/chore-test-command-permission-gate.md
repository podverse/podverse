## /test requires write access

- Surfaces: ci
- Change: A comment runs the pull request checks only when its trimmed body is `/test` and the commenter has admin, maintain, or write on the repository. An unauthorized comment does not set the `validate` status.
- Who notices: people commenting on pull requests, including organization members who do not have write access
- Operator steps: none
