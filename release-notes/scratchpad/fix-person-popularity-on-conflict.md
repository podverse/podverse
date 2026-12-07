## Person popularity refresh survives a new listener on an existing person

- Surfaces: workers, orm
- Change: The hourly stats popularity refresh writes a person's window totals and all-time count in separate statements. One statement was updating `stats_popularity_person` twice, so Postgres aborted the job when a person who already had a row also gained an all-time mark. A person's first counted listen now increments all-time instead of leaving it at 0. The same listener does not add again on the next refresh.
- Who notices: deployments running `worker-stats-popularity-refresh`, including alpha, where that cron was failing every hour and person all-time counts could stay at 0
- Operator steps: none
