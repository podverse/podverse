# Directory filter engine host

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

https://github.com/podverse/podverse/issues/474

## Rows

R1, R6, R11, R21, R29

## Runs after

none

## Files

infra/docker/local/directory-filter/docker-compose.yml
infra/docker/alpha/directory-filter/docker-compose.yml
infra/config/env-templates/directory-filter.env.example
infra/k8s/base/directory-filter/kustomization.yaml
infra/k8s/base/directory-filter/service.yaml
infra/k8s/base/directory-filter/statefulset.yaml
infra/k8s/alpha/directory-filter/kustomization.yaml
infra/k8s/alpha/apps/directory-filter.yaml
infra/k8s/argocd/examples/podverse-alpha/directory-filter.yaml
infra/k8s/scripts/secret-generators/create_directory_filter_secret.sh
makefiles/local/Makefile.local.infra.mk
makefiles/local/Makefile.local.env.mk
makefiles/alpha/Makefile.alpha.infra.mk
makefiles/alpha/Makefile.alpha.env.mk
scripts/local-env/setup.sh
scripts/local-env/local-secrets-lib.sh
scripts/local-env/persist-local-secrets.sh
scripts/local-env/export-local-secrets-to-home.sh
dev/env-overrides/local/local-secrets.env.example
scripts/k8s/alpha-namespace-full-teardown.sh
infra/k8s/scripts/secret-generators/create_all_secrets_auto_gen.sh
infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md
infra/k8s/scripts/check_argocd_app_contract.sh
infra/k8s/argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md
docs/development/k8s/ARGOCD-SYNC-WAVE-CONTRACT.md
docs/development/k8s/REMOTE-K8S-GITOPS.md
docs/development/k8s/ALPHA-NAMESPACE-FULL-TEARDOWN.md
.cursor/skills/k8s/SKILL.md

## Tests

none

## Release scratchpad

## Directory filter engine process

- Surfaces: k8s, ops, local docker
- Change: An optional Meilisearch Community Edition process can run beside the other data stores. The image is `getmeili/meilisearch:v1.58.0` (not the enterprise image). Service name `podverse-directory-filter`, port 7700, ClusterIP, one replica, 10Gi volume. `make local_infra_up` and `make alpha_infra_up` do not start it. `make local_directory_filter_up` and `make alpha_directory_filter_up` do. The alpha Kubernetes Application deploys it. The master key is a secret. The committed alpha overlay leaves `DIRECTORY_FILTER_ENGINE` and `DIRECTORY_FILTER_URL` empty. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run. Local Docker and the default app env stay off.
- Who notices: operators of alpha and of local Docker
- Operator steps: generate the secret with the other alpha secrets (`create_directory_filter_secret.sh`, included in `create_all_secrets_auto_gen.sh`) before the alpha apps sync. Local start, Root tab: `make local_directory_filter_up`

## Locked names

Plan 21 uses these same strings. Do not rename them.

| Name | Value |
| --- | --- |
| Image | `getmeili/meilisearch:v1.58.0` |
| Kubernetes Service and StatefulSet | `podverse-directory-filter` |
| Container port and Service port | `7700` |
| In-cluster URL | `http://podverse-directory-filter:7700` |
| Data path | `/meili_data` |
| Secret name | `podverse-directory-filter-opaque` |
| Secret keys | `MEILI_MASTER_KEY` and `DIRECTORY_FILTER_API_KEY` (same generated value) |
| Local compose service and container | `podverse_local_directory_filter` |
| Alpha compose service and container | `podverse_alpha_directory_filter` |
| Local host publish | `127.0.0.1:7700:7700` |
| Alpha docker host publish | `127.0.0.1:7700:7700` |
| Argo CD Application | `podverse-alpha-directory-filter` |
| Sync wave | `-2` (with `db`, `keyvaldb`, and `mq`) |

## What this plan does

Add the optional engine process in the same places Valkey is defined: local Docker, alpha Docker, `infra/k8s/base`, and `infra/k8s/alpha`. Copy that file layout. Do not copy Valkey's required startup. This process is off unless an operator starts Docker for it, or the alpha Application is synced.

Meilisearch Community Edition v1.58.0 is the engine (R21). The current edition docs name sharding as the only Enterprise-only feature. This host is one node and does not use sharding. Do not use `getmeili/meilisearch-enterprise`. Do not add a second search product. Do not set Enterprise configuration.

