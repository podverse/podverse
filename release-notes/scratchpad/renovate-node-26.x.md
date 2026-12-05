## Local and CI Node 26

- Surfaces: ops, CI
- Change: `.nvmrc` and the Nix flake pin move from Node 24 to Node 26, matching the
  GitHub Actions `node-version` in CI, i18n, publish-staging, and the vulnerability
  scanner. Docker images and the management-superuser CronJobs stay on Node 24 until
  the image pull request that follows this one.
- Who notices: anyone opening a dev shell or running CI on this branch
- Operator steps: reload the direnv shell so `node` is 26. Merge the image pull request
  immediately after this one. Neither branch is a complete runtime by itself.
