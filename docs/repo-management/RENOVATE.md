# Renovate

Renovate opens pull requests against `develop`. It never merges them. A person reviews and merges
each one. The configuration is [`renovate.json`](/renovate.json). It extends the shared preset
[`podverse/renovate-config`](https://github.com/podverse/renovate-config), which holds the rules
every Podverse repository follows. This repository's file holds only what is specific to it.

Renovate is the Mend Renovate GitHub app. There is no server to run.

## Schedule

Renovate runs before 8am on Monday, America/Chicago. A security fix opens at any time. Lock file
maintenance runs before 5am on the first day of the month. At most 5 pull requests are open at
once and 2 open per hour.

## What it updates

- npm: the root workspace and the standalone `apps/mobile` install.
- Docker: the `FROM` lines in each app's Dockerfile and the images in `infra/k8s`.
- Kustomize and Kubernetes manifests under `infra/k8s`.
- Image tags in kustomize JSON patches (`*.patch.yaml`) under `infra/k8s`. Those files omit
  `apiVersion` and `kind`, so the Kubernetes manager does not see them.
- GitHub Actions in `.github/workflows`.
- `.nvmrc`, which carries the Node major.
- Gradle in `apps/mobile/modules/podverse-media-engine/android/build.gradle`. AndroidX
  packages in that file are looked up on Google Maven. The file does not declare
  repositories; the generated app project supplies `google()` at build time. Other Gradle
  packages stay on Maven Central.

Podverse images (`ghcr.io/podverse/**`) are left to the publish and deploy flow.

## Stable releases only

- Prereleases are not proposed.
- A release waits three days before Renovate proposes it.
- Node and `@types/node` move to even majors only. Odd majors are Current releases that never
  become LTS. Node 26 appears on the Dependency Dashboard and opens a pull request once someone
  approves it there.
- Node moves in one pull request across `.nvmrc`, the Dockerfiles, CI, and the k8s jobs.
- Every major update waits for approval on the Dependency Dashboard. A pull request opens after
  someone checks its box.
- Every update in `apps/mobile` waits for approval. Expo, React Native, and the native modules are
  pinned to one Expo SDK, so they move together by hand.

## Pull requests

Minor and patch npm updates share one pull request, and so do minor and patch GitHub Actions
updates. Container images each get their own pull request. The groups `typescript`, `eslint`,
`nextjs`, `node`, and `rollup` collect those families. The `rollup` group keeps
`@rollup/rollup-*` native binaries on the same major as `rollup`. Do not pin those binaries
on their own. The shared preset adds `major` on major updates, next to `dependencies`, and
`security` on security fixes.

CI in this repository runs when a maintainer comments `/test` on a pull request. Comment `/test`
on a Renovate pull request before you merge it. See [CONTRIBUTING.md](../development/CONTRIBUTING.md).

## Finishing upgrades with abcrenovate

After Renovate opens pull requests, finish them with:

```bash
./scripts/abcrenovate/run.sh
```

That command never checks Dependency Dashboard boxes. It checks every open Renovate pull request
and skips the green ones: the newest `<!-- abcrenovate head=<sha> -->` comment names the current
head, there is no merge conflict, and no check failed. When more than one Renovate pull request
is open, a read-only ordering pass decides which non-green ones must wait for another open pull
request (for example TypeScript that needs Node 26) or for a dashboard approval. Only the ready
ones get an agent in a sibling worktree. The agent fixes them, runs lint, type-check, build, and
the unit tier, pushes the `renovate/*` branch when needed, and leaves a ready-to-merge comment.
Waiting pull requests get no comment.

Typical loop: run the script, merge the ready pull requests, run the script again for the next
batch. Repeat until nothing is left. Run it again after a check fails or `develop` moves.
`--dry-run` prints the selection and whether an ordering pass would run. It does not merge and
does not comment `/test`. See **abcrenovate**.

## Working with the pull requests

The Dependency Dashboard is a GitHub issue titled Dependency Dashboard. It lists open and pending
updates. Check a box there to open a pull request early or to approve a major update.

Close a pull request you do not want:

```bash
gh pr close <number> --comment "Closing: reason"
```

Renovate does not reopen a closed pull request for the same version. Add a `packageRules` entry
with `"enabled": false` in `renovate.json` when a dependency should stay closed for good.

Rebase from the checkbox in the pull request body, or from the Dependency Dashboard.

After you change `renovate.json`, merge that change to `develop`. Pull requests that are already
open follow the edited file on the next run. Check the file with:

```bash
npx --yes --package renovate -- renovate-config-validator --strict
```

## Related

- [GitHub Labels](GITHUB-LABELS.md)
