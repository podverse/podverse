# Containerized Podverse dev flow (Plan 06 Phase 1)

Normal Podverse development runs inside the worktree's `org-sandbox` Linux container:
Node 26, container-owned Linux `node_modules`, slot-isolated loopback ports, and the full
watch stack. The Mac-host root npm workflow is retired: root workspace installs, builds, lint,
type-check, tests, and Node dev processes run in the container, while the macOS host keeps only
the native mobile exception (standalone `apps/mobile` deps plus Xcode/iOS Simulator/Android/
Maestro/BrowserStack).

The runtime commands (`org-sandbox deps` and `org-sandbox dev`) come from the shared
`org-shared` launcher. A Podverse checkout pinned before that runtime was merged cannot run
these targets; update the `org-shared` submodule.

## First setup

From the worktree root:

```bash
make sandbox_deps
make sandbox_exec CMD="make local_env_worktree_setup"
make sandbox_exec CMD="make local_db_init"
```

- `make sandbox_deps` provisions container-owned Linux `node_modules` inside the worktree
  container from the committed lockfiles. It never populates host root `node_modules`.
  Use `SANDBOX_DEPS_ARGS="--refresh"` when you need a forced reinstall.
- `make local_env_worktree_setup` works in sandbox mode: it skips host `~/.config` symlink
  creation, applies the materialized overrides, generates app/infra env files with Docker DNS
  names for backing services (`podverse_local_db`, `podverse_local_keyvaldb`,
  `podverse_local_mq`, `podverse_local_directory_filter`, `podverse_e2e_mailpit`), keeps
  browser-facing URLs on `http://localhost:<slot-port>`, and syncs DB role passwords when
  Postgres is reachable. **Run it before container test/service commands** (`make test_deps`,
  API integration, Playwright E2E): test DB initialization authenticates to the shared host
  Postgres with the owner/role credentials in `infra/config/local/db.env`.
- Container mode disables file-backed billing adapters whose credential file is not readable
  inside the container: `BILLING_GOOGLE_PLAY_ENABLED` with
  `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH`, and `BILLING_APPLE_IAP_ENABLED` with
  `APPLE_IAP_PRIVATE_KEY_PATH`. Host-only paths such as `~/.config/podverse/secrets/...` are
  not mounted into `org-sandbox`; setup clears the flag and path in generated sandbox env files
  and prints a warning so API/Management API startup does not crash. Host mode keeps the
  configured adapter and path unchanged. To test billing inside the container, point the
  override at a container-readable dev-secret/mounted path, or leave the adapter disabled.
- `make local_db_init` (or `make sandbox_exec CMD="make local_db_init"`) works inside the
  container with `DB_HOST=podverse_local_db`: it waits with `pg_isready`, creates the
  slot-scoped databases, bootstraps roles/grants, runs linear migrations, seeds local dev
  accounts, ensures `uuid-ossp`, and verifies the bootstrap contract. On the host it uses
  Docker exec against `podverse_local_db` for bootstrap, extensions, seeds, contract
  verification, and the linear migration runner fallback, so host `psql` is not required.

The host still owns Docker and the shared backing stack (`make local_infra_up`); the container
joins the shared backing network and does not start duplicate per-worktree infra.

## Dev profiles and wrappers

Make wrappers preserve the Plan 03 sandbox targets and add the Phase 1 dev-flow commands:

| Command                                   | Runs in the worktree container                         |
| ----------------------------------------- | ------------------------------------------------------ |
| `make sandbox_deps`                       | `org-sandbox deps`                                     |
| `make sandbox_dev_up SANDBOX_PROFILE=all` | `npm run dev:all:watch`                                |
| `make sandbox_dev_all`                    | shortcut for profile `all`                             |
| `make sandbox_dev_main`                   | `npm run dev:main:all`                                 |
| `make sandbox_dev_management`             | `npm run dev:management:all`                           |
| `make sandbox_dev_workers`                | `npm run dev:workers:parsers` (all parser consumers)   |
| `make sandbox_dev_web`                    | `npm run dev:web:watch`                                |
| `make sandbox_dev_mcp`                    | `npm run dev:mcp`                                      |
| `make sandbox_dev_ports`                  | host-browser loopback URLs for the slot                |
| `make sandbox_dev_logs`                   | recent dev log (optional `SANDBOX_LOG_LINES=500`)      |
| `make sandbox_dev_status`                 | container/profile/port/node_modules state              |
| `make sandbox_dev_down`                   | stop dev process and unpublish ports (container stays) |
| `make sandbox_exec CMD="..."`             | any command inside the container                       |
| `make sandbox_refresh_env`                | re-materialize host overrides                          |
| `make sandbox_down`                       | stop/remove the worktree container                     |

`make sandbox_dev_up` runs in the foreground by default. Add `SANDBOX_DETACH=1` to return
after start, and use `SANDBOX_DEV_ARGS="--command '...'"` for a custom command.

Worker parser consumers run in the same Podverse container as the API/workers, sharing the
slot DB/Valkey/MQ/Meilisearch names (`DB_APP_NAME=podverse_app_s<N>`,
`MQ_QUEUE_PREFIX`/`s<N>-`, `MEILI_INDEX_PREFIX`/`s<N>_`). Test-assets runs on slot port
`2111 + slot offset (+60 on linked slots)` and MCP HTTP on `+20`.

## Browser, ports, and watch/HMR

Every published port is derived from the worktree slot and published only on host
`127.0.0.1` by the launcher's ingress relay. Inside the container every app binds
`0.0.0.0` when `ORG_SANDBOX_CONTAINER=1`:

- API and Management API honor `BIND_HOST` (0.0.0.0 in org-sandbox).
- Management API `dev`/`dev:watch` use the slot's `MANAGEMENT_API_PORT` in org-sandbox
  (mapping it to the app's `API_PORT` for that dev process only) so it does not collide with
  the main API's globally injected `API_PORT`; host and production behavior is unchanged.
- Web and Management Web run `next dev -H 0.0.0.0` in org-sandbox; the runtime-config
  sidecars already listen on 0.0.0.0.
- Test-assets binds 0.0.0.0 in org-sandbox.
- MCP defaults to `MCP_HTTP_HOST=0.0.0.0`.

The worktree is bind-mounted at `/workspace`, so host edits are the source of truth. Watch
compilers, nodemon, and Next.js dev reload from the same files. If your Docker host does not
deliver bind-mount file events to the container, set the polling fallback inside the dev
shell/container before starting the stack:

```bash
WATCHPACK_POLLING=true CHOKIDAR_USEPOLLING=1 TSC_WATCHFILE=usePolling make sandbox_dev_up
```

## In-container checks

Use the container for agent/non-native checks and tests:

```bash
make sandbox_exec CMD="npm run lint"
make sandbox_exec CMD="npm run type-check"
make sandbox_exec CMD="npm --prefix apps/mobile run test"
make sandbox_exec CMD="npm run mobile:lint"
make sandbox_exec CMD="npm run type-check:mobile"
```

## Container-side API integration and Playwright E2E

Agents run narrow API integration and web/management-web E2E themselves inside the
worktree container whenever the container test stack supports it; do not defer supported
checks to the operator by default. The `org-sandbox` image from `org-shared` #320 includes
pinned Playwright Chromium at `/opt/ms-playwright` (`PLAYWRIGHT_BROWSERS_PATH`), so make
targets need no host Playwright browser and no Docker socket:

```bash
make sandbox_exec CMD="make local_env_worktree_setup"
make sandbox_exec CMD="make test_deps"
make sandbox_exec CMD="make e2e_test_api"
make sandbox_exec CMD="make e2e_test_web_report_spec SPEC=e2e/home.spec.ts"
make sandbox_exec CMD="make e2e_test_management_web_report_spec SPEC=e2e/home.spec.ts"
```

`make local_env_worktree_setup` must run first in each worktree so `infra/config/local/db.env`
has the shared host Postgres owner/role credentials and synced role passwords. If it has already
run and Postgres was later restarted or rotated, run `make local_db_sync_passwords` again.

What runs in the container:

- `test_deps`, `test_db_init`, and `test_db_init_management` wait for the host-owned shared
  Postgres/Valkey over the backing network and initialize the slot's `*_test` DBs directly
  with `psql`; they never run `docker ps/run/exec`. The superuser connection uses the
  `DB_APP_OWNER_*` credentials from `infra/config/local/db.env` (mapped to `TEST_PG_*` by
  `resolve-slot-env.sh`), while created test roles use the matching `DB_APP_*` /
  `DB_MANAGEMENT_*` passwords from that file.
- `e2e_deps` and `e2e_mailpit_up` verify the shared backing services and Mailpit over Docker
  DNS names (`podverse_local_db`, `podverse_local_keyvaldb`, `podverse_e2e_mailpit`) instead
  of starting containers. On the host, the same targets keep the Docker/Compose behavior.
- Test env (`packages/helpers-config/src/podverseTestEnv.ts`) uses the container-injected
  backing hosts and translated MQ port, while app/browser URLs stay on slot loopback ports.
- Web/management-web Playwright targets run inside the container with the image-provided
  Chromium; `e2e_playwright_preflight` fails with a setup-gap message if the image is missing
  Chromium or the container env is incomplete.
- Cross-device playback cleanup talks to Valkey directly using slot env instead of
  `docker exec valkey-cli`.

If a narrow check cannot run because the sandbox image or consumer test stack lacks support,
report the exact missing capability as a setup gap to fix/report, not an operator-only handoff.
Genuinely operator-only checks are host devices/Maestro, BrowserStack/cloud,
secrets/credentials, or an environment gap outside the container.

Mobile lane A (container editing, lint, type-check, Jest unit/repository tests, and Maestro
YAML edits) takes no host mobile lock. BrowserStack CI (lane C) also takes no host mobile
lock.

## Host mobile lane lock

Interactive macOS simulator/emulator/Metro/Maestro runs remain the native lane B exception.
They use a single-flight global host lock (`concurrency = 1`, `$0`, no BrowserStack sessions):

- Lock directory: `~/.config/podverse-org/host-mobile.lock` (honors `WORKTREE_STATE_DIR`
  and `PODVERSE_HOST_MOBILE_LOCK_DIR`), with `owner.json` recording PID, created time,
  worktree, branch, and command.
- The second worktree fails fast and names the owning worktree/branch/PID/command instead
  of queueing.
- A lock whose owner PID is dead is reclaimed on the next run (`process.kill(pid, 0)`
  pattern from `org-shared/worktree-env`). Normal exit and signals release the lock.
- Wrapped scripts: local Metro (`mobile:dev`, `mobile:dev:e2e`, physical Android/iOS dev),
  `mobile:ios` / `mobile:android` (`run-expo-macos.sh`), device ensure/uninstall, E2E
  install/launch, and local Maestro (`mobile:e2e:test`).
- EAS/BrowserStack CI scripts and container mobile commands do not invoke the lock.

## Verification status

Container-side API integration, Playwright web/management-web targets, container-safe
test-service handling, and the updated agent-run test guidance are implemented. Live Docker
fresh-worktree provisioning/dev-flow and macOS-native mobile smoke remain operator-gated: record
the current matrix rows (toolchain/isolation, container node_modules, dev/watch/HMR, host
browser, slot isolation, `org-dev-env`, in-container tests, mobile three-lane, host mobile lock)
after they pass. The retired Mac-host root npm workflow is replaced by this container flow.