The engine does not tail Postgres. This plan does not index, query, or add a client. Plan 21 owns the client and the app env. Area C sends documents. Area D queries.

## Docker

Local file `infra/docker/local/directory-filter/docker-compose.yml`, shaped like `infra/docker/local/keyvaldb/docker-compose.yml`:

- External network `podverse_local_network`.
- Named volume `podverse_local_directory_filter_data` mounted at `/meili_data`.
- `env_file: ../../../config/local/directory-filter.env`.
- Image `getmeili/meilisearch:v1.58.0`.
- Ports `127.0.0.1:7700:7700` only. Port 7700 is outside the Maestro ADB range 5555–5683.
- `restart: unless-stopped`.
- json-file logging, `max-file: "1"`, `max-size: "50m"`, same as local Valkey.
- Healthcheck uses the image's `curl` (the v1.58.0 Dockerfile installs curl on Alpine):

```yaml
healthcheck:
  test: ["CMD", "curl", "-fsS", "http://127.0.0.1:7700/health"]
  interval: 10s
  timeout: 5s
  retries: 5
```

Alpha file `infra/docker/alpha/directory-filter/docker-compose.yml`, shaped like `infra/docker/alpha/keyvaldb/docker-compose.yml`, with these differences: bind `127.0.0.1:7700:7700` (do not publish 7700 on every interface), volume `podverse_alpha_directory_filter_data`, env file `../../../config/alpha/directory-filter.env`, syslog logging options copied from the alpha Valkey file, same image and healthcheck.

`infra/config/env-templates/directory-filter.env.example` is a Node/Docker env file (double-quote non-empty values, empty values have nothing after `=`):

```text
MEILI_ENV="production"
MEILI_MASTER_KEY=
MEILI_NO_ANALYTICS="true"
MEILI_HTTP_ADDR="0.0.0.0:7700"
MEILI_DB_PATH="/meili_data"
```

`MEILI_ENV=production` makes the process refuse to start without a master key of at least 16 bytes. Leave analytics off. Do not set experimental, embedding, or dump flags.

## Make targets

In `makefiles/local/Makefile.local.infra.mk`:

- `local_directory_filter_up` depends on `local_network_create` and `infra/config/local/directory-filter.env`, then `docker compose -f infra/docker/local/directory-filter/docker-compose.yml up -d`.
- `local_directory_filter_down` runs `docker compose -f infra/docker/local/directory-filter/docker-compose.yml down --remove-orphans`.
- Do not add the up target to `local_infra_up` or `local_setup`.
- Add `-$(MAKE) local_directory_filter_down` to `local_all_down` next to the Valkey down line.
- Add a `down -v` line for this compose file in `local_clean`, next to the Valkey `down -v` line, with the same `|| true` pattern.

In `makefiles/local/Makefile.local.env.mk`:

- Copy rule for `infra/config/local/directory-filter.env` from `infra/config/env-templates/directory-filter.env.example`, same shape as the Valkey copy rule.
- Add that path to the `local_env_setup` prerequisite list and to the `rm -f` list that deletes local env files.

In `makefiles/alpha/Makefile.alpha.infra.mk` and `makefiles/alpha/Makefile.alpha.env.mk`, mirror the Valkey alpha targets and the env copy rule for `infra/config/alpha/directory-filter.env`. Do not add the up target to `alpha_infra_up` or `alpha_setup`. Add the down target to `alpha_all_down` and a `down -v` line to `alpha_clean`.

`make local_env_setup` creates the container env file when it is missing. It does not start the container.

## Local master key

`scripts/local-env/setup.sh` generates `MEILI_MASTER_KEY` with the existing `generate_hex_32` helper when the key is empty, and writes it only to `infra/config/local/directory-filter.env`.

- Add `DIRECTORY_FILTER_ENV="infra/config/local/directory-filter.env"` next to `KEYVALDB_ENV`.
- Resolve the key from the home override `MEILI_MASTER_KEY`, then from that env file, then generate. Follow `resolve_secret_keyval` (home override, then file, then `generate_hex_32`). A hex string of 64 characters is 32 bytes, which clears the 16-byte minimum.
- `upsert_var` that value onto `MEILI_MASTER_KEY` in the container env file only.
- Do not write `DIRECTORY_FILTER_ENGINE`, `DIRECTORY_FILTER_URL`, or `DIRECTORY_FILTER_API_KEY` into `apps/api/.env`, `apps/workers/.env`, or the infra api/workers env files. An empty app trio stays off. Plan 21 defines that trio.

