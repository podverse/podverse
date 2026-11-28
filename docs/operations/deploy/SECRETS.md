# GitHub Secrets Configuration

This document describes the GitHub Secrets required for the monorepo's CI/CD workflows.

## Required Secrets

| Secret                | Used By                                   | Purpose                                                                     |
| --------------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| `GHCR_REGISTRY_TOKEN` | `publish-staging.yml`, `publish-main.yml` | Preferred token for querying GHCR tags during staging smart-start / promote |

## Automatic Secrets

| Secret         | Provided By    | Purpose                            |
| -------------- | -------------- | ---------------------------------- |
| `GITHUB_TOKEN` | GitHub Actions | GHCR push, PR operations, checkout |

## Setup Instructions

### GHCR_REGISTRY_TOKEN

Used to query existing Docker image tags in GitHub Container Registry to assist smart-start
behavior for the **`staging`** branch’s `X.Y.Z-staging.N` line (e.g., `5.2.0-staging.0`, `5.2.0-staging.1`, etc.), and to list tags during the **`main`** promote flow.
`publish-staging.yml` and `publish-main.yml` fall back to `GITHUB_TOKEN` for tag listing when needed; **staging** version **reservation**
is via the Git ref API, not from GHCR alone.

1. Go to GitHub **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens**
2. Click **Generate new token**
3. Set expiration and name (e.g., "podverse-ghcr-read")
4. Under **Repository access**, select the podverse repository
5. Under **Permissions** → **Packages**, select **Read**
6. Generate and copy the token
7. In GitHub repo: **Settings** → **Secrets and variables** → **Actions**
8. Click **New repository secret**
9. Name: `GHCR_REGISTRY_TOKEN`, Value: (paste token)

## Which workflows use them

Tag and promote behavior is [PUBLISH](PUBLISH.md). This list is only which secret each workflow
reads.

- [`.github/workflows/ci.yml`](/.github/workflows/ci.yml) — no repository secrets. It runs on a
  `/test` comment.
- [`.github/workflows/publish-staging.yml`](/.github/workflows/publish-staging.yml) —
  `GHCR_REGISTRY_TOKEN` for GHCR tag listing, and automatic `GITHUB_TOKEN` for push and checkout.
  Listing falls back to `GITHUB_TOKEN`. A `401` or `403` from listing is an auth failure. A `404`
  on the first publish, before the package exists, is the bootstrap case.
- [`.github/workflows/publish-main.yml`](/.github/workflows/publish-main.yml) —
  `GHCR_REGISTRY_TOKEN` to list staging tags (recommended), and automatic `GITHUB_TOKEN` for the
  crane copy, the Git tag, and the release.
- [`.github/workflows/i18n.yml`](/.github/workflows/i18n.yml) — no repository secrets.
  `GITHUB_TOKEN` is used for checkout. The workflow runs `npm run i18n:validate` on pull requests
  that touch `packages/i18n-catalog`. It does not generate translations or push commits.

## Security Notes

- Never commit secrets to the repository
- Rotate tokens periodically
- Use fine-grained permissions where possible
- `GITHUB_TOKEN` is automatically scoped to the repository
