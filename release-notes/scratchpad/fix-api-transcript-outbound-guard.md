## API transcript and chapter fetches use the outbound guard

- Surfaces: api
- Change: `GET /item-transcript/{item_id_text}` and `POST /account/add-by-rss/chapters-transcript`
  fetch the feed's transcript or chapters URL through the same outbound guard the parser and
  workers use. Only public unicast addresses are reached, every redirect hop is re-checked, the
  response is capped at the parser feed body limit, and the request has the default HTTP timeout.
  A URL that resolves to a private, link-local, or loopback address, or uses a scheme other than
  http(s), is refused. When the item transcript fetch fails, the 500 response carries only
  `message`; it no longer includes the upstream error text.
- Who notices: no one for normal public feeds. A feed whose transcript URL points at a private
  network address no longer returns a transcript.
- Operator steps: none in production. Local development that serves transcripts on localhost
  needs `OUTBOUND_ALLOW_LOOPBACK=true` on the API, which the `dev-env.env` override already sets.