Also persist the key the way Valkey's password is persisted:

- `scripts/local-env/local-secrets-lib.sh` `local_secrets_var_names`: add `MEILI_MASTER_KEY`.
- `scripts/local-env/persist-local-secrets.sh`: when `infra/config/local/directory-filter.env` exists, `persist_if_home_empty` for `MEILI_MASTER_KEY`.
- `scripts/local-env/export-local-secrets-to-home.sh`: same file, `upsert_always` for `MEILI_MASTER_KEY`.
- `dev/env-overrides/local/local-secrets.env.example`: add an empty `MEILI_MASTER_KEY=` under a short comment that it is the directory filter engine master key. Do not edit a filled `local-secrets.env`. Do not put a real key in git.

Alpha Docker does not get a generated key from `setup.sh`. The copy rule leaves `MEILI_MASTER_KEY` empty until an operator fills `infra/config/alpha/directory-filter.env`. That file is local config, not committed.

## Kubernetes workload

`infra/k8s/base/directory-filter/` follows `infra/k8s/base/keyvaldb/` except the data volume is a claim, like `infra/k8s/base/db/statefulset.yaml`.

Service `service.yaml`:

- Name `podverse-directory-filter`, `ClusterIP`, selector `app: directory-filter`, TCP port `7700` to target port `7700`.
- No Ingress. Do not add this Service to `infra/k8s/base/common` or any public host.

StatefulSet `statefulset.yaml`:

- Name `podverse-directory-filter`, `serviceName: podverse-directory-filter`, `replicas: 1`.
- Pod label and selector `app: directory-filter`.
- Container name `directory-filter`, image `getmeili/meilisearch` with no tag (the kustomization sets `v1.58.0`).
- `securityContext` on the container: `runAsUser: 1000`, `runAsGroup: 1000`, `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, drop capability `ALL`. The v1.58.0 image is Alpine and has no `USER`; uid 1000 is set here. Pod `securityContext.fsGroup: 1000` so the claim is writable. Do not set `readOnlyRootFilesystem` (the process writes `/meili_data`).
- Port `7700`, name `http`.
- Env (values are strings):

```yaml
env:
  - name: MEILI_ENV
    value: "production"
  - name: MEILI_NO_ANALYTICS
    value: "true"
  - name: MEILI_HTTP_ADDR
    value: "0.0.0.0:7700"
  - name: MEILI_DB_PATH
    value: "/meili_data"
  - name: MEILI_MASTER_KEY
    valueFrom:
      secretKeyRef:
        name: podverse-directory-filter-opaque
        key: MEILI_MASTER_KEY
```

The master-key ref is not optional. The pod stays down until the secret exists. API and workers do not use this key name; plan 21 mounts `DIRECTORY_FILTER_API_KEY` from the same secret as optional on those workloads.

- Volume `data` from `volumeClaimTemplates`, mount `/meili_data`. Claim: `ReadWriteOnce`, `storageClassName: local-path`, `storage: 10Gi`. Copy the claim shape from `infra/k8s/base/db/statefulset.yaml` (`volumeClaimTemplates`, not `emptyDir`).
- Requests `cpu: 100m`, `memory: 256Mi`. Limits `cpu: 500m`, `memory: 1Gi`. Integers and quantities stay unquoted where the db StatefulSet leaves them unquoted. Probe seconds are unquoted integers.
- Readiness and liveness `httpGet` path `/health` port `7700`. Readiness `initialDelaySeconds: 5`, liveness `initialDelaySeconds: 10`, both `periodSeconds: 10`. `/health` returns 200 when the process can answer.

`kustomization.yaml` lists `service.yaml` and `statefulset.yaml`, label pair `environment: base` with `includeSelectors: true`, and:

```yaml
images:
  - name: getmeili/meilisearch
    newTag: "v1.58.0"
```

No ConfigMap. The process env is on the StatefulSet.

`infra/k8s/alpha/directory-filter/kustomization.yaml` matches `infra/k8s/alpha/keyvaldb/kustomization.yaml`:

- Resource URL `https://github.com/podverse/podverse//infra/k8s/base/directory-filter?ref=X.Y.Z-staging.N` (keep the double slash; the Valkey overlay uses it).
- `namespace: podverse-alpha`.
- Labels `app: podverse-directory-filter`, `environment: alpha`, `includeSelectors: true`.
- Same image `newTag: "v1.58.0"`.
- Do not add a secret generator line that commits ciphertext. The Valkey overlay's commented secret line can be copied as a comment pointing at `secrets/podverse-alpha-directory-filter-opaque.enc.yaml`.

