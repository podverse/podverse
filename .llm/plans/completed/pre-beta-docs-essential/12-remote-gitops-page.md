**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Remote GitOps page

`docs/development/k8s/REMOTE-K8S-GITOPS.md` is the short path for a remote cluster deploy. Keep the command checklist. Remove two restatements: the metrics and alerting steps that already have their own pages, and the closing verification block that repeats step 8. Correct the Cloudflare cross-reference. Point the publish links at the pages plan 10 leaves behind.

Do not run tests. Do not edit `docs/operations/deploy/`. Do not edit `infra/k8s/`. Do not edit the two other files in `docs/development/k8s/`.

## Rows

R3, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10

Plan 10 leaves `ALPHA-DEPLOYMENT.md` as the Docker Compose alpha host and `PUBLISH.md` as the image-tag page. The sentences below match that split. Do not start this plan before plan 10 has saved those pages.

## Files

- `docs/development/k8s/REMOTE-K8S-GITOPS.md`

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

## Leave

Leave these pages as they are. They are the short path for their task, and they do not restate another page:

- `docs/development/k8s/ARGOCD-SYNC-WAVE-CONTRACT.md` — the wave numbers match `infra/k8s/scripts/check_argocd_app_contract.sh`. Workers and cron are not in that contract. Do not add them.
- `docs/development/k8s/ALPHA-NAMESPACE-FULL-TEARDOWN.md` — the scripted teardown and the manual fish runbook are the teardown task. Do not fold them into the GitOps page.

On `REMOTE-K8S-GITOPS.md`, do not edit the fish command blocks, the safety gate, the secret-generator command list, the apply loops, `## GitOps overlay contract`, `## Argo CD source contract`, the recovery sequence, `## Defaults`, `## Health readiness semantics (management-api vs Metaboost)`, or `## Documentation guardrails (must pass)`.

Keep the heading `## Management network access` so the anchor `#management-network-access` still resolves. Callers include `apps/management-api/APPS-MANAGEMENT-API.md` and `docs/proposals/v4-to-v5-migration/09-beta-environment.md`. Do not edit those files.

## Edits

1. Replace the paragraph that begins `Image build/tag and publish workflows are **not** part of this checklist` with:

```markdown
Image build, tags, and publish workflows are **not** part of this checklist. See
[PUBLISH](/docs/operations/deploy/PUBLISH.md). The Docker Compose alpha host is
[ALPHA-DEPLOYMENT](/docs/operations/deploy/ALPHA-DEPLOYMENT.md). Those pages run
from a Podverse source checkout, not from `<gitops-repo>`.
```

2. Under `#### Optional cluster metrics (extension sidecar + Prometheus + Grafana)`, delete the numbered list (items 1 through 5). Keep the heading and the four-line intro that ends with "enable in GitOps when you are ready." Add this paragraph after that intro:

```markdown
The enablement steps are [optional-extension-metrics/README.md](/infra/k8s/alpha/examples/optional-extension-metrics/README.md). Scrape path and port are in [PROMETHEUS-METRICS-ENDPOINTS.md](/docs/operations/extensions/PROMETHEUS-METRICS-ENDPOINTS.md).
```

Leave the Grafana admin secret commands that sit above this heading. Those commands stay in step 6.

3. Under `#### Optional alerting (ntfy)`, keep the first paragraph (optional, not a product push channel, rules path, the README is the procedure, Prometheus and Alertmanager stay in GitOps). Delete the sentence that starts `Follow that README:`. Keep a shorter second paragraph:

```markdown
Topic URLs come from `create_ntfy_alerts_secret.sh` and `create_argocd_notifications_secret.sh` (both optional, and neither is in `create_all_secrets_auto_gen.sh`). Pin the monitoring base `?ref=` with the other remote bases.
```

4. Cloudflare is item 5 in the numbered list under `### 3. Generate encrypted secrets`, not item 4. Item 4 is the additional credential scripts. In both of these sentences, change `§3 step 4` to `§3 step 5`:

- `The Cloudflare DNS01 secret from **§3 step 4** defaults to`
- `run the generator and apply the Secret per **§3 step 4**`

Do not renumber the list. Do not change any other "step 4".

5. Delete `## Verification checklist` and the three command blocks under it (pods, services and ingress, curl). Step 8 already has those commands. Keep `## Related docs` and `## Documentation guardrails (must pass)`.

6. In `## Related docs`, replace the `ALPHA-DEPLOYMENT` bullet's parenthetical `(CI, tags, local/server alpha; pairs with this guide for remote GitOps)` with `(Docker Compose alpha host)`. Leave the `PUBLISH` bullet and the `INFRA-K8S.md` bullet as they are.
