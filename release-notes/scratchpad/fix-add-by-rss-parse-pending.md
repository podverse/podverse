## Add by RSS refresh follows the parse already running

- Surfaces: mobile, api
- Change: When a signed-in refresh asks to parse every Add by RSS feed, a feed still inside the
  existing dedupe window comes back with the request id already stored, and the phone polls that
  result with the same short poll as any other ticket. The server does not enqueue a second
  worker message for that feed. After the window, the next app open, return to the app, or
  refresh button starts a new parse the same way as any other feed. A poll that ends while the
  parse is still queued or processing logs `add_by_rss_parse_pending` and shows the
  still-being-read notice. A failed parse logs the real failure code and shows the parse-failed
  notice. The phone does not store a request id to retry later. The signed-out device parse is
  unchanged.
- Who notices: a second refresh within a minute can pick up a parse that finished after the first
  short poll, on web and mobile. A feed that fails is logged for that refresh and is not queued
  again until the next normal refresh.
- Operator steps: none
