## Recommendations name their source

- Surfaces: api, web, mobile, workers, k8s
- Change: Recommendations are grouped into listeners, creators you follow, shared credited people, and popular podcasts in the same categories. Each section stays visible with a short reason when it is empty. A signed-out visitor sees the sections that can be built from the shows on the device, plus a notice that an account adds listener recommendations. Refresh rebuilds the signed-in list and is rate limited. Hide works before a Taste Profile listener exists. `stats_recommendation.source` records which source stored the row.
- Who notices: listeners on web and mobile; operators applying the database migration
- Operator steps: apply `0027_stats_recommendation_source.sql` before the API that reads `source`. `RECOMMENDATIONS_REFRESH_MAX_PER_HOUR` defaults to 6 and `RECOMMENDATIONS_PREVIEW_MAX_PER_MINUTE` defaults to 30.
