## Error Log stores feed and media URLs without query secrets

- Surfaces: mobile
- Change: When the on-device Error Log stores `feed_url`, `media_url`, or `engine_url`, a non-empty query value is replaced with `[REDACTED]` and the parameter name stays (`?auth=secret` is stored as `?auth=[REDACTED]`). An empty value stays empty. `user:pass@` userinfo is stored as `[REDACTED]@`. Export, Copy, and Email read the stored text, so a shared report no longer includes those secrets and still shows that text was removed. Fetching a feed is unchanged. Rows already in the log keep whatever they stored until they roll off.
- Who notices: someone who exports or emails More › Advanced › Error Log after a private feed or signed media URL failed
- Operator steps: none
