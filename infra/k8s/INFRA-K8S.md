# Podverse Kubernetes

Deployment scripts and Kubernetes manifests for the Podverse ecosystem.

For a domain-agnostic remote-cluster guide that uses a separate GitOps repository, see
[`docs/development/k8s/REMOTE-K8S-GITOPS.md`](/docs/development/k8s/REMOTE-K8S-GITOPS.md) (including **container probe defaults** for `infra/k8s/base` workloads).

### Local ops bundle validation (monorepo only)

Remote GitOps uses a **separate repository**; it does not include this step. When you edit
`infra/k8s/base/ops` here, compile from **monorepo root** to catch kustomize errors:

```bash
kubectl kustomize infra/k8s/base/ops --load-restrictor LoadRestrictionsNone >/dev/null
```

## Architecture Overview

This repository uses a GitOps workflow (via ArgoCD) to manage the Podverse infrastructure on a K3s cluster.

### Layers

1.  **Infrastructure (System)**: Cluster-wide services that must exist _before_ applications are deployed.
    - **Traefik**: Ingress Controller (Ports 80/443).
    - **Cert-Manager**: Automates SSL certificates via Let's Encrypt.
    - **ClusterIssuers**: Validates domain ownership (DigitalOcean/Cloudflare).
    - **StorageClass**: Local Path Provisioner (default in K3s).

2.  **Applications (Tenants)**: The actual Podverse environments.
    - **Alpha**: `podverse-alpha` namespace. Bleeding edge / Dev.
    - **Beta/Prod**: (Future) Stable environments.

## Prerequisites

Before deploying the Application manifests (in `infra/k8s/alpha`), ensure the following Infrastructure is running:

1.  **K3s Cluster**: Up and running (e.g., on NixOS/Proxmox).
2.  **Cert-Manager**: Installed in `cert-manager` namespace.
    - _Verification_: `kubectl get pods -n cert-manager`
3.  **ClusterIssuer**: configured for your DNS provider (e.g., `letsencrypt-prod`).
    - _Verification_: `kubectl get clusterissuer letsencrypt-prod`
4.  **Secrets**:
    - Cloud Provider Tokens (e.g., `digitalocean-api-token-secret`) must be present in the `cert-manager` namespace for DNS challenges.

## Directory Structure

- `base/` — shared manifests (workloads, ops CronJobs, monitoring rules).
- `alpha/` — reference overlays. `alpha/apps/` holds the Application definitions. The namespace
  manifest is `alpha/common/namespace.yaml`.
- `alpha-application.yaml` — in-repo root Application. Its source path is `infra/k8s/alpha/apps`.
- `argocd/examples/` — templates to copy into a GitOps repo. See
  [INFRA-K8S-ARGOCD-EXAMPLES.md](argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md).
- `scripts/` — helpers. Index: [INFRA-K8S-SCRIPTS.md](scripts/INFRA-K8S-SCRIPTS.md).
  Secret generators:
  [INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md).
- `system/` — cluster-wide config, including `system/traefik-config.yaml`.
- `alpha/examples/` — copy-and-adapt alerting, extension metrics, and the alert-triage read role.
  Each folder's README is the procedure.
- `profiles/` — copy-and-adapt minimum, medium, and large sizing envelopes. See
  [INFRA-K8S-PROFILES.md](profiles/INFRA-K8S-PROFILES.md).

## Workload resources

`infra/k8s/base` sets CPU and RAM requests and limits on the long-running workloads. Requests are
the scheduling reservation. Limits stay high enough for bursts. A GitOps overlay may raise a
value for a busy instance.

Directory-filter defaults to a small catalog: request `100m` CPU / `256Mi` RAM, limit `500m` /
`1Gi`. A catalog around 500k items needs a larger override, about `512Mi`–`768Mi` RAM request and
a `2Gi` RAM limit. Busy Postgres instances can raise the base `250m` / `512Mi` request to
`500m` / `768Mi`.

Self-hosters pick a node pool, replica counts, and PVC sizes from
[INFRA-K8S-PROFILES.md](profiles/INFRA-K8S-PROFILES.md). Those profiles render the bases with
copy-and-adapt patches. GitOps copies the patches into its own overlays.

## Secrets

How to generate each secret, including `create_all_secrets_auto_gen.sh`, is
[INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md).
For a remote cluster, run the copies in the GitOps repo. The checklist is
[REMOTE-K8S-GITOPS.md](/docs/development/k8s/REMOTE-K8S-GITOPS.md).

