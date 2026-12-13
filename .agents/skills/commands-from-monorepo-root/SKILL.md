---
name: commands-from-monorepo-root
description: Read when writing a terminal or npm command for the Podverse repo. Root-only scripts, workspace scripts, and the mobile install live here.
---

# Command catalog

Commands run from the repo root. The always-on rule is the bans. This file is the catalog.
Shared script names, when adding or renaming one, are **monorepo-root-scripts**.

Root-only scripts, never with `-w`: `test:unit`, `build:packages`, `build:apps`, `build:tools`,
`lint`, `test:e2e:api`, `test:e2e:web`, `test`, `test:reports`.

| Goal                     | Command                                                                       |
| ------------------------ | ----------------------------------------------------------------------------- |
| Full unit tier           | `npm run test:unit`                                                           |
| One workspace unit tests | `npm run test -w <workspace>`                                                 |
| Several workspaces       | `node scripts/ci/run-workspaces.mjs --script test --workspaces <path> <path>` |
| Build all packages       | `npm run build:packages`                                                      |
| Build one package        | `npm run build -w packages/<name>`                                            |
| Lint                     | `npm run lint`                                                                |

`npm run test:unit -w apps/web` fails. Workspaces define `test`, not `test:unit`.
`npm run build:packages -w packages/helpers` fails. Use the root script, or
`npm run build -w packages/helpers`.

Before `npm run <script> -w <workspace>`, confirm that script exists in that workspace.

`apps/mobile` is outside the root npm workspaces. `-w apps/mobile` fails. Use a root
composite (`mobile:dev`, `mobile:ios`, `mobile:e2e:test`, `mobile:install`,
`type-check:mobile`) or `npm --prefix apps/mobile run <script>`. Mobile unit tests are
`npm --prefix apps/mobile run test`. Root `test:unit` does not reach mobile. Mobile device
E2E uses Maestro, not `make e2e_*`.

Do not `cd` into `apps/mobile` for EAS. `npm exec -- eas` at the repo root fails because
`eas` is not installed there. EAS targets are in **vscode-terminals-mobile**. Worked build
examples are in **build-order**.
