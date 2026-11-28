**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# GitHub Actions secrets page

`docs/operations/deploy/SECRETS.md` is the short path for creating `GHCR_REGISTRY_TOKEN`. The workflow essays under it restate `PUBLISH.md`. Shorten those essays to which secret each workflow uses. Keep the token setup steps.

Do not run tests. Do not edit any other file. The path stays `docs/operations/deploy/SECRETS.md`.

## Rows

R3, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/operations/deploy/SECRETS.md`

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

## Keep

Keep these parts as they are:

- The title `# GitHub Secrets Configuration` and the opening sentence.
- `## Required Secrets` and its table.
- `## Automatic Secrets` and its table.
- `## Setup Instructions` and the nine `GHCR_REGISTRY_TOKEN` steps.
- `## Security Notes` and its four bullets.

## Replace the workflow section

Replace `## Workflow Reference` through the end of the `i18n.yml` subsection (stop before `## Security Notes`) with:

```markdown
## Which workflows use them

Tag and promote behavior is [PUBLISH](PUBLISH.md). This list is only which secret each workflow reads.

- [`.github/workflows/ci.yml`](/.github/workflows/ci.yml) — no repository secrets. It runs on a `/test` comment.
- [`.github/workflows/publish-staging.yml`](/.github/workflows/publish-staging.yml) — `GHCR_REGISTRY_TOKEN` for GHCR tag listing, and automatic `GITHUB_TOKEN` for push and checkout. Listing falls back to `GITHUB_TOKEN`. A `401` or `403` from listing is an auth failure. A `404` on the first publish, before the package exists, is the bootstrap case.
- [`.github/workflows/publish-main.yml`](/.github/workflows/publish-main.yml) — `GHCR_REGISTRY_TOKEN` to list staging tags (recommended), and automatic `GITHUB_TOKEN` for the crane copy, the Git tag, and the release.
- [`.github/workflows/i18n.yml`](/.github/workflows/i18n.yml) — no repository secrets. `GITHUB_TOKEN` is used for checkout. The workflow runs `npm run i18n:validate` on pull requests that touch `packages/i18n-catalog`. It does not generate translations or push commits.
```

Do not restate the staging build steps, the image list, or the promote-without-rebuild steps. Those stay on `PUBLISH.md` and `PRODUCTION-RELEASE.md`.
