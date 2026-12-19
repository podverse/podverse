# Environment Variables

## Overview

The `podverse-api` application requires comprehensive environment variable validation on startup. All environment variables must be provided through the `.env` file - no default values are used in the configuration.

Validation occurs in `src/lib/startup/validation.ts` during application startup. The validation:

1. Checks if each variable is set
2. Validates format/type where applicable (e.g., UUID for JWT secret, numeric for ports)
3. Displays a categorized status for each variable
4. Enforces conditional requirements based on `ACCOUNT_SIGNUP_MODE`
5. Aborts startup if any required variables are missing or invalid

## Always Required Variables

These variables are **always required** regardless of configuration:

### Auth & Security

- **`AUTH_JWT_SECRET`** (Required)
  - Must be a valid UUID
  - Used for JWT token generation
  - Example: `123e4567-e89b-12d3-a456-426614174000`
  - Generate with: `uuidgen` (macOS/Linux) or use an online UUID generator
  - On Kubernetes, set in the **`podverse-api-opaque`** Secret (`create_api_secret.sh`).

- **`USER_AGENT`** (Required)
  - Non-blank. Must follow format: `BrandName Bot Environment/AppName/Version` and include "Bot" in the first part. Set an app-specific value for your deployment; do not copy another product’s string.
  - Example: `Example Bot/API/5`
  - Used for external API requests

- **`BRAND_NAME`** (Required)
  - Validated at startup. Used in transactional email display name, subject line, and HTML `title` (e.g. verification and password-reset mail).

### App database (same pattern as `DB_APP_*` in management-api; Metaboost-aligned `*_USER` keys)

- **`DB_HOST`** (Required) - Database hostname
- **`DB_PORT`** (Required) - Database port (must be a valid number)
- **`DB_APP_NAME`** (Required) - App database name (e.g. `podverse_app`)
- **`DB_APP_READ_USER`** (Required) - Read-only database user
- **`DB_APP_READ_PASSWORD`** (Required) - Read-only database password
- **`DB_APP_READ_WRITE_USER`** (Required) - Read-write database user
- **`DB_APP_READ_WRITE_PASSWORD`** (Required) - Read-write database password
- **`DB_SSL_CONNECTION`** (Optional) - Use SSL for database connection (default: `false`)

### API Configuration

- **`API_PORT`** (Required) - API server port (must be a valid number)
- **`API_PREFIX`** (Required) - API route prefix (e.g., `/api`)
- **`API_VERSION`** (Required) - API version (e.g., `v2`)
- **`COOKIE_DOMAIN`** (Required) - Domain for cookies
- **`API_ALLOWED_CORS_ORIGINS`** (Required) - Comma-separated list of allowed CORS origins (must contain at least one origin)

### App / General

- **`SERVER_ENV`** (Required) - Server environment
  - Must be one of: `prod`, `beta`, `alpha`, `local`
  - Controls environment-specific behavior (e.g., bypassing free trial restrictions in non-production environments)

### Web

- **`WEB_PROTOCOL`** (Required) - Web protocol (`http` or `https`)
- **`WEB_DOMAIN`** (Required) - Web domain (e.g., `localhost:3000` or `podverse.fm`). With `WEB_PROTOCOL`, this is `webOrigin` on `GET /health`. The mobile app uses it for share links when that server is the custom API.
- **`WEB_ICON_IMAGE_PATH`** (Optional) - **Absolute** URL for the web app icon in notifications/push. When set, must start with `http://` or `https://`. If unset, the icon URL is left empty. For local dev, a typical value is `http://localhost:3002/favicon/web-app-manifest-192x192.png` (Next.js on port 3002). See `apps/workers/ENV.md` for the same variable.

### Message Queue

- **`MESSAGE_QUEUE_PROTOCOL`** (Required) - Message queue protocol (e.g., `amqp`)
- **`MESSAGE_QUEUE_HOST`** (Required) - Message queue hostname
- **`MESSAGE_QUEUE_USERNAME`** (Required) - Message queue username
- **`MESSAGE_QUEUE_PASSWORD`** (Required) - Message queue password
- **`MESSAGE_QUEUE_PORT`** (Required) - Message queue port (must be a valid number)

### Key-Value DB

- **`KEYVALDB_HOST`** (Required) - Key-value database hostname
- **`KEYVALDB_PORT`** (Required) - Key-value database port (must be a valid number)
- **`KEYVALDB_PASSWORD`** (Required) - Key-value database password
- **`KEYVALDB_CACHE_EXPIRATION`** (Required) - KeyValDB cache time-to-live in seconds (integer > 0)

The API opens four KeyValDB connections with these values: the cache client, one account event
publisher, one account event subscriber on `podverse:account-events`, and one connection
(`podverse-api-playback`) for cross-device playback presence and state.

### Podcast Index

- **`PODCAST_INDEX_AUTH_KEY`** (Required) - Podcast Index API authentication key
- **`PODCAST_INDEX_BASE_URL`** (Required) - Podcast Index API base URL. While org-dev-env is
  linked this is the stand-in directory used for corpus feed ids and catalog jobs.
