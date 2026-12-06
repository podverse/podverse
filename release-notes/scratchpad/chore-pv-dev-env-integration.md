## Local development can use the shared org-dev-env corpus

- Surfaces: api, workers, parser, ops (local env setup)
- Change: new `dev-env.env` home override with `ORG_DEV_ENV_DIRECTORY_URL`. When set, `make local_env_setup` points the host API and workers at the org-dev-env stand-in Podcast Index, fills empty Podcast Index keys with placeholders, and sets two new local-only flags. `OUTBOUND_ALLOW_LOOPBACK=true` lets the outbound fetch guard reach loopback addresses (`localhost`, `127.0.0.0/8`, `::1`); private and link-local ranges stay blocked. `PARSER_ALLOW_INSECURE_HTTP_METABOOST=true` keeps plain-HTTP `podcast:metaBoost` URLs when parsing. Both flags are ignored when `NODE_ENV` is `production`. When the override is empty, setup restores the public Podcast Index URL and clears those values.
- Who notices: developers running Podverse and MetaBoost together locally; nothing changes in deployed environments
- Operator steps: none for deployments. Locally, use `make link` in `../org-dev-env`, then `make local_env_setup`
