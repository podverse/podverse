**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Publish, promote, and the Docker alpha host

One obvious page for each task in this set. Image tags and the staging build stay on `PUBLISH.md`. The RTM runbook stays on `PRODUCTION-RELEASE.md` and is not shortened. The promotion essay that restates those two pages is merged into `PUBLISH.md` and removed. `ALPHA-DEPLOYMENT.md` stays at the same path and becomes the Docker Compose alpha host page.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `.cursor/`, `docs/proposals/`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `docs/development/CONTRIBUTING.md`, `scripts/publish/README.md`, `infra/k8s/`, or `docs/development/k8s/`.

## Rows

R3, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/operations/deploy/PUBLISH.md`
- `docs/operations/deploy/PRODUCTION-RELEASE.md`
- `docs/operations/deploy/ALPHA-DEPLOYMENT.md`
- `docs/development/release/STAGING-MAIN-PROMOTION.md`

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

- `docs/development/release/STAGING-MAIN-PROMOTION.md` → `docs/operations/deploy/PUBLISH.md` (merged, then the old file is deleted)

No other path in this plan changes. `docs/development/release/` has no other files. After the delete, do not add a replacement page in that directory.

## Leave

`PRODUCTION-RELEASE.md` is the short path for the RTM task. Change only the one sentence named below. Do not shorten the prerequisites, the script table, the troubleshooting table, or the rollback section.

Do not copy the force-push reset lines from the current `ALPHA-DEPLOYMENT.md` troubleshooting table into any page. `PRODUCTION-RELEASE.md` already tells the operator to align `main` with `staging` and to use a pull request when the push is denied.

Do not copy the runtime-config bullets out of `PUBLISH.md` into another file. `apps/web/ENV.md` and `apps/management-web/ENV.md` already state that contract. Those files are area O. Do not edit them.

## PUBLISH.md

Change only the parts named here. Leave every other paragraph and table as it is, including the opening branch table, the naming table, the image table, and the main-workflow paragraph.

1. Delete the whole section `## Runtime config lifecycle (web + management-web)` and the blank lines that belong to it.

2. Insert this section after `## Main workflow (promote)` and before `## How to publish`. The bash fence is part of the doc.

~~~~markdown
## Before a staging sync

From the repo root:

```bash
make validate
make validate_docker
```

`make validate` is the pre-push check in `makefiles/local/Makefile.local.validate.mk`: audit, package build, lint, type-check, local env setup, and app build. `make validate_docker` runs that check, then builds local test images. The local tags are `podverse-api:test`, the web and management-web base images from `local_build_web_base` and `local_build_management_web_base`, `podverse-web:test`, `podverse-web-runtime-config:test`, `podverse-workers:test`, `podverse-management-api:test`, `podverse-management-web:test`, and `podverse-management-web-runtime-config:test`. This does not push to GHCR.
~~~~

3. Replace the whole `## How to publish` section, including its script list and the line about not fast-forwarding `main` from `develop`, with the section below. The bash fences are part of the doc.

~~~~markdown
## How to publish

Operator steps, including `bump-version.sh`, `sync-develop-to-staging.sh`, `preflight-rtm-promote.sh`, and `sync-staging-to-main.sh`, are [PRODUCTION-RELEASE.md](PRODUCTION-RELEASE.md). Run them from the repo root on `develop`. Do not fast-forward `main` from `develop`.

Optional staging-only manual run: **Actions** → **Publish (staging)** → **Run workflow**, or from a checkout:

```bash
gh workflow run publish-staging.yml
gh workflow run publish-staging.yml -f version_override=5.2.1-staging.99
```

`version_override` is an exact staging tag. When that tag already points at the same commit, the reserve step accepts it. See Atomic version reservation below.

When a workflow fails:

```bash
gh run list --workflow=publish-staging.yml
gh run list --workflow=publish-main.yml
gh run view <run-id> --log-failed
gh run rerun <run-id> --failed
```
~~~~

4. In `## How to consume the images`, add this line at the end of the floating `:staging` pull fence, after the `management-web-runtime-config` line:

```bash
docker pull ghcr.io/podverse/podverse/extension-prometheus:staging
```

Replace the sentence that sends the reader to `ALPHA-DEPLOYMENT.md` for "the full preprod flow" with:

```markdown
See [ALPHA-DEPLOYMENT](ALPHA-DEPLOYMENT.md) for the Docker Compose alpha host, and the [K8S skill](/.cursor/skills/k8s/SKILL.md) for overlay `newTag` conventions under `infra/k8s/alpha/`.
```

5. At the end of `## Atomic version reservation`, add this paragraph. Keep the existing paragraph.

```markdown
The git ref is created before every image is pushed. A failed publish after that can leave `refs/tags/X.Y.Z-staging.N` on the commit without a full image set. Treat that run as unusable.
```

