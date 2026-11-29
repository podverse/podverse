## Value time-split remote item guids

- Surfaces: parser, orm
- Change: A value time-split that points at another episode stores that episode's guid up to 2083
  characters, the same limit as the episode record. A later parse replaces a shorter guid already
  stored on that split, so lookup can match the episode.
- Who notices: a feed whose value time-split names an episode with a long guid; after the next
  parse, that pointer can resolve to the episode
- Operator steps: none

## Cron jobs wait for the schema migration

- Surfaces: k8s
- Change: Scheduled CronJobs in the cron chart wait for Postgres and for the app migration (workers
  image) or the management migration (management-api session purge) before the task starts. The
  Job's existing deadline ends the wait. Migrations stay manual.
- Who notices: operators during a deploy. A cron run that starts after the new image syncs and
  before the migrate Job no longer fails on a missing column.
- Operator steps: none beyond the existing manual ops-db-migrate-app and ops-db-migrate-management
  Jobs