- **`PODCAST_INDEX_PUBLIC_BASE_URL`** (Optional) - Public directory used by search and by feed
  ids below 2,000,000,001 while org-dev-env is linked. Empty means every call uses
  `PODCAST_INDEX_BASE_URL`.
- **`PODCAST_INDEX_SECRET_KEY`** (Required) - Podcast Index API secret key
- **`PODCAST_INDEX_API_RATE_LIMIT_DELAY`** (Optional) - Delay in milliseconds between Podcast
  Index API requests. Default is `200`. Set to `0` to disable.
- **`PODCAST_INDEX_API_MAX_RETRIES`** (Optional) - Retries after the first failed Podcast Index
  API request. Default is `3` (four total attempts including the initial request).
- **`PODCAST_INDEX_API_RETRY_BASE_DELAY_MS`** (Optional) - Base delay in milliseconds for
  exponential backoff between Podcast Index API retries. Default is `5000`.
- **`PODCAST_INDEX_SEARCH_MAX`** (Optional) - Maximum results per Podcast Index search request.
  Default is `50`.
- **`OUTBOUND_ALLOW_LOOPBACK`** (Optional, local development only) - `"true"` lets the API's
  outbound fetches of feed-supplied URLs (item transcripts, Add by RSS chapters and transcripts)
  reach loopback addresses (`localhost`, `127.0.0.0/8`, `::1`). Private and link-local ranges stay
  blocked. Ignored when `NODE_ENV` is `production`. Default: unset (loopback blocked). Set through
  the `dev-env.env` override.

### API Rate Limits (Optional)

HTTP endpoint rate limits are configurable by env var name suffix; each var controls one action and
encodes the time window in the suffix (`_PER_MINUTE`, `_PER_10_MINUTES`, `_PER_HOUR`, `_PER_DAY`).
When unset/invalid, each uses its code default listed below.

- **`AUTH_LOGIN_MAX_PER_MINUTE`** (default `5`)
- **`ACCOUNT_CREATE_MAX_PER_10_MINUTES`** (default `3`)
- **`ACCOUNT_SEND_VERIFICATION_EMAIL_MAX_PER_10_MINUTES`** (default `4`)
- **`ACCOUNT_VERIFY_EMAIL_MAX_PER_10_MINUTES`** (default `10`)
- **`ACCOUNT_SEND_CHANGE_EMAIL_MAX_PER_10_MINUTES`** (default `4`)
- **`ACCOUNT_VERIFY_EMAIL_CHANGE_MAX_PER_10_MINUTES`** (default `10`)
- **`ACCOUNT_SEND_RESET_PASSWORD_EMAIL_MAX_PER_10_MINUTES`** (default `4`)
- **`ACCOUNT_RESET_PASSWORD_MAX_PER_10_MINUTES`** (default `4`)
- **`ACCOUNT_SET_PASSWORD_MAX_PER_10_MINUTES`** (default `4`)
- **`ACCOUNT_CHANGE_PASSWORD_MAX_PER_10_MINUTES`** (default `4`)
- **`ACCOUNT_DOWNLOAD_DATA_MAX_PER_DAY`** (default `3`)
- **`ACCOUNT_OPML_EXPORT_MAX_PER_HOUR`** (default `10`)
- **`ACCOUNT_OPML_IMPORT_ENQUEUE_MAX_PER_HOUR`** (default `10`)
- **`ACCOUNT_ADD_BY_RSS_PARSE_ENQUEUE_MAX_PER_HOUR`** (default `20`)
- **`ACCOUNT_ADD_BY_RSS_CHAPTERS_TRANSCRIPT_MAX_PER_MINUTE`** (default `30`)
- **`ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_MAX_PER_MINUTE`** (default `30`) — Add by RSS
  remote item resolve calls per signed-in account per minute; each may ask the index provider
- **`ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_ANON_MAX_PER_MINUTE`** (default `120`) — Add by RSS
  remote item resolve calls per IP address per minute from signed-out callers; signed-in callers
  count against the per-account limit instead
- **`CHANNEL_ADD_BY_RSS_MATCH_MAX_PER_MINUTE`** (default `60`) — Add by RSS directory match
  calls per signed-in account per minute
- **`CHANNEL_ADD_BY_RSS_MATCH_ANON_MAX_PER_MINUTE`** (default `120`) — Add by RSS directory
  match calls per IP address per minute from signed-out callers; signed-in callers count against
  the per-account limit instead
- **`LEGACY_PODCAST_LOOKUP_MAX_PER_MINUTE`** (default `30`) — legacy podcast lookup calls per
  IP address per minute
- **`LEGACY_PODCAST_LOOKUP_INSTALL_MAX_PER_MINUTE`** (default `10`) — legacy podcast lookup
  calls per `X-Podverse-Install-Id` per minute, when that header is 16–64 characters of letters,
  digits, underscore, or hyphen. A missing or other header is not counted here
- **`LEGACY_EPISODE_LOOKUP_MAX_PER_MINUTE`** (default `30`) — legacy episode lookup calls per
  IP address per minute
