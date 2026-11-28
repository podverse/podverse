# @podverse/workers

Background commands for Podverse.

Day-to-day parser consumers: [QUICKSTART](/docs/QUICKSTART.md)
(`npm run dev:workers:parsers` from the monorepo root).

Each command is an npm script in `apps/workers/package.json`. Run it from the monorepo root:

```bash
npm run mq_rss_run_parser -w apps/workers
```

Do not `cd` into `apps/workers`.

Which variables a command checks: [ENV.md](ENV.md).

CronJob schedules are the yaml files in `infra/k8s/base/cron/`. The schedule contract is
[INFRA-K8S.md](/infra/k8s/INFRA-K8S.md#cronjob-contract).