## Remote deploy

A remote cluster uses a separate GitOps repository. Do not `kubectl apply` `infra/k8s/alpha/`
or `infra/k8s/alpha-application.yaml` from this checkout for that deploy. Live environment
Applications are the copies in the GitOps repo. Starter files are
[INFRA-K8S-ARGOCD-EXAMPLES.md](argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md). The in-repo
Applications already set automated sync, prune, and self-heal.

## Ops jobs

### Ops: first deploy migrations (automatic)

When Argo CD syncs the **ops** Application (sync wave `-1`, before API at `0`), the PostSync hook Job
[`db-bootstrap-migrations.job.yaml`](base/ops/db-bootstrap-migrations.job.yaml) (`ops-db-bootstrap-migrations`)
waits for Postgres init (`0004`/`0005` baselines), runs app and management linear migrations idempotently,
verifies `API_EXPECTED_MIGRATION_FILENAME` / `MANAGEMENT_API_EXPECTED_MIGRATION_FILENAME`, and records a
bootstrap marker in `podverse_k8s_bootstrap_state` (management database). **Do not** manually trigger
`ops-db-migrate-app` / `ops-db-migrate-management` on first deploy for a fresh PVC.

After the marker exists, ops re-syncs skip migration work. Create the management superuser manually:

```bash
K8S_NAMESPACE=podverse-alpha npm run management:superuser:create:k8s
```

For **schema updates** (new `0002_*.sql` and later) or **recovery** after logical wipe, use the suspended
migrate CronJobs below.

### Ops: drop schema, full bootstrap prep, then migrate

[`infra/k8s/base/ops/db-drop-everything.cronjob.yaml`](base/ops/db-drop-everything.cronjob.yaml) drops
the `listener_identity` schema and recreates an empty `public` schema in the app database
(`DB_APP_NAME`), and recreates an empty `public` schema in the management database
(`DB_MANAGEMENT_NAME`), using each database’s owner credentials from `podverse-db-opaque` and
`podverse-management-db-opaque`.
That recreates empty `public` schemas **without** the role sync and grants from StatefulSet bootstrap
([`0001_create_app_db_users.sh`](base/db/source/bootstrap/0001_create_app_db_users.sh),
[`0002_create_management_db_users.sh`](base/db/source/bootstrap/0002_create_management_db_users.sh)), so
migrate jobs fail until bootstrap logic is re-applied.

Run **`ops-db-rebootstrap-roles`** ([`db-rebootstrap-roles.cronjob.yaml`](base/ops/db-rebootstrap-roles.cronjob.yaml))
after a drop and **before** migrate jobs: it runs the ops script
[`rebootstrap-full-bootstrap.sh`](base/ops/source/database/runner/rebootstrap-full-bootstrap.sh), which mirrors the full
`0001` + `0002` sequences over TCP (roles, passwords, `CREATE DATABASE` if missing, grants, default privileges) —
idempotent, manual CronJob only (`suspend: true`).

Example (`podverse-alpha` namespace):

```bash
kubectl -n podverse-alpha create job --from=cronjob/ops-db-drop-everything ops-db-drop-everything-manual
kubectl -n podverse-alpha create job --from=cronjob/ops-db-rebootstrap-roles ops-db-rebootstrap-roles-manual
kubectl -n podverse-alpha create job --from=cronjob/ops-db-migrate-app ops-db-migrate-app-manual
kubectl -n podverse-alpha create job --from=cronjob/ops-db-migrate-management ops-db-migrate-management-manual
kubectl -n podverse-alpha create job --from=cronjob/ops-db-verify-bootstrap-contract ops-db-verify-bootstrap-contract-manual
```

Operator order after a logical wipe: **drop → rebootstrap → migrate-app → migrate-management → verify-bootstrap-contract**.
For **`DROP DATABASE`** or a corrupted volume, delete the DB StatefulSet pod + PVC and let
`docker-entrypoint-initdb.d` run again instead.

### Ops: embed demo showcase feeds (Podcast Index)

[`seed-embed-demo-showcase-feeds.cronjob.yaml`](base/ops/seed-embed-demo-showcase-feeds.cronjob.yaml) runs the
workers command `seedEmbedDemoShowcaseFeeds` (parse showcase Podcast Index feeds and upsert
`embed_demo_showcase` rows). Suspended CronJob only (`suspend: true`); not scheduled.

