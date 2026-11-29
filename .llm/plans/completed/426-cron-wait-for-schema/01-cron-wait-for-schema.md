**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Cron jobs wait for the schema migration

Issue [#426](https://github.com/podverse/podverse/issues/426). During the alpha rollout, `worker-recent-feeds` started on the new image before `ops-db-migrate-app` and exited on a missing `feed_log` column. API pods wait in `wait-app-migrations`. CronJobs under `infra/k8s/base/cron/` have no init containers, `backoffLimit: 0`, and a failed run pages `CronJobLastRunFailed`.

## Rows

R1. Scheduled workers CronJobs wait for the app migration instead of failing when they start before the manual migrate Job.

## Runs after

none

## Decisions

- **Bound the wait with the Job's existing `activeDeadlineSeconds`.** Every CronJob in `base/cron/` already sets `concurrencyPolicy: Forbid`, so a waiting run does not start a second pod. A separate timeout shorter than the schedule would fail the Job (and page) while the operator is still in the usual few-minute migrate step. The API loop stays unbounded; the Job deadline is what ends it. Do not change schedules, deadlines, or concurrency.
- **Include the one management-api CronJob in that directory.** `management-api-admin-session-purge` has the same `backoffLimit: 0` failure mode against the management schema. It gets `wait-postgres` and `wait-management-migrations`, copied from the management-api Deployment.
- **Leave these alone.** `infra/k8s/base/workers/` Deployments (they restart until the migration lands; different Argo app). `infra/k8s/base/ops/`, including the scheduled `mq-rss-add-catalog-allowlist` CronJob and the migrate CronJobs (those jobs apply the migration and must not wait for it). Alert rules. No automatic migration. Do not silence `CronJobLastRunFailed`.

## Change

Add two JSON6902 patches on `infra/k8s/base/cron/kustomization.yaml`, the same style as `infra/k8s/base/common/extensions/components/prometheus-sidecar/container.patch.yaml`. `target.name` is a regex. No CronJob in this directory has `initContainers` today, so `op: add` creates the array. Do not set `initContainers` on the individual CronJob files. This patch owns that list.

```yaml
patches:
  - path: wait-app-migrations.patch.yaml
    target:
      group: batch
      version: v1
      kind: CronJob
      name: ^worker-
  - path: wait-management-migrations.patch.yaml
    target:
      group: batch
      version: v1
      kind: CronJob
      name: ^management-api-admin-session-purge$
```

`wait-app-migrations.patch.yaml` — one op, path `/spec/jobTemplate/spec/template/spec/initContainers`. Copy `wait-postgres` and `wait-app-migrations` from `infra/k8s/base/api/deployment.yaml` (`initContainers` there). Omit `wait-keyvaldb`. Keep the images, commands, `envFrom`, and `DB_HOST` / `DB_PORT` overrides as they are. The migration filename stays `API_EXPECTED_MIGRATION_FILENAME` from ConfigMap `podverse-api-config`. The read credentials and `DB_APP_NAME` stay in Secret `podverse-db-opaque`. Do not copy that filename into the workers ConfigMap.

`wait-management-migrations.patch.yaml` — same path. Copy `wait-postgres` and `wait-management-migrations` from `infra/k8s/base/management-api/deployment.yaml`. ConfigMap `podverse-management-api-config`, Secret `podverse-management-db-opaque`, filename `MANAGEMENT_API_EXPECTED_MIGRATION_FILENAME`.

Do not retag `busybox` or `postgres` in `infra/k8s/alpha/cron/kustomization.yaml`. Do not edit the alpha cron overlay otherwise.

A one-line comment at the top of each patch file: the Job `activeDeadlineSeconds` ends the wait. No incident narrative.

## Contract check

Extend `infra/k8s/scripts/check_cronjob_contract.sh` so a CronJob file under `infra/k8s/base/cron/` fails the check when:

- the first container image is `ghcr.io/podverse/podverse/workers` and the init names omit `wait-postgres` or `wait-app-migrations`
- the first container image is `ghcr.io/podverse/podverse/management-api` and the init names omit `wait-postgres` or `wait-management-migrations`

Read the names in the existing `yq` object (`inits`, `image`). A missing `initContainers` is an empty list in both yq flavors (`// []`); `null[]` errors. `set -e` is on: a failing `jq` test belongs in `if`, not a bare `jq -e`. Ops CronJobs stay on the old checks only.

Update the contract paragraph in `infra/k8s/INFRA-K8S.md` and the `check_cronjob_contract.sh` row in `infra/k8s/scripts/INFRA-K8S-SCRIPTS.md` to name the init requirement.

In `.cursor/skills/k8s/SKILL.md` under `## CronJobs`, add a short **Schema wait** subsection: workers-image CronJobs named `worker-*` get the app wait from the patch; the management session-purge CronJob gets the management wait; deadlines and `Forbid` are the bound; do not add these waits to ops migrate CronJobs; a new workers CronJob in `base/cron/` must be named `worker-*` or the contract check fails.

In `.cursor/skills/abcdeploysteps/SKILL.md`, replace the sentence that treats cron Job errors as unrelated to the migrate step. A cron pod in `wait-app-migrations` or `wait-management-migrations` is the same wait as the API: it holds until the matching migrate Job finishes, or until its deadline fails the Job. An API or web pod parked in `Init:` for more than a few minutes is still a blocker. A cron Job that has already failed is a separate report.

## Files

- infra/k8s/base/cron/kustomization.yaml
- infra/k8s/base/cron/wait-app-migrations.patch.yaml
- infra/k8s/base/cron/wait-management-migrations.patch.yaml
- infra/k8s/scripts/check_cronjob_contract.sh
- infra/k8s/INFRA-K8S.md
- infra/k8s/scripts/INFRA-K8S-SCRIPTS.md
- .cursor/skills/k8s/SKILL.md
- .cursor/skills/abcdeploysteps/SKILL.md
- release-notes/scratchpad.md
- .llm/plans/active/426-cron-wait-for-schema/proposed-reply.md

## Tests

Extend `infra/k8s/scripts/check_cronjob_contract.sh` as above. CI already runs it (`.github/workflows/ci.yml`). No API, Playwright, or Maestro coverage. The plan has no operator command block.

## Release scratchpad

Append this entry. Do not edit other entries.

```markdown
## Cron jobs wait for the schema migration

- Surfaces: k8s
- Change: Scheduled CronJobs in the cron chart wait for Postgres and for the app migration (workers image) or the management migration (management-api session purge) before the task starts. The Job's existing deadline ends the wait. Migrations stay manual.
- Who notices: operators during a deploy. A cron run that starts after the new image syncs and before the migrate Job no longer fails on a missing column.
- Operator steps: none beyond the existing manual ops-db-migrate-app and ops-db-migrate-management Jobs
```

## Issue

https://github.com/podverse/podverse/issues/426

## Ticket reply

Write `.llm/plans/active/426-cron-wait-for-schema/proposed-reply.md` with the text below, then repeat it in a fenced `text` block in the final message. Do not post it. Do not recommend posting or closing. That recommendation waits until this change is merged into `develop`.

```text
Scheduled worker jobs now wait for the app database migration before they run, the same way the API does. After a new image is synced, a job that starts before you run the app migrate Job sits in that wait instead of exiting on the new schema. If the migration is still missing when the job's deadline hits, the job fails and the existing failure alert still fires. The management session-purge job waits for the management migration the same way. Migrations stay a manual step.
```

## When finished

This is the only prompt in the set. Move the whole directory to `.llm/plans/completed/426-cron-wait-for-schema/` (the reply file included). The operator commands stay in the paste prompt. Do not run them. From that build, every `worker-*` CronJob has `wait-postgres` and `wait-app-migrations`, and `management-api-admin-session-purge` has `wait-postgres` and `wait-management-migrations`. Argo CD picks this up when the GitOps pin moves to a revision that contains the cron base.