6. After that section, add this closing paragraph. Do not add a heading for it. Do not add the unimplemented stricter-policy list from `STAGING-MAIN-PROMOTION.md`.

```markdown
Metaboost uses the same branch and tag pattern with different image names. Its note is `metaboost/docs/development/release/STAGING-MAIN-PROMOTION.md`.
```

## PRODUCTION-RELEASE.md

Replace only this sentence:

```markdown
For staging builds and tag naming, see [PUBLISH](PUBLISH.md) and
[STAGING-MAIN-PROMOTION](/docs/development/release/STAGING-MAIN-PROMOTION.md).
```

with:

```markdown
For staging builds and tag naming, see [PUBLISH](PUBLISH.md).
```

## ALPHA-DEPLOYMENT.md

Replace the file with the page below. The path stays `docs/operations/deploy/ALPHA-DEPLOYMENT.md`. Do not keep the mermaid diagram, the release-train steps, the manual git commands, the workflow-dispatch section, the GHCR pull list, or the troubleshooting table. Those tasks now live on `PUBLISH.md` and `PRODUCTION-RELEASE.md`. The bash fences in the page are part of the doc.

~~~~markdown
# Alpha Docker host

Image tags and the staging build are [PUBLISH](PUBLISH.md). Promoting those images to production tags is [PRODUCTION-RELEASE](PRODUCTION-RELEASE.md). A remote Kubernetes cluster is [Remote Kubernetes (GitOps)](/docs/development/k8s/REMOTE-K8S-GITOPS.md).

This page is the Docker Compose alpha host driven by the root Makefile (`makefiles/alpha/Makefile.alpha.infra.mk`).

## Compose files

These compose files are committed, and the infra targets use them:

- `infra/docker/alpha/db/docker-compose.yml`
- `infra/docker/alpha/mq/docker-compose.yml`
- `infra/docker/alpha/keyvaldb/docker-compose.yml`

These are templates. The image line is a `REPLACE_WITH_*_VERSION` placeholder. No make target renders them to `docker-compose.yml`:

- `infra/docker/alpha/api/docker-compose.yml.template`
- `infra/docker/alpha/web/docker-compose.yml.template`
- `infra/docker/alpha/workers/docker-compose.yml.template`
- `infra/docker/alpha/management-api/docker-compose.yml.template`
- `infra/docker/alpha/management-web/docker-compose.yml.template`

`alpha_api_up`, `alpha_web_up`, `alpha_management_api_up`, `alpha_management_web_up`, and `alpha_workers_pull` run `docker compose` against `infra/docker/alpha/<app>/docker-compose.yml`. That file is not in the repo. The target fails until a `docker-compose.yml` sits beside the template.

## Infra

From the repo root:

```bash
make alpha_network_create
make alpha_setup
```

`alpha_network_create` creates the Docker network `podverse_alpha_network`. `alpha_setup` starts db, mq, and keyvaldb (`alpha_infra_up`), then `alpha_db_init`, then `alpha_management_db_init`.

`alpha_management_db_init` prints `make alpha_management_superuser_create` as the next step. That target prints `make alpha_management_api_up` as the next step.

Targets that start or stop a service read `infra/config/alpha/*.env`. Make stops when a required env file is missing.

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

`make alpha_all_down` stops keyvaldb, web, api, workers, mq, db, management web, management api, and the management database. It does not start them again. `make alpha_infra_up` starts db, mq, and keyvaldb only. Bring apps back with the `*_up` targets above.

## Local image startup

When an api or management-api container exits with `Cannot find module '@podverse/helpers-config'` (or another `@podverse/*` package), build the local test images and start the process:

```bash
make validate_docker
docker run --rm -e NODE_ENV=production \
  -e DATABASE_URL="postgres://user:pass@host:5432/db" \
  podverse-api:test node apps/api/dist/index.js
```

Management-api uses the image `podverse-management-api:test` and the command `node apps/management-api/dist/index.js`.

The image can build and still fail at start when the Dockerfile runner stage does not copy a workspace package the app loads. The copy in that stage is `COPY --from=builder /opt/packages/...`.

## Related

- [PUBLISH](PUBLISH.md)
- [PRODUCTION-RELEASE](PRODUCTION-RELEASE.md)
- [Remote Kubernetes (GitOps)](/docs/development/k8s/REMOTE-K8S-GITOPS.md)
~~~~

## Delete

Delete `docs/development/release/STAGING-MAIN-PROMOTION.md` only after the orphan-tag paragraph and the Metaboost sentence are in `PUBLISH.md`.

Inside this plan's files, the only link to that deleted path is the sentence in `PRODUCTION-RELEASE.md`, replaced above. Do not edit links in any other file.
