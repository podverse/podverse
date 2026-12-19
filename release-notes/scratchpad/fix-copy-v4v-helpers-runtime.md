## Runtime images copy @podverse/v4v-helpers

- Surfaces: api, workers, management-api
- Change: The API, workers, and management-api runtime images now copy `@podverse/v4v-helpers`. The management-api image also copies `@podverse/external-services-firebase`. `@podverse/v4v-metaboost` imports `@podverse/v4v-helpers`, and `notifications` imports Firebase. Without those copies the new API and workers processes crash with `ERR_MODULE_NOT_FOUND` after startup validation.
- Who notices: Alpha stays on the previous API and workers release until a new image with these copies is deployed. After that deploy, API, web, and workers can roll forward.
- Operator steps: Merge this fix, then deploy a new staging tag. The `5.6.0-staging.34` images cannot start.
