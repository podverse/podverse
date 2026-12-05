## Node 26 container images

- Surfaces: api, web, workers, management-api, management-web, mcp, k8s, ops
- Change: App Dockerfiles, local tool images, and the management-superuser CronJobs
  move from `node:24` to `node:26`. CI pulls `node:26-slim` for the database bootstrap
  smoke, lockfile regeneration uses `node:26`, and the staging sync defaults to that
  image. `.nvmrc`, the Nix shell, and GitHub `node-version` stay on 24 until the
  workflow pull request that has to merge first.
- Who notices: image builds, those CronJobs, lockfile regeneration, and staging sync
- Operator steps: merge this immediately after the workflow and local-pin pull request.
  Neither branch is a complete runtime by itself.
