# @podverse/api

Data API for Podverse clients.

Local setup, run, and Docker image builds: [QUICKSTART](/docs/QUICKSTART.md).
Environment variables: [ENV.md](ENV.md).

## OpenAPI

The API serves its own docs. No session.

- OpenAPI UI: `/api/v2/docs`
- OpenAPI YAML: `/api/v2/docs.yaml`

Route modules live in `apps/api/src/routes/`. The OpenAPI page is the route list.

## Account event stream

The stream contract, publishers, and cross-device playback routes are
[Account events](/docs/architecture/ARCHITECTURE.md#account-events).

`playback.*` is in use for exclusive active-device handoff. The four routes
`POST /account/playback/presence`, `POST /account/playback/state`,
`POST /account/playback/commands`, and `POST /account/playback/commands/{command_id}/start-failed`
each require a membership and share a limit of 240 requests per minute per account on each API
pod. The stream carries `playback.snapshot`, `playback.state`, `playback.devices`,
`playback.command`, and `playback.start_failed`. None of those carries an SSE id. Playback
presence and state live in Redis under `podverse:playback:<account_id>:` on the API's
`podverse-api-playback` connection.

Ending a session from anywhere closes that session's streams on every pod at once, through a
`session.ended` event on `podverse:account-events`. The stream sends `session.ended` with the
signed-out notice and then ends. Streams still end after 30 minutes; that is the backstop when the
event is lost (a Redis outage) and when an account is deleted. A session-ended 401 on this route
keeps the `jwt` cookie, because `EventSource` cannot read the body.

A proxy in front of the API must:

- Not buffer `text/event-stream` responses.
- Allow idle connections longer than 25 seconds, the heartbeat interval.
- Serve HTTP/2 to browsers where possible, so open tabs do not use up the per-origin connection
  limit.
