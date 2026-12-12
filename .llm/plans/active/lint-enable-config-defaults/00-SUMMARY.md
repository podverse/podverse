# Enable the config env-default lint rule

This directory is one pull request. Do not combine it with another directory under `.llm/plans/active/` whose name starts with `lint-`.

Start from `develop` after https://github.com/podverse/podverse/pull/759 has merged. Read the branch-naming skill, then use a new branch. Do not continue `llm/org-agent-efficiency`. Do not file a GitHub issue.

Uncomment the "Config env defaults" block in `eslint.config.mjs` and add the import it names:

`import noConfigEnvDefault from './eslint-rules/no-config-env-default.mjs';`

The rule matches `process.env.NAME ??` and `process.env.NAME ||` inside `**/config/index.ts`. It does not match `!process.env.NAME ||`. `LOG_DIR` is already on the allowlist in `eslint-rules/no-config-env-default.mjs` because an empty directory means console-only logging.

Do not delete a default until the operator says that variable is required. Otherwise add the name to the allowlist in the same pull request and leave the default in place.

Sites the Dec 12, 2026 scan found:

- `apps/api/src/config/index.ts`: `AUTH_SECOND_FACTOR_KEY`, `TERMS_OF_SERVICE_VERSION`, `TERMS_OF_SERVICE_CONTENT_DIR`, `CONTACT_EMAIL`, `STATS_TRACK_EVENT_RETENTION_DAYS`, `TASTE_PROFILE_AGREEMENT_CONTENT_DIR`, `MANAGED_COPY_CONTENT_DIR`. `LOG_DIR` is allowlisted. The `!process.env.MAILER_* ||` checks are outside this rule.
- `apps/management-api/src/config/index.ts`: `MANAGEMENT_AUTH_SECOND_FACTOR_KEY`, `MAILER_HOST`, `MAILER_PORT`, `MAILER_USERNAME`, `MAILER_PASSWORD`, `MAILER_FROM`. `LOG_DIR` is allowlisted.
- `apps/workers/src/config/index.ts`: `LOG_DIR` only, already allowlisted.
- `tools/qa/src/config/index.ts`: `LOG_DIR` only, already allowlisted. Change it only if `npm run lint` sees the file.

Delete the commented block once the rule is on and lint is clean. Leave every other commented block in place.

Leave the config-type-safety guidance in place until this rule is on. MetaBoost already enables the same rule.