From monorepo root:

```bash
make local_seed_embed_demo_feeds_k8s
# or: K8S_NAMESPACE=podverse-alpha npm run seed:embed-demo-showcase-feeds:k8s
```

Requires workers image, DB/MQ secrets, and Podcast Index credentials (`podverse-api.podcastindex.org-opaque`).
This is the K8s equivalent of `make local_seed_embed_demo_feeds` only (not deterministic E2E embed fixtures).

### Ops: enqueue every feed (`mqRSSAddAll`)

[`mq-rss-add-all.cronjob.yaml`](base/ops/mq-rss-add-all.cronjob.yaml) runs `mqRSSAddAll -q rss-normal`,
which loads every feed and sends one parse message per feed to `rss-normal`. Suspended CronJob only
(`suspend: true`); never unsuspend it onto a schedule. The only run is a one-off Job:

```bash
kubectl create job --from=cronjob/mq-rss-add-all mq-rss-add-all-$(date +%s) -n <ns>
```

`-f` force-parses every feed. Add it on that one-off Job only, never in the manifest. The Job
allows 2Gi of memory and 6 hours because it holds the full feed list.

## Kustomize

Use Kustomize to render overlays locally, matching what ArgoCD applies. Because bases live outside the overlay folders, include the relaxed load restrictor flag.

- Keep `base/<component>/kustomization.yaml` self-contained: do not import sibling directories with `../`.
- Compose shared cross-component resources (for example `base/product-membership`) in the **common** overlay (`alpha/common`, or your GitOps `common` equivalent) so one sync path owns namespace-wide ConfigMaps; workload overlays reference them only via Deployments.
- **`base/common`** ships ingress/TLS plus `podverse-integrations-config`,
  `podverse-extensions-config`, and `podverse-catalog-config` (`source/integrations/`,
  `source/extensions/`, `source/catalog/`). GitOps `common` overlays merge overrides when
  enabling.
- **Example `infra/k8s/alpha`:** integrations and extensions are **disabled by default** via remote `base/common`; workload overlays keep `prometheus-sidecar` and `extension-prometheus` image pins commented. Copy the pattern into your GitOps repo and enable via merge overrides + workload components.
- Built-in web integrations: `podverse-integrations-config` from `base/common/source/integrations/integrations.env` — mounted on **runtime-config sidecars only** (web + management-web); see [docs/operations/integrations/INTEGRATIONS-WEB.md](/docs/operations/integrations/INTEGRATIONS-WEB.md).
- Instance catalog settings: `podverse-catalog-config` from
  `base/common/source/catalog/catalog.env`, blank by default. Mounted on the API, on the workers
  that parse feeds or read Podcast Index, and on the web runtime-config sidecar with
  `prefix: NEXT_PUBLIC_`. To narrow an instance, merge the ConfigMap in your GitOps `common`
  overlay (`behavior: merge`) and restart the API, web, and workers pods. While the allowlist is
  set, `mq-rss-add-catalog-allowlist` runs every 15 minutes and management-api mounts this
  ConfigMap plus `podverse-api.podcastindex.org-opaque` so an admin can add directory ids.
  Keys and behavior: `apps/web/ENV.md`, `apps/api/ENV.md`, `apps/workers/ENV.md`.
- Prometheus extension sidecar: optional Kustomize **components** under `base/common/components/` (enable per workload overlay; see [docs/operations/platform/DOCS-OPERATIONS-PLATFORM.md](/docs/operations/platform/DOCS-OPERATIONS-PLATFORM.md)).

```bash
kustomize build --load-restrictor LoadRestrictionsNone infra/k8s/alpha/workers/
```

Other overlays render the same way (e.g., `infra/k8s/alpha/api`, `infra/k8s/alpha/web`, `infra/k8s/alpha/db`). Add `| kubectl apply -f - --dry-run=client` to validate locally before pushing to Git.

## CronJob contract

Every CronJob under `infra/k8s/base/` has `metadata.labels.podverse-schedule`: `manual` when that
manifest sets `spec.suspend: true`, and `scheduled` otherwise.
`spec.jobTemplate.spec.activeDeadlineSeconds` is required so a run that never exits is stopped
instead of blocking the next one under `concurrencyPolicy: Forbid`. Worker and management-api Job
pods (`restartPolicy: Never`) set `podFailurePolicy` so exit 78 (startup config missing) fails the
Job immediately, without retries. Postgres and `node:26-slim` ops CronJobs do not exit 78, so they
do not set that policy.

