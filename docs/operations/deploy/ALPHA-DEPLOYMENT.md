# Alpha Docker host

Image tags and the staging build are [PUBLISH](PUBLISH.md). Promoting those images to production
tags is [PRODUCTION-RELEASE](PRODUCTION-RELEASE.md). A remote Kubernetes cluster is
[Remote Kubernetes (GitOps)](/docs/development/k8s/REMOTE-K8S-GITOPS.md).

The Podverse and MetaBoost cluster alpha deploy is **operator-only** on the host through
`org-shared/scripts/alpha-deploy/run-alpha-deploy.sh`; see
[Alpha deploy (operator-only)](../../../org-shared/docs/ALPHA-DEPLOY.md). Agents never run the
wrapper or engine.

This page is the Docker Compose alpha host driven by the root Makefile
(`makefiles/alpha/Makefile.alpha.infra.mk`).

## Compose files

These compose files are committed, and the infra targets use them:

- `infra/docker/alpha/db/docker-compose.yml`
- `infra/docker/alpha/mq/docker-compose.yml`
- `infra/docker/alpha/keyvaldb/docker-compose.yml`

These are templates. The image line is a `REPLACE_WITH_*_VERSION` placeholder. No make target
renders them to `docker-compose.yml`:

- `infra/docker/alpha/api/docker-compose.yml.template`
- `infra/docker/alpha/web/docker-compose.yml.template`
- `infra/docker/alpha/workers/docker-compose.yml.template`
- `infra/docker/alpha/management-api/docker-compose.yml.template`
- `infra/docker/alpha/management-web/docker-compose.yml.template`

`alpha_api_up`, `alpha_web_up`, `alpha_management_api_up`, `alpha_management_web_up`, and
`alpha_workers_pull` run `docker compose` against `infra/docker/alpha/<app>/docker-compose.yml`.
That file is not in the repo. The target fails until a `docker-compose.yml` sits beside the
template.

## Infra

From the repo root:

```bash
make alpha_network_create
make alpha_setup
```

`alpha_network_create` creates the Docker network `podverse_alpha_network`. `alpha_setup` starts
db, mq, and keyvaldb (`alpha_infra_up`), then `alpha_db_init`, then `alpha_management_db_init`.

`alpha_management_db_init` prints `make alpha_management_superuser_create` as the next step. That
target prints `make alpha_management_api_up` as the next step.

Targets that start a service depend on files in `infra/config/alpha/`. When one is missing, Make
copies it from the matching example in `infra/config/env-templates/`.

## App targets

```bash
make alpha_api_up
make alpha_web_up
make alpha_management_api_up
make alpha_management_web_up
```

Each has a matching `_down` target. Workers has pull and down only:

```bash
make alpha_workers_pull
make alpha_workers_down
```

There is no `alpha_workers_up` target.

`make alpha_all_down` stops keyvaldb, web, api, workers, mq, db, management web, management api,
and the management database. It does not start them again. `make alpha_infra_up` starts db, mq,
and keyvaldb only. Bring apps back with the `*_up` targets above.

## Local image startup

When an api or management-api container exits with
`Cannot find module '@podverse/helpers-config'` (or another `@podverse/*` package), build the
local test images and start the process:

```bash
make validate_docker
docker run --rm -e NODE_ENV=production \
  -e DATABASE_URL="postgres://user:pass@host:5432/db" \
  podverse-api:test node apps/api/dist/index.js
```

Management-api uses the image `podverse-management-api:test` and the command
`node apps/management-api/dist/index.js`.

The image can build and still fail at start when the Dockerfile runner stage does not copy a
workspace package the app loads. The copy in that stage is `COPY --from=builder /opt/packages/...`.

## Related

- [PUBLISH](PUBLISH.md)
- [PRODUCTION-RELEASE](PRODUCTION-RELEASE.md)
- [Alpha deploy (operator-only, org-shared)](../../../org-shared/docs/ALPHA-DEPLOY.md)
- [Remote Kubernetes (GitOps)](/docs/development/k8s/REMOTE-K8S-GITOPS.md)
