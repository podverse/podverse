## Dev boot stays quiet about Google auth, Next middleware, and the web sidecar

- Surfaces: api, management-api, web, management-web
- Change: Google Play and Firebase load a service-account JWT instead of a key file path, so startup no longer prints the Google Auth `keyFilename` deprecation. Firebase startup status ("enabled", "initialized") is logged with `console.info`; disabled and failures stay warnings and errors. Web and management-web request interception moved from `middleware.ts` to `proxy.ts` (same matchers and redirects). Management API logs a successful database connection at info, matching the main API. `dev:all:watch` and the other web dev scripts select `@podverse/web` and `@podverse/management-web` by package name, so stopping them no longer reports `Missing script: "dev"` for the sidecars.
- Who notices: anyone running the local dev stack; management-api logs show database connect lines at info
- Operator steps: restart `npm run dev:all:watch`

## Directory filter ranking rules match Meilisearch 1.58

- Surfaces: workers, api
- Change: Custom ranking rules are sent as `popularity:desc`. `desc(popularity)` made Meilisearch 1.58.0 reject index settings with HTTP 400, and every channel, episode, and person in that flush was logged as an error and left out of the index. A failed flush now logs once, with the note count.
- Who notices: operators seeding a local catalog with Meilisearch on, and browse text search on any deployment using that engine
- Operator steps: rebuild packages, then run the catalog seed again so the indexes receive the rows the rejected settings update dropped
