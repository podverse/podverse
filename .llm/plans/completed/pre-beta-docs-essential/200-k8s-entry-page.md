**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# One Kubernetes entry page

`infra/k8s/INFRA-K8S.md` is the path-named page for this tree. `infra/k8s/K8S.md` is a shorter copy of it: the copy names `create_workers_secret.sh`, and that script is not in `infra/k8s/scripts/secret-generators/`. Delete the copy.

On `INFRA-K8S.md`, remove the second essay that repeats the App of Apps layout, the secret checklist that restates the generator page, and the `kubectl apply` steps. Remote deploy stays on `docs/development/k8s/REMOTE-K8S-GITOPS.md`. The ops jobs, Kustomize, CronJob contract, Prometheus rules, and lint sections stay as they are.

Do not run tests. Do not edit `.cursor/`, `docs/`, `README.md`, or `AGENTS.md`. Do not edit any file under `infra/k8s/` except the two in Files.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

`docs/development/k8s/REMOTE-K8S-GITOPS.md` already owns remote deploy. Plan 12 keeps that path. This plan only links it.

## Files

- `infra/k8s/INFRA-K8S.md`
- `infra/k8s/K8S.md`

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

- `infra/k8s/K8S.md` → deleted. Readers use `infra/k8s/INFRA-K8S.md`, which already exists. Do not copy `K8S.md` into it.

No other path in this plan changes.

## Leave these pages alone

They are the short path for their task. Do not rename them. Plan 12 and `docs/operations/extensions/PROMETHEUS-METRICS-ENDPOINTS.md` link the example README paths.

- `infra/k8s/scripts/INFRA-K8S-SCRIPTS.md`
- `infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md`
- `infra/k8s/argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md`
- `infra/k8s/alpha/examples/alert-triage-read/README.md`
- `infra/k8s/alpha/examples/optional-alerting/README.md`
- `infra/k8s/alpha/examples/optional-extension-metrics/README.md`

Do not edit `## Architecture Overview`, `## Prerequisites`, the four `### Ops:` sections, `## Kustomize`, `## CronJob contract`, `## Prometheus rules`, or `## Linting and Formatting`.

## INFRA-K8S.md

1. Replace the whole `## Directory Structure` section (the list that starts `- \`infra/k8s/\`` and names `00-namespace.yaml`) with:

~~~~markdown
## Directory Structure

- `base/` — shared manifests (workloads, ops CronJobs, monitoring rules).
- `alpha/` — reference overlays. `alpha/apps/` holds the Application definitions. The namespace manifest is `alpha/common/namespace.yaml`.
- `alpha-application.yaml` — in-repo root Application. Its source path is `infra/k8s/alpha/apps`.
- `argocd/examples/` — templates to copy into a GitOps repo. See [INFRA-K8S-ARGOCD-EXAMPLES.md](argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md).
- `scripts/` — helpers. Index: [INFRA-K8S-SCRIPTS.md](scripts/INFRA-K8S-SCRIPTS.md). Secret generators: [INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md).
- `system/` — cluster-wide config, including `system/traefik-config.yaml`.
- `alpha/examples/` — copy-and-adapt alerting, extension metrics, and the alert-triage read role. Each folder's README is the procedure.
~~~~

2. Delete from the heading `## Getting Started (Alpha Environment)` through the paragraph `Push to the Argo CD–tracked branch so the cluster can sync.` That removes `### 1. Generate Secrets`, the password checklist, and the generator command block. Leave `### Ops: first deploy migrations (automatic)` and the three `### Ops:` sections after it. Put this in place of the deleted block:

~~~~markdown
## Secrets

How to generate each secret, including `create_all_secrets_auto_gen.sh`, is [INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md). For a remote cluster, run the copies in the GitOps repo. The checklist is [REMOTE-K8S-GITOPS.md](/docs/development/k8s/REMOTE-K8S-GITOPS.md).

## Remote deploy

A remote cluster uses a separate GitOps repository. Do not `kubectl apply` `infra/k8s/alpha/` or `infra/k8s/alpha-application.yaml` from this checkout for that deploy. Live environment Applications are the copies in the GitOps repo. Starter files are [INFRA-K8S-ARGOCD-EXAMPLES.md](argocd/examples/INFRA-K8S-ARGOCD-EXAMPLES.md). The in-repo Applications already set automated sync, prune, and self-heal.

## Ops jobs
~~~~

3. Delete the bold `**Apply**` block and both fenced command blocks under it (the bash loop and the fish loop) that sit between `### Ops: enqueue every feed` and `## Kustomize`. Do not delete `## Kustomize`.

4. Delete the whole `## ArgoCD bootstrap (App of Apps)` section, including its three bullets. The remote-deploy section above is that task.

5. In `## Secrets and SOPS`, replace only this bullet:

```markdown
- Secret generators in [infra/k8s/scripts/secret-generators/](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md) and other scripts in [infra/k8s/scripts/](scripts/README.md) assume SOPS keys are available and `nix develop` provides required binaries.
```

with:

```markdown
- Secret generators in [INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md](scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md) and the other helpers in [INFRA-K8S-SCRIPTS.md](scripts/INFRA-K8S-SCRIPTS.md) assume SOPS keys are available and `nix develop` provides required binaries.
```

`scripts/README.md` is not a file. Do not create it.

6. Delete from the heading `# Podverse Alpha - K3s GitOps` through the end of the file. That essay repeats the layout. The directory list in step 1 keeps the `alpha/apps` path.

## Delete K8S.md

Delete `infra/k8s/K8S.md`. Do not leave a pointer file at that path.
