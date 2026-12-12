---
name: podverse-k8s-patterns
description: Use when editing Podverse Kubernetes manifests, ConfigMaps, Argo CD, Kustomize, or SOPS.
version: 1.0.7
---

# Podverse Kubernetes

Manifests live under `infra/k8s/`. Remote deploys use a separate GitOps repository. Do not put a
secret in a manifest.

Directory layout, ConfigMap env, and SOPS are in [reference.md](reference.md).
