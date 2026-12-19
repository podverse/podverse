## Kubernetes sizing profiles

- Surfaces: infra/k8s, docs
- Change: Add copy-and-adapt minimum, medium, and large Kubernetes sizing profiles with rendered request totals, replica and PVC patches, and self-hoster notes for optional components, storage, and backups.
- Who notices: operators sizing a self-hosted Podverse cluster
- Operator steps: pick a profile, copy the patches into the GitOps overlays, and keep live environment overlays in the GitOps repo