- **`LEGACY_EPISODE_LOOKUP_INSTALL_MAX_PER_MINUTE`** (default `10`) — legacy episode lookup
  calls per `X-Podverse-Install-Id` per minute, when that header is 16–64 characters of letters,
  digits, underscore, or hyphen. A missing or other header is not counted here
- **`ACCOUNT_CHANNEL_SEEN_READ_MAX_PER_MINUTE`** (default `60`) — per account, covers both
  `/account/channel-seen` reads
- **`STATS_TRACK_MAX_PER_MINUTE`** (default `60`) — per account, one budget shared by
  `/stats/listen` and `/stats/open`. The counter lives in each API process, so the effective
  ceiling grows with the replica count; `STATS_LISTEN_DAILY_STORED_CAP`,
  `STATS_LISTEN_DAILY_POPULARITY_CAP`, and `STATS_LISTEN_MIN_INTERVAL_SECONDS` are the controls
  that hold across pods
- **`MQ_RSS_ON_DEMAND_MAX_PER_HOUR`** (default `20`)
- **`BILLING_PURCHASE_MAX_PER_10_MINUTES`** (default `20`) - per account, shared by every billing purchase, cancel, and restore post
- **`BILLING_WEBHOOK_MAX_PER_MINUTE`** (default `120`) - per IP and processor for `/billing/webhooks/*`

Related soft caps:

- **`OPML_IMPORT_MAX_FEEDS_PER_HOUR`** (default `50`) limits new-feed work inside OPML import jobs
  and is separate from HTTP enqueue 429 limits.
- **`STATS_LISTEN_DAILY_STORED_CAP`** (default `300`) limits stored listens per listener per UTC
  day, enforced in the database. Each stored listen feeds the listener's Taste Profile. A new
  listen past the cap answers 200 with `daily_cap_reached` and stores nothing; later reports for an
  already-stored listening session do not count against it. Unset, empty, or below 1 uses the
  default.
- **`STATS_LISTEN_DAILY_POPULARITY_CAP`** (default `100`) limits how many of a listener's stored
  listens each UTC day count toward popularity. A listen past it is still stored, answers
  `counted`, and feeds the Taste Profile, but adds to no daily total. A value above
  `STATS_LISTEN_DAILY_STORED_CAP` is lowered to it. Unset, empty, or below 1 uses the default.
- **`STATS_OPEN_DAILY_CAP`** (default `10`) limits counted profile and playlist opens per
  listener per UTC day, both kinds together, enforced in the database. An open past the cap
  answers 200 with `daily_cap_reached` and stores nothing. Own-content opens and repeat opens of
  the same profile or playlist that day do not use it up. Unset, empty, or below 1 uses the
  default.
- **`STATS_ALL_TIME_RECOUNT_DAYS`** (default `90`): for this many days after an account turns
  Taste Profile off, its new listens are stored for the Taste Profile but count toward no
  popularity total, and its opens are not recorded. Unset, empty, or below 1 uses the default. It
  is also the all-time recount period: a listener adds to an entity's all-time popularity total at
  most once in this many days. The API does not start when it is greater than
  `STATS_TRACK_EVENT_RETENTION_DAYS`; nothing lowers it quietly.
