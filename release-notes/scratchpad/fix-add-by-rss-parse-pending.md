## Add by RSS parse keeps polling an open request

- Surfaces: mobile, api
- Change: A signed-in Add by RSS parse that is still queued or processing stores its request id
  on the feed and the next refresh reads that id, inside the existing short poll. A fresh open
  parse shows the existing still-being-read notice and does not write `add_by_rss_parse_pending`.
  A parsed result stores episodes and clears the id. A failed result logs the real failure code.
  A missing status, or a queued or processing entry whose update is 10 minutes old or more, logs
  `add_by_rss_parse_pending` once, shows the parse-failed notice, and clears the id. While an id
  is stored, a newer refresh ticket for that feed is ignored. `POST /account/add-by-rss/parse/all`
  returns the in-flight request id during the dedupe window and does not enqueue a second
  message. The signed-out device parse is unchanged. The stored value is the request id only.
- Who notices: listeners whose Add by RSS refresh was still running when the phone stopped
  polling; a second refresh within a minute follows the same parse on web and mobile
- Operator steps: none
