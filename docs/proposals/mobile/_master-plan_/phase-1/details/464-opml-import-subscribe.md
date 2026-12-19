# 464-opml-import-subscribe

**Master step:** 16.5
**Model (author + implement):** Gemini 4 Neon
**Status:** done

## Scope (shipped)

- Per-feed server resolution: DB directory-follow → Podcast Index + pending-follow → add-by-RSS.
- Client polls `GET /account/opml/import/status/:request_id` for the Valkey report (totals +
  per-feed outcomes). 50/hr limit on new work only.

## Architecture note

Not a client-side batch of API mutations. See [OPML](/docs/features/OPML.md).

## Verification

```bash
npm run test:e2e:api
```
