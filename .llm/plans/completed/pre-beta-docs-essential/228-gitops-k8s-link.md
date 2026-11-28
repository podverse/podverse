**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# GitOps page drops the extra Kubernetes link

Plan 200 deletes `infra/k8s/K8S.md`. Readers use `infra/k8s/INFRA-K8S.md`, which is already linked on the same line. Remove the deleted-page link. Do not rewrite the rest of the sentence.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `infra/k8s/INFRA-K8S.md` or `infra/k8s/K8S.md`.

## Rows

R7, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

12, 200

Plan 12 rewrites other sections of `docs/development/k8s/REMOTE-K8S-GITOPS.md` and leaves the References sentence unchanged. Run after plan 12 so that sentence is edited on the saved page. Plan 200 deletes `infra/k8s/K8S.md`.

## Files

- docs/development/k8s/REMOTE-K8S-GITOPS.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. This page stays at `docs/development/k8s/REMOTE-K8S-GITOPS.md`. Plan 12 already left the `## Related docs` bullet. This plan does not move that page.

## References sentence

In the **References** sentence, remove the `infra/k8s/K8S.md` link and the comma that belongs to it. Leave the `INFRA-K8S.md` link, the secret-generators link, and the Boilerplate clause.

Current:

```markdown
**References:** [`infra/k8s/INFRA-K8S.md`](/infra/k8s/INFRA-K8S.md), [`infra/k8s/K8S.md`](/infra/k8s/K8S.md), [`INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md`](/infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md). If you use **Boilerplate** to render into a GitOps checkout (`configMapGenerator`, `make alpha_env_render`, etc.), follow [K8S-ENV-RENDER.md](https://github.com/podverse/boilerplate/blob/develop/docs/development/K8S-ENV-RENDER.md).
```

Replacement:

```markdown
**References:** [`infra/k8s/INFRA-K8S.md`](/infra/k8s/INFRA-K8S.md), [`INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md`](/infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md). If you use **Boilerplate** to render into a GitOps checkout (`configMapGenerator`, `make alpha_env_render`, etc.), follow [K8S-ENV-RENDER.md](https://github.com/podverse/boilerplate/blob/develop/docs/development/K8S-ENV-RENDER.md).
```

## Leave

Leave the `## Related docs` bullet whose visible text is `infra/k8s/README` and whose URL is already `/infra/k8s/INFRA-K8S.md`. Do not change that visible text.

Do not edit any other section of this page. `## Management network access` stays, so `#management-network-access` still resolves.
