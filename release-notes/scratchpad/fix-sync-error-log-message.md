## Sync error log keeps the API message

- Surfaces: mobile
- Change: When a sync job fails with an HTTP error, the error log stores the response body's message (for example a validation sentence) and still classifies the row as `http_<status>` or `http_<status>:<body code>`. A failed playback-replay batch also stores the queue id, the event count, and the resource kinds in that batch. Account emails and event payloads are not stored.
- Who notices: someone reading More › Advanced › Error Log, or a support report exported from it, after a sync HTTP failure
- Operator steps: none
