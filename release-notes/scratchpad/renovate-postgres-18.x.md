## Postgres image 18.7

- Surfaces: k8s, ops, local docker, CI
- Change: The Postgres Docker image pin moves from 18.3 to 18.7 in compose files,
  Kubernetes manifests, CI, the test database target, and the scripts that boot an
  ephemeral database. The committed linear baseline archives were regenerated so the
  dump header matches that server version. This stays on major 18, so an existing 18
  data directory starts on the new image after a restart. No dump/restore and no
  pg_upgrade.
- Who notices: anyone recreating a local, alpha-compose, or lighthouse Postgres
  container, and anyone applying these Kubernetes manifests
- Operator steps: recreate or roll the database onto `postgres:18.7`. The alpha
  database image in GitOps is pinned separately and is not changed by this branch.