- **`STATS_FLAG_TOO_SOON_MINUTES`** (default `30`): when a listener's new listens answer
  `too_soon` in this many minutes of one unbroken run, the listener is flagged and left out of
  popularity. A too-soon minute more than 2 minutes after the last one starts a new run, and items
  and clips under 60 seconds do not count toward it. `0` turns the signal off; unset, empty, or
  invalid uses the default. See
  [Flagged Listeners](/docs/features/POPULARITY-AND-TASTE-PROFILE.md#flagged-listeners).
- **`STATS_FLAG_STORED_CAP_WITHIN_HOURS`** (default `3`): when a listener's stored listens reach
  `STATS_LISTEN_DAILY_STORED_CAP` within this many hours of its first stored listen of the UTC
  day, the listener is flagged and left out of popularity. Reaching the cap later is not a signal.
  `0` turns the signal off; unset, empty, or invalid uses the default. See
  [Flagged Listeners](/docs/features/POPULARITY-AND-TASTE-PROFILE.md#flagged-listeners).
- **`STATS_LISTEN_MIN_INTERVAL_SECONDS`** (default `20`) — a new listen within that many seconds
  of the listener's last stored listen answers 200 with `too_soon` and stores nothing. Later
  reports for an already-stored listening session are not checked. `0` turns the check off. Unset,
  empty, or invalid uses the default.

### Premium/Membership

- **`ACCOUNT_SIGNUP_MODE`** (Required) - Must be `'admin_only_username'`, `'admin_only_email'`, or `'user_signup_email'` (no default value)
  - Must be explicitly set - no default value is assumed
  - When set to `'user_signup_email'`: Enables public user registration with email and requires additional email/mailer configuration
  - When set to `'admin_only_email'`: Accounts created by management admin only, requires email
  - When set to `'admin_only_username'`: Accounts created by management admin only, username-only (no email required)

## Conditionally Required Variables

These variables are **required only when `ACCOUNT_SIGNUP_MODE` is set to `'user_signup_email'`**. When `ACCOUNT_SIGNUP_MODE` is `'admin_only_email'` or `'admin_only_username'`, these variables are optional.

### Mailer

The mailer is automatically disabled when `ACCOUNT_SIGNUP_MODE` is not `'user_signup_email'`, or when any required mailer env var (`MAILER_HOST`, `MAILER_PORT`, `MAILER_USERNAME`, `MAILER_PASSWORD`, `MAILER_FROM`) is not set. No explicit `MAILER_DISABLED` flag is needed.

- **`MAILER_HOST`** (Required when signup mode is 'user_signup_email') - SMTP server hostname
- **`MAILER_PORT`** (Required when signup mode is 'user_signup_email') - SMTP server port (must be a valid number)
- **`MAILER_USERNAME`** (Required when signup mode is 'user_signup_email') - SMTP username. On Kubernetes, set in the `podverse-mailer-opaque` Secret (`create_mailer_secret.sh`), not the ConfigMap.
- **`MAILER_PASSWORD`** (Required when signup mode is 'user_signup_email') - SMTP password. On Kubernetes, set in the `podverse-mailer-opaque` Secret, not the ConfigMap.
- **`MAILER_FROM`** (Required when signup mode is 'user_signup_email') - Email sender address

### Legal entity

- **`LEGAL_NAME`** (Required when signup mode is 'user_signup_email') - Legal or display business name (e.g. Podverse LLC). `config.legal.name` (e.g. HTML email footer, other call sites).
- **`LEGAL_ADDRESS`** (Required when signup mode is 'user_signup_email') - Legal or mailing address. `config.legal.address`.
- **`TERMS_OF_SERVICE_VERSION`** (Required when signup mode is 'user_signup_email') - Date-shaped id of the current terms (for example `2026-10-15`). Stored when an account accepts. A different stored value blocks authenticated routes until the account accepts again. The same value is shown as "In effect as of".
- **`TERMS_OF_SERVICE_CONTENT_DIR`** (Optional) - Directory of localized `<locale>.md` terms files. Empty uses the Markdown bundled at `apps/api/legal/terms`.
- **`CONTACT_EMAIL`** (Optional) - Address interpolated into the terms document. Empty leaves that sentence without an address.
- **`STATS_TRACK_EVENT_RETENTION_DAYS`** (Optional) - Days listen and open events are kept, interpolated into the terms document. Empty uses 90 days. Must be at least `STATS_ALL_TIME_RECOUNT_DAYS`, or the API does not start. Set it to the same value as the workers' `STATS_TRACK_EVENT_RETENTION_DAYS`, which drops the events.
- **`TASTE_PROFILE_AGREEMENT_VERSION`** (Required) - Date-shaped id of the current Taste Profile agreement (for example `2026-10-21`). Accounts that already accepted are asked again when this changes. Tracking is allowed only when the stored accept matches this value. The explanation does not display this id.
- **`TASTE_PROFILE_AGREEMENT_CONTENT_DIR`** (Optional) - Directory of localized `<locale>.md` Taste Profile agreement files. Empty uses the Markdown bundled at `apps/api/legal/taste-profile-agreement`.
- **`VALUE_FOR_VALUE_AGREEMENT_VERSION`** (Required) - Date-shaped id of the current Boosts agreement. Example `2026-12-18`. A stored Yes stops boosts until the account accepts the new text. MetaBoost mint is allowed only when the stored Yes matches this value. The agreement page shows this date.
- **`VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR`** (Optional) - Directory of localized `<locale>.md` files. Empty uses the Markdown bundled at `apps/api/legal/boosts-agreement`.

For local development, set these in [`legal.env`](/dev/env-overrides/local/legal.env.example). Run `make local_env_setup` to apply.

### Email Configuration

- **`BRAND_COLOR_PRIMARY`** (Required when signup mode is 'user_signup_email') - Primary brand accent as a CSS color (e.g. hex). Used for **HTML email** CTAs and other server-side brand styling. For local development, set in [`brand.env`](/dev/env-overrides/local/brand.env.example). If **`NEXT_PUBLIC_BRAND_THEME_COLOR`** is not set in `brand.env`, `make local_env_setup` copies **`BRAND_COLOR_PRIMARY`** into the web/management-web sidecar as the app UI / browser-chrome tint unless you override.
- **`BRAND_BANNER_IMAGE_3X1_URL`** (Required when signup mode is 'user_signup_email') - Absolute **`http`/`https` URL** for the 3:1 brand banner image. Today this is used in the API’s HTML **email** template; set it in [`brand.env`](/dev/env-overrides/local/brand.env.example) for local overrides. The conventional path on the public web app is **`/branding/banner_3x1.png`** (file: `apps/web/public/branding/banner_3x1.png` in the repo). For local email testing, use your dev web origin, e.g. `http://localhost:3000/branding/banner_3x1.png` if the web app serves on that port.

For local setup, set [legal entity](#legal-entity) in [`legal.env`](/dev/env-overrides/local/legal.env.example), **`BRAND_COLOR_PRIMARY`** and **`BRAND_BANNER_IMAGE_3X1_URL`** in [`brand.env`](/dev/env-overrides/local/brand.env.example), then run `make local_env_setup`.

### Token Expiration

- **`AUTH_SESSION_IDLE_EXPIRATION`** (Optional) - Session idle limit in seconds for every client (default: 31536000, 365 days). Values ending with `_EXPIRATION` are always integer seconds. Every login creates a server-side session, and a session that goes this long with no use ends. Use renews it at most once a day: the session's idle expiry moves forward, the web cookie and its JWT are re-signed, and each mobile refresh issues a refresh JWT with this lifetime. Revocation is server-side and checked on every request, so ending a session takes effect on its next request. This one value sets how long web and mobile stay signed in.
- **`AUTH_ACCESS_TOKEN_EXPIRATION`** (Optional) - Access JWT lifetime in seconds for token clients, which get an access/refresh pair (the mobile app today; the web cookie is not affected) (default: 900, 15 minutes). Clients refresh it silently, so it does not change how long anyone stays signed in. It bounds how long a leaked access token works without its refresh token; shorten it only if your security policy calls for that.

Rotating `AUTH_JWT_SECRET` ends every session at once. Ending one session or one account's sessions is done through the session endpoints and the management API.

- **`VERIFY_EMAIL_TOKEN_EXPIRATION`** (Required when signup mode is 'user_signup_email') - Email verification token lifetime in seconds (integer > 0)
- **`EMAIL_CHANGE_VERIFICATION_TOKEN_EXPIRATION`** (Required when signup mode is 'user_signup_email') - Email change verification token lifetime in seconds (integer > 0)
- **`RESET_PASSWORD_TOKEN_EXPIRATION`** (Required when signup mode is 'user_signup_email') - Password reset token lifetime in seconds (integer > 0)

## Optional Variables

These variables are optional but will still be validated if set:

### Directory filter

An empty `DIRECTORY_FILTER_ENGINE` and an empty `DIRECTORY_FILTER_URL` keep browse directory filter
on one database column. `off` with an empty URL turns browse text search off (a key may still be
set). A set `DIRECTORY_FILTER_API_KEY` does not turn the engine on by itself. Set `meilisearch` only
together with the URL and the key. `off` with a URL, or a partial engine or URL, refuses startup. A
configured engine that is down does not stop the process. `GET /config` returns
`directoryFilter` as `column`, `off`, or `engine`. Local `make local_env_setup` writes
`meilisearch`, the local URL, and the generated master key unless the home `directory-filter.env`
override sets the engine empty or to `off`.

- **`DIRECTORY_FILTER_ENGINE`** (Optional) - empty (column match), `off`, or `meilisearch`
- **`DIRECTORY_FILTER_URL`** (Optional) - empty for column or off; with `meilisearch`, an http or
  https URL with a host, and no user, path, query, or hash
- **`DIRECTORY_FILTER_API_KEY`** (Optional) - bearer key, at least 16 characters, no whitespace. In
  Kubernetes this comes from Secret `podverse-directory-filter-opaque`, not from the ConfigMap.

### Playlist tags

- **`PLAYLIST_TAG_MAX_PER_PLAYLIST`** (default `5`) — how many tags one playlist can have. Unset
  or blank uses 5. A set value must be an integer from 1 through 32767, so the count can be
  higher than 5.
- **`PLAYLIST_TAG_NAME_MAX_LENGTH`** (default `50`) — how many characters one tag name can have.
  Unset or blank uses 50. A set value must be an integer from 1 through 50. Startup refuses a
  value above 50.

### Public client config

`GET /config` returns `playlistLimits` from `PLAYLIST_TAG_MAX_PER_PLAYLIST` and
`PLAYLIST_TAG_NAME_MAX_LENGTH`, plus `membership`, `instance`, and `directoryFilter` (`column`,
`off`, or `engine` from the directory filter env). Startup checks for those keys are in
`src/lib/startup/validation.ts` (see [Validation Output](#validation-output)).

### Premium/Membership

- **`MEMBERSHIP_PREMIUM_COST_MONTHLY`** (Optional) - Monthly premium membership cost (default: 3)
- **`MEMBERSHIP_PREMIUM_COST_ANNUALLY`** (Optional) - Annual premium membership cost (default: 30)
- **`MEMBERSHIP_FREE_TRIAL_EXPIRATION`** (Optional) - Free trial length in seconds (default: 2678400, 31×86400). **Bootstrap:** the canonical trial length and RSS/refresh caps for new signups and resolved membership APIs live in `product_membership_settings` in the app database (seeded from env when the row is missing). Env remains required for startup validation and seeds a database that has no row; changing env alone does not override an existing row until you update the row (management Products → Memberships) or adjust env and re-seed.

### Social Media

These variables are used when signup mode is 'user_signup_email' but are not required (defaults: Podverse URLs and images for Facebook, GitHub, Twitter; Reddit optional/empty).

- **`SOCIAL_FACEBOOK_PAGE_URL`** (Optional) - Facebook page URL
- **`SOCIAL_FACEBOOK_IMAGE_URL`** (Optional) - Facebook image URL
- **`SOCIAL_GITHUB_PAGE_URL`** (Optional) - GitHub page URL
- **`SOCIAL_GITHUB_IMAGE_URL`** (Optional) - GitHub image URL
- **`SOCIAL_REDDIT_PAGE_URL`** (Optional) - Reddit page URL
- **`SOCIAL_REDDIT_IMAGE_URL`** (Optional) - Reddit image URL
- **`SOCIAL_TWITTER_PAGE_URL`** (Optional) - Twitter/X page URL
- **`SOCIAL_TWITTER_IMAGE_URL`** (Optional) - Twitter/X image URL

For local setup, these can be customized via `dev/env-overrides/local/socials.env`; run `make local_env_setup` to apply.

### Billing

Every key is optional until its processor's flag is `true`. A processor runs only when that flag
is `true`; credentials alone never turn it on. With the flag on, every key that processor needs
is required and startup fails naming the missing ones. A processor that is not enabled is left
out of checkout options and its webhook answers 404. Routes and webhook contracts:
[docs/billing/BILLING.md](/docs/billing/BILLING.md). Local overrides live in
`dev/env-overrides/local/billing.env`, `paypal.env`, `billing-apple.env`, and
`billing-google-play.env`; run `make local_env_setup` to apply them to the API and workers.

- **`BILLING_WEBHOOK_PUBLIC_BASE_URL`** (Optional) - Public HTTPS base the processors deliver webhooks to
- **`BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS`** (Optional) - Comma-separated account ids or `id_text` values whose sandbox purchases count in production when `BILLING_SANDBOX_GRANT_ALL` is not `true`
- **`BILLING_SANDBOX_GRANT_ALL`** (Optional) - `true` grants Premium from every sandbox purchase while `NODE_ENV` is `production`. Empty leaves production on the allowlist. Live purchases always grant
- **`BILLING_ALLOW_TEST_ADAPTER`** (Optional) - `true` registers the test processor even when `NODE_ENV` is `production`; non-production always registers it
- **`BILLING_PAYPAL_ENABLED`** (Optional, default off) - `true` turns PayPal on; empty or unset keeps it off. When it is `true`, the PayPal credential keys below are required
- **`PAYPAL_CLIENT_ID`**, **`PAYPAL_CLIENT_SECRET`**, **`PAYPAL_WEBHOOK_ID`** - PayPal credentials and the webhook id PayPal signs deliveries for
- **`PAYPAL_ENVIRONMENT`** (Optional) - `sandbox` or `live`; empty stays sandbox. `live` is opt-in and is independent of `NODE_ENV`
- **`BILLING_APPLE_IAP_ENABLED`** (Optional, default off) - `true` turns Apple In-App Purchase on; empty or unset keeps it off. When it is `true`, the Apple credential keys below are required
- **`APPLE_IAP_ISSUER_ID`**, **`APPLE_IAP_KEY_ID`**, **`APPLE_IAP_PRIVATE_KEY_PATH`**, **`APPLE_IAP_BUNDLE_ID`** - App Store Server API credentials
- **`APPLE_IAP_APP_APPLE_ID`** (Optional) - Numeric App Store app id
- **`APPLE_IAP_ENVIRONMENT`** (Optional) - `sandbox` or `production`; empty stays sandbox. `production` is opt-in and is independent of `NODE_ENV`. `xcode` (local only, refused when `NODE_ENV` is `production`) reads Xcode StoreKit Testing purchases from the signed transaction the app sends and needs only `APPLE_IAP_BUNDLE_ID`
- **`BILLING_GOOGLE_PLAY_ENABLED`** (Optional, default off) - `true` turns Google Play on; empty or unset keeps it off. When it is `true`, the Google Play credential keys below are required
- **`GOOGLE_PLAY_PACKAGE_NAME`**, **`GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH`**, **`GOOGLE_PLAY_RTDN_PUSH_AUDIENCE`**, **`GOOGLE_PLAY_RTDN_PUSH_SERVICE_ACCOUNT_EMAIL`** - Google Play Developer API credentials and the Pub/Sub push identity RTDN webhooks are checked against
- **`BILLING_STRIKE_ENABLED`** (Optional, default off) - `true` turns Strike on; empty or unset keeps it off. When it is `true`, the Strike credential keys below are required
- **`STRIKE_API_KEY`**, **`STRIKE_WEBHOOK_SECRET`** - Strike API key and webhook signing secret
- **`STRIKE_ENVIRONMENT`** - `production` or `sandbox` when Strike is enabled

On **Kubernetes**, credential values stay out of the API ConfigMap
(`infra/k8s/base/api/source/api.env`). Secret **`podverse-billing-paypal-opaque`** supplies the
PayPal client id, secret, and webhook id. Secret **`podverse-billing-apple-iap-opaque`** is
mounted at **`/var/secrets/apple-iap/AuthKey.p8`**. Secret
**`podverse-billing-google-play-opaque`** is mounted at
**`/var/secrets/google-play/service-account.json`**. Secret
**`podverse-billing-strike-opaque`** supplies `STRIKE_API_KEY` and
`STRIKE_WEBHOOK_SECRET`. Set each `_PATH` to that mount only
together with the rest of that processor's keys and its `*_ENABLED` flag set to `true`. The
path alone does not enable the processor.
Generators: `infra/k8s/scripts/secret-generators/create_billing_*.sh`. See
[docs/billing/BILLING.md](/docs/billing/BILLING.md).

### Firebase (optional)

When **`GOOGLE_FIREBASE_NOTIFICATIONS_ENABLED`** is `true`, set **`GOOGLE_FIREBASE_ADMIN_JSON_KEY_PATH`** to the Firebase admin JSON key file (same contract as workers — see [`apps/workers/ENV.md`](/apps/workers/ENV.md)). Customize via `dev/env-overrides/local/notifications.env`; run `make local_env_setup` to apply to API and workers.

On **Kubernetes**, mount the key via Secret **`podverse-workers-firebase-opaque`** (see `infra/k8s/base/api/deployment.yaml`); keep **`GOOGLE_FIREBASE_NOTIFICATIONS_ENABLED`** in the API ConfigMap source.

### WebPush (optional)

When **`WEBPUSH_ENABLED`** is `true`, the API uses **`WEBPUSH_VAPID_PUBLIC_KEY`**, **`WEBPUSH_VAPID_PRIVATE_KEY`**, and **`WEBPUSH_VAPID_SUBJECT`** (see [`apps/workers/ENV.md`](/apps/workers/ENV.md) for semantics). Set **`WEBPUSH_VAPID_SUBJECT` and the public key** in **`apps/api/.env`** (local) or the K8s ConfigMap source `infra/k8s/base/api/source/api.env` (or your `apps/.../api/source/api.env` GitOps overlay). Customize via `dev/env-overrides/local/notifications.env`; run `make local_env_setup` to apply to API and workers.

On **Kubernetes**, do not put **`WEBPUSH_VAPID_PRIVATE_KEY`** in the API ConfigMap: use the same Secret as workers, **`podverse-workers-webpush-opaque`**, which is mounted on the API deployment via `envFrom` (see `infra/k8s/base/api/deployment.yaml`).

### MetaBoost Standard Endpoint (mbrss-v1)

Signing keys for [AppAssertion](https://github.com/podverse/metaboost/blob/main/docs/api/STANDARD-ENDPOINT-APP-SIGNING.md) JWTs minted by `POST /api/v2/metaboost/mbrss-v1/mint-app-assertion`. The public key must be registered in [metaboost-registry](https://github.com/v4v-io/metaboost-registry) for the same `app_id` as **`METABOOST_APP_ASSERTION_ISS`**. On Kubernetes, set **`METABOOST_SIGNING_KEY_PEM`** and **`METABOOST_APP_ASSERTION_ISS`** in the **`podverse-metaboost-opaque`** Secret (`create_metaboost_secret.sh`).

Clients must send an **authenticated Podverse session** (cookie or `Authorization` bearer JWT); mint returns **401** without a logged-in user. Signing env vars alone are not sufficient. The mint endpoint is rate-limited to **one mint per user per minute** (HTTP **429** when exceeded). **`GET /api/v2/metaboost/mbrss-v1/mint-app-assertion/rate-limit-status`** uses the same limit (peek only; does not consume a slot) and returns JSON including **`allowed`**, **`retryAfterMs`**, and **`timeUntilResetMs`** so clients can show wait time before attempting payment.

- **`METABOOST_SIGNING_KEY_PEM`** (Optional; required together with **`METABOOST_APP_ASSERTION_ISS`** to enable minting) – Ed25519 private key in PKCS#8 PEM format. Use `\n` in the env file for newlines when storing on one line. If either this or **`METABOOST_APP_ASSERTION_ISS`** is unset, `POST .../mint-app-assertion` returns **503** with a message that Metaboost is not configured.
- **`METABOOST_APP_ASSERTION_ISS`** (Optional; required together with **`METABOOST_SIGNING_KEY_PEM`** to enable minting) – `iss` claim / registered `app_id`. **No default.** Leave unset when this Podverse deployment does not use Metaboost AppAssertion. Startup validation treats the pair as optional but **fails** if exactly one of the two is set (set both or neither).

### Catalog

Optional instance catalog settings. Each must match the web sidecar key of the same name with
`NEXT_PUBLIC_` in front; one shared ConfigMap (`podverse-catalog-config`) or one local override
(`catalog.env`) sets both. They limit what gets added from now on; content already stored is
served as before.

- **`CATALOG_MUSIC_DISABLED`** — `"true"` or `"false"` if set. Blank keeps Music. The API reads
  it for any check a later change adds; workers stop adding music.
- **`CATALOG_ADD_BY_RSS_DISABLED`** — `"true"` or `"false"` if set. `"true"` refuses Add by RSS
  parse requests and requests that create a new Add by RSS follow. Unfollow still works.
- **`CATALOG_PODCAST_INDEX_ID_ALLOWLIST`** — comma-separated Podcast Index feed ids, no size
  limit. When set, the API refuses the on-demand Podcast Index add. Requests for a listed id
  that the directory moved follow the stored show. Blank keeps the open directory and the
  Podcast Index search. Management can add more ids while this list is set; those ids stay
  refused on the public add route.

### Add-by-RSS

Add-by-RSS allows users to follow RSS feeds (podcasts, music) not in the main directory. Private feeds use HTTP Basic Auth credentials that devices hold and send with each parse or chapters request; the server never stores them.

- **`ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY`** (Required) – Transit key. The API seals device-sent credentials into a short-lived AES-256-GCM envelope on the add-by-RSS parse queue message; workers open it. Must be exactly 64 hex characters (32 bytes). Generate with: `openssl rand -hex 32`. Must match the workers value. See [docs/features/ADD-BY-RSS.md](/docs/features/ADD-BY-RSS.md).
- **`ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY_OLD`** (Optional) – During key rotation only. Envelopes expire after 15 minutes, so remove it once queued messages sealed with the old key have drained.

### General

- **`NODE_ENV`** (Optional) - Node environment (`development`, `production`, etc.)
- **`LOG_LEVEL`** (Optional) - Logging level (`error`, `warn`, `info`, `debug`, `verbose`, `silly`, `silent`)
- **`LOG_DIR`** (Optional) - Log directory for file logging. **No default.** Leave empty for console-only; when set in Docker with a log volume, use the container path (e.g. `/opt/logs`). See [logs/LOGS.md](/logs/LOGS.md).

## Validation Rules

### Numeric Validation

Variables whose names end with `_EXPIRATION`, or that contain `PORT`, are automatically validated (numeric; `_EXPIRATION` values are positive when required):

- `DB_PORT`
- `API_PORT`
- `MESSAGE_QUEUE_PORT`
- `KEYVALDB_PORT`
- `KEYVALDB_CACHE_EXPIRATION`
- `AUTH_SESSION_IDLE_EXPIRATION`
- `AUTH_ACCESS_TOKEN_EXPIRATION`
- `MEMBERSHIP_FREE_TRIAL_EXPIRATION`
- `MAILER_PORT`
- `VERIFY_EMAIL_TOKEN_EXPIRATION`
- `EMAIL_CHANGE_VERIFICATION_TOKEN_EXPIRATION`
- `RESET_PASSWORD_TOKEN_EXPIRATION`

### Format Validation

- **UUID Format**: `AUTH_JWT_SECRET` must be a valid UUID
- **User-Agent Format**: `USER_AGENT` must be set and follow `BrandName Bot Environment/AppName/Version` and include "Bot" in the first part
- **CORS Origins**: `API_ALLOWED_CORS_ORIGINS` must contain at least one origin (comma-separated)
- **Catalog**: `CATALOG_MUSIC_DISABLED` and `CATALOG_ADD_BY_RSS_DISABLED` must be `"true"` or
  `"false"` if set; `CATALOG_PODCAST_INDEX_ID_ALLOWLIST` must be comma-separated positive integers.
  An invalid value stops the API at startup.

## Validation Output

During startup, the validation displays:

- A categorized list of all environment variables
- Status indicator (✓ for valid, ✗ for invalid)
- Whether the variable is required or optional
- Conditional requirements (e.g., "required when signup mode is 'user_signup_email'")
- A message indicating the validation result
- A summary with totals and counts

Example output:

```
=== Environment Variable Validation ===

[Auth & Security]
  ✓ AUTH_JWT_SECRET - Valid UUID
  ✓ BRAND_NAME - Set
  ✓ USER_AGENT - Valid format

[App database]
  ✓ DB_HOST - Set
  ✓ DB_PORT - Set
  ✓ DB_APP_NAME - Set
  ...

=== Validation Summary ===
Total: 45
Passed: 42
Failed: 3
Required Missing: 2
```

## Important Notes

- **Required variables have no fallback**: A required variable must be set in the environment. Do not add a fallback for one in `src/config/index.ts`. Where an optional variable has a code default, that default is stated on the variable above.
- **Conditional requirements**: Always check `ACCOUNT_SIGNUP_MODE` when determining if mailer, email config, social media, token expiration, and page path variables are required.
- **Startup abort**: If any required variable is missing or invalid, the application will abort startup with a clear error message.
- **Validation file**: See `src/lib/startup/validation.ts` for the complete validation implementation.

## Adding New Environment Variables

When adding a new environment variable to the application:

1. **Add to `src/config/index.ts`**:
   - Remove any default values (use `process.env.VAR_NAME!`)
   - Add the variable to the appropriate config section

2. **Add validation to `src/lib/startup/validation.ts`**:
   - Determine if the variable is:
     - Always required
     - Conditionally required (based on `ACCOUNT_SIGNUP_MODE` or other conditions)
     - Optional
   - Add appropriate validation call in `validateAllEnvironmentVariables()`
   - Use `validateRequired()` for required vars
   - Use `validateOptional()` for optional vars
   - Add custom validation if format/type checking is needed

3. **Update this file**:
   - Add the variable to the appropriate section above
   - Document any special requirements (format, type, conditional logic)

4. **Update `.env.example`** (if applicable):
   - Add the variable with a comment explaining its purpose
