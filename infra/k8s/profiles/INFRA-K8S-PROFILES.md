# Kubernetes sizing profiles

Copy-and-adapt envelopes for a self-hosted Podverse cluster. GitOps keeps per-component
overlays that consume [`infra/k8s/base`](/infra/k8s/base). These profiles render the same
bases with replica and storage patches so an operator can see the request total before
copying patches into a GitOps repo.

Live [`infra/k8s/alpha`](/infra/k8s/alpha) overlays stay on the base defaults. They are the
in-repo reference environment, not the medium profile.

Render from the monorepo root:

```bash
kustomize build --load-restrictor LoadRestrictionsNone infra/k8s/profiles/minimum
kustomize build --load-restrictor LoadRestrictionsNone infra/k8s/profiles/medium
kustomize build --load-restrictor LoadRestrictionsNone infra/k8s/profiles/large
```

GitOps copies files from [`patches/`](patches/) into the matching component overlay. Replica
patches are strategic-merge Deployments. Storage patches are JSON 6902 and need a
`target` for the StatefulSet, as in [`medium/kustomization.yaml`](medium/kustomization.yaml).

## Tiers

| Tier    | Node pool                                           | Workloads                                                                                | Persistent storage                        |
| ------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------- |
| Minimum | 1 node, 4 vCPU / 8 GB, 80 GB disk                   | 1 replica of db, mq, keyvaldb, api, web, management-api, management-web, and each worker | DB 10Gi; directory-filter 10Gi if enabled |
| Medium  | 3 nodes, 4 vCPU / 8 GB                              | 2 api, 2 web, 2 parser-pool workers, 1 management-api/web, directory-filter              | DB 20Gi; directory-filter 20Gi            |
| Large   | 3 nodes, 8 vCPU / 16 GB, or 4 nodes, 4 vCPU / 8 GB+ | 3 api, 3 web, directory-filter, MCP, parser pools at 2                                   | DB 50Gi; directory-filter 50Gi            |

A 3×2 vCPU / 4 GB medium pool fits only with minimal extras and no local observability or
Argo CD.

Rendered long-running requests, using current [`infra/k8s/base`](/infra/k8s/base) values:

| Tier    | Rendered requests   | Includes                                       | Omits                      |
| ------- | ------------------- | ---------------------------------------------- | -------------------------- |
| Minimum | 1.51 CPU / 3.91 GiB | required stack, one replica each               | directory-filter, MCP      |
| Medium  | 2.29 CPU / 5.38 GiB | directory-filter, 2 api, 2 web, 2 parser pools | MCP                        |
| Large   | 2.61 CPU / 6.22 GiB | medium plus 3 api, 3 web, MCP (2 replicas)     | HA Postgres, observability |

A CronJob adds up to `100m` CPU / `512Mi` RAM while it runs. Cluster extras (k3s or the
managed control plane, Traefik, cert-manager, optional Argo CD) sit on top of the Podverse
requests. Node pool sizes above are capacity, not the request sum. Leave headroom for a
rolling update: default `maxSurge` can briefly schedule a second api, web, or worker pod.

Minimum with directory-filter enabled is 1.61 CPU / 4.16 GiB.

## What changes between tiers

Minimum to medium:

- api and web go from 1 replica to 2.
- Parser pools go from 1 replica to 2: `worker-parser-normal`, `worker-parser-ondemand`,
  `worker-parser-live`, `worker-parser-add-by-rss-ondemand`,
  `worker-parser-add-by-rss-ondemand-background`.
- directory-filter is included.
- DB and directory-filter claims go from 10Gi to 20Gi.

Medium to large:

- api and web go from 2 replicas to 3.
- MCP is included (base default 2 replicas).
- DB and directory-filter claims go from 20Gi to 50Gi.
- HA Postgres replaces the single [`base/db`](/infra/k8s/base/db) StatefulSet in GitOps.
  Use CloudNativePG with 3 instances, or managed Postgres. Keep per-instance requests near
  the base `250m` / `512Mi` unless the instance is busy. Give each CNPG instance 20–50Gi.
  The large profile render still uses the single StatefulSet so `kustomize build` stays in
  this repo.

Parser pools on large start at 2 replicas. Raise them when parse lag shows up.

## Optional components

| Component                     | Request cost                        | Notes                                                                                      |
| ----------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| directory-filter              | `100m` / `256Mi`                    | Optional on minimum. Included on medium and large.                                         |
| directory-filter, ~500k items | `100m` / `512Mi`–`768Mi`, limit 2Gi | Copy [`directory-filter-large-catalog.yaml`](patches/directory-filter-large-catalog.yaml). |
| MCP                           | 2 × `50m` / `192Mi`                 | Optional on medium. Included on large.                                                     |
| Prometheus sidecar            | `50m` / `64Mi` per enabled workload | [`prometheus-sidecar`](/infra/k8s/base/common/extensions/components/prometheus-sidecar).   |
| Busy Postgres                 | `500m` / `768Mi` request            | Copy [`db-busy-resources.yaml`](patches/db-busy-resources.yaml).                           |
| Music or topic frontends      | GitOps-specific                     | Not apps in this monorepo. Size them in the GitOps repo that adds them.                    |

## Storage

DB and directory-filter claims use `storageClassName: local-path`. Those volumes are
node-local. Expanding a bound claim is not assumed. Set the profile size before the first
sync, or migrate the volume onto a new claim.

MQ and Valkey use `emptyDir`. Their data does not survive a pod restart.

## Backups, metrics, and logs

A small instance does not need a separate backend cluster. Run backup, metrics, and log
agents on the same cluster and ship to object storage or a central store.

| Tier    | Backups                                          | Metrics and logs                                                 |
| ------- | ------------------------------------------------ | ---------------------------------------------------------------- |
| Minimum | Off-cluster `pg_dump`, or a backup CronJob to S3 | Optional lightweight metrics and logs                            |
| Medium  | Daily Velero or backup to object storage         | Prometheus agent, node-exporter, kube-state-metrics, log shipper |
| Large   | Automated backups and PITR                       | Central Prometheus/Loki/Grafana, or agents shipping there        |

Prometheus, Grafana, Alertmanager, Velero, and CloudNativePG stay in the GitOps repo.
Copy-and-adapt alerting lives in
[`infra/k8s/alpha/examples/optional-alerting`](/infra/k8s/alpha/examples/optional-alerting/README.md).

## Minimum single-node check

This repo renders the profiles. The operator validates minimum on a single 4 vCPU / 8 GB
node:

1. Apply the minimum render, or the equivalent GitOps overlays, with directory-filter and
   MCP omitted.
2. Confirm every long-running Podverse pod becomes Ready.
3. Roll api or web and confirm the replacement pod schedules on that same node.

If the roll cannot schedule, lower surge on that Deployment or add a second node before
calling the node a minimum fit.

## Related

- [INFRA-K8S.md](/infra/k8s/INFRA-K8S.md)
- [REMOTE-K8S-GITOPS.md](/docs/development/k8s/REMOTE-K8S-GITOPS.md)