`infra/k8s/alpha/apps/directory-filter.yaml` matches `infra/k8s/alpha/apps/keyvaldb.yaml`: `metadata.name: podverse-alpha-directory-filter`, `namespace: argocd`, project `podverse`, repo `https://github.com/podverse/podverse.git`, `targetRevision: X.Y.Z-staging.N`, path `infra/k8s/alpha/directory-filter`, destination namespace `podverse-alpha`, automated prune and selfHeal. Add the StatefulSet `ignoreDifferences` block from `infra/k8s/alpha/apps/db.yaml`, with `name: podverse-directory-filter` and the same two `jqPathExpressions` for `.spec.volumeClaimTemplates[0].apiVersion` and `.kind`. Do not put a sync-wave annotation on this in-repo Application. The example file carries the wave.

`infra/k8s/argocd/examples/podverse-alpha/directory-filter.yaml` matches `infra/k8s/argocd/examples/podverse-alpha/keyvaldb.yaml`, plus the same `ignoreDifferences` block, plus:

```yaml
annotations:
  argocd.argoproj.io/sync-wave: "-2"
```

Path in the example: `apps/podverse-alpha/directory-filter`. Placeholders stay `<argocd-project>`, `<gitops-repo-url>`, `<gitops-branch>`.

## Secret generator

`infra/k8s/scripts/secret-generators/create_directory_filter_secret.sh` copies the flag handling, `openssl rand -hex 32`, dry-run, and `sops --encrypt` tail of `create_keyvaldb_secret.sh`.

- `SECRET_NAME="podverse-directory-filter-opaque"`.
- `NAMESPACE="podverse-${ENVIRONMENT}"`.
- Default output `./secrets/podverse-${ENVIRONMENT}-directory-filter-opaque.enc.yaml`.
- One generated value is written to both `--from-literal=MEILI_MASTER_KEY=` and `--from-literal=DIRECTORY_FILTER_API_KEY=`.
- Interactive mode rejects an empty value and a value shorter than 16 characters.
- Do not run the script. Do not commit decrypted YAML.

In `create_all_secrets_auto_gen.sh`, add `create_directory_filter_secret.sh` to `AUTO_GEN_SCRIPTS` immediately after `create_keyvaldb_secret.sh`, and add `./secrets/podverse-${ENVIRONMENT}-directory-filter-opaque.enc.yaml` at the same index in `OUTPUT_FILES`. The arrays are index-aligned.

Document the script in `infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md` next to the Valkey script line.

## Lists that name every data store

Add `directory-filter` at wave `-2` everywhere Valkey's wave is listed:

- `docs/development/k8s/ARGOCD-SYNC-WAVE-CONTRACT.md` canonical order, next to `keyvaldb`.
- `infra/k8s/scripts/check_argocd_app_contract.sh`: `check_wave directory-filter -2` next to `check_wave keyvaldb -2`.
- `infra/k8s/argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md` wave line.
- `docs/development/k8s/REMOTE-K8S-GITOPS.md` both `for` loops that list `keyvaldb` (kustomize compile, and `argocd app sync`). Insert `directory-filter` next to `keyvaldb`.
- `docs/development/k8s/ALPHA-NAMESPACE-FULL-TEARDOWN.md` delete order and the full Application name `podverse-alpha-directory-filter`.
- `scripts/k8s/alpha-namespace-full-teardown.sh` `components` array: insert `directory-filter` next to `keyvaldb` (data stores are deleted after the API and workers).
- `.cursor/skills/k8s/SKILL.md`: add `directory-filter/` under the base tree next to `keyvaldb/`, add the secret script to the generator table, and add the component to any component list in that skill that enumerates `keyvaldb`. Do not edit `llm-guidance/` or `.cursor/skills/abcdeploysteps/` (that skill is the shared guidance checkout).

## Do not

- Do not edit API or workers env, startup validation, Dockerfiles, or package code. Plan 21 does that.
- Do not add the process to CI `test_deps`, lighthouse compose, or management-api.
- Do not add an Ingress, a public port, or a load balancer.
- Do not start this container from `local_infra_up` or `alpha_infra_up`.
- Do not index documents or add a Meilisearch npm package.
