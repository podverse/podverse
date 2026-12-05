## Directory filter engine 1.59.0

- Surfaces: k8s, docker, ops
- Change: The directory-filter image is Meilisearch v1.59.0. `MEILI_UPGRADE_DB=true` on the
  StatefulSet and the local and alpha Compose files migrates an existing `/meili_data` directory
  on startup. Browse search still uses offset pagination and `estimatedTotalHits`. Result counts
  now stop at the engine default of 1000.
- Who notices: operators rolling the directory-filter container or StatefulSet; browse result
  counts above 1000 show as 1000
- Operator steps: snapshot the volume before the first rollout if you need a rollback. The index
  can be rebuilt by the directory-filter reconcile job. The upgrade is one-way.