`bash infra/k8s/scripts/check_cronjob_contract.sh` fails when a CronJob is missing the label, the
deadline, or `spec.concurrencyPolicy`, or when the label does not match `spec.suspend`. It also
fails when a `ghcr.io/podverse/podverse/` image under `infra/k8s/base/cron/` is missing from
`images:` in the alpha cron overlay, so every Podverse image that base uses is pinned there. A
CronJob in that directory whose first container image is `ghcr.io/podverse/podverse/workers` must
include init containers `wait-postgres` and `wait-app-migrations`. One whose first container image
is `ghcr.io/podverse/podverse/management-api` must include `wait-postgres` and
`wait-management-migrations`. Names that match the cron base patches (`worker-*` and
`management-api-admin-session-purge`) are checked from those patches. Ops CronJobs are not part of
this init check. CI runs that script before Node setup.

## Prometheus rules (`base/monitoring`)

`infra/k8s/base/monitoring` is a reusable Prometheus rule bundle. Kustomize generates ConfigMap
`podverse-prometheus-rules` (`disableNameSuffixHash: true`, no base namespace; the consumer overlay
sets the namespace). The bundle contains:

- `podverse.rules.yaml`: Podverse contract alerts using `podverse-schedule`, `worker-recent-feeds`,
  and startup-config exit code 78.
- `workloads.rules.yaml`: generic namespace workload alerts (CronJobs, Jobs, Deployments, and
  container restarts) for Podverse and other workloads in the same cluster.

These rules need kube-state-metrics started with:

```text
--metric-labels-allowlist=cronjobs=[podverse-schedule]
```

Mount `podverse-prometheus-rules` and include both files in Prometheus `rule_files`. The
copy-and-adapt scrape, Alertmanager, and ntfy wiring is in
[optional-alerting/README.md](alpha/examples/optional-alerting/README.md).

```bash
nix shell nixpkgs#prometheus.cli -c promtool check rules infra/k8s/base/monitoring/podverse.rules.yaml infra/k8s/base/monitoring/workloads.rules.yaml
nix shell nixpkgs#prometheus.cli -c promtool test rules infra/k8s/base/monitoring/rules.test.yaml
```

## Secrets and SOPS

- Encrypted secrets live under [secrets/](secrets/) at the monorepo root. Decrypt with `sops -d` when applying manually.
- Secret generators in
  [INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md)
  and the other helpers in [INFRA-K8S-SCRIPTS.md](scripts/INFRA-K8S-SCRIPTS.md) assume SOPS keys
  are available and `nix develop` provides required binaries.
- Never commit decrypted secrets; ArgoCD consumes the encrypted files directly.
- If an encrypted Secret lacks a key its generator emits, prefer re-running the matching **`create_*`** script (see [INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md)); merge with **`sops`** only when you must preserve unrelated material.

## Linting and Formatting

K8s manifests use **their own Prettier rules** (not repo-wide YAML rules) to match patterns already used in k8s files.

### Configuration

- **Tool:** Prettier
- **Where configured:** Root `.prettierrc.json`, **overrides** section for `infra/k8s/**/*.yml` and `infra/k8s/**/*.yaml`
- **Options:**
  - `singleQuote: false` (double quotes for strings)
  - `tabWidth: 2` (2-space indentation)
  - `printWidth: 140` (wider than repo default of 100 to avoid wrapping long env values and list items)

### Intent

Rules match patterns already used in k8s files (double quotes, 2 spaces, wider line length) and are **not** the same as repo-wide YAML (e.g., 100-char width elsewhere). The wider `printWidth` reduces unnecessary line breaks in long ConfigMap values and array items.

### How to Run

From repo root:

```bash
npm run prettier:write  # Format all files including k8s
npm run lint:fix         # Lint and format all files
```

**Format-on-save:** VS Code/Cursor automatically applies k8s overrides when saving files under `infra/k8s/`.

Before committing, run `npm run prettier:write` or `npm run lint:fix` from the repo root when you
change k8s YAML (CI `validate` also enforces lint).

### Important

- **Do not** add `infra/k8s/` to `.prettierignore`; K8s files are formatted with their own overrides
- K8s files are intentionally included in normal Prettier runs with their own overrides
- See `.cursor/skills/k8s/SKILL.md` and `.cursor/rules/infra-k8s.mdc` for full patterns
