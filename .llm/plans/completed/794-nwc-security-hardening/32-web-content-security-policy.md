# 32 — Content-Security-Policy on the website

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R23

## Runs after

31

## Settled

The operator wants the policy. Plan 51 of `786-boost-payment-methods` said not to add one. Ship
it only when the stops below all pass. A policy that breaks the site is a failed plan: revert
the header and record what blocked it in the final message. Plan 50 then records the residual.

## Stops

Do not ship the enforcing header when any of these is true. Report which one, and leave the site
as it was.

1. **WebLN.** Wallet extensions inject `window.webln`. A strict `script-src` can stop that, and
   WebLN is the only Lightning method on the website. After the header is on, the existing WebLN
   boost path must still enable and pay with the test stub. If the policy blocks the stub or
   would block a page-injected extension script, drop `script-src` tightening and keep the other
   directives only if those still pass these stops. If nothing safe remains, ship no policy.
2. **Playback and artwork.** Episode audio and images come from any podcast host. `media-src` and
   `img-src` allow `https:`, plus `blob:` and `data:` where the player already uses them. Do not
   allowlist hosts.
3. **Lightning addresses.** Lookups hit `https://<any-domain>/.well-known/lnurlp/`. `connect-src`
   allows `https:` for that. Do not restrict it to known hosts.
4. **PayPal.** Keep every script, frame, and form host the PayPal SDK uses. Missing one breaks
   checkout. Do not add `'unsafe-eval'`. `'unsafe-inline'` is allowed on `style-src` only.
5. **Caching.** A per-request nonce can force a static route to render on every request. If the
   home page, a podcast page, or an episode page would switch from static to dynamic, do not
   enforce. Report the routes. Do not take that cost silently.

## Change

1. Inventory every script, style, image, media, frame, and connect origin the website uses. The
   786 plan 51 list is a starting point: Cloudflare analytics, the PayPal SDK, and the inline
   `RuntimeConfigScript`. Also check podcast images and audio from any host, the API, the sidecar,
   MetaBoost, Lightning address lookups (`/.well-known/lnurlp/`), and any other fetch.
2. Send the policy from the Next.js request hook the website already uses (find it with
   `rg -l "NextResponse" apps/web/src | head`; read `web` first). Use a fresh nonce per request
   unless stop 5 says a nonce would make a public page dynamic; then use script hashes instead:
   - `script-src 'self' 'nonce-<n>' 'strict-dynamic'` plus PayPal and analytics hosts
   - `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `form-action 'self'`
     plus the PayPal form host if needed
   - `img-src` and `media-src` allow `https:` and `data:`/`blob:` as needed, since podcast hosts
     are unbounded
   - `connect-src` lists the API, sidecar, MetaBoost, and `https:` for Lightning address lookups
3. Pass the nonce to `RuntimeConfigScript` and any other inline script. Skip the nonce, and use
   hashes for those scripts, when step 5 of the stops says a nonce would make a public page
   dynamic.
4. Apply the stops above before the enforcing header stays. Development builds may send
   `Content-Security-Policy-Report-Only` with the same policy so a missing origin shows in the
   console. Production sends the enforcing header only after the stops pass.

## Files

- The website request hook
- `RuntimeConfigScript` and any other inline script component
- `apps/web/src/config` only if a host needs to come from config
- A unit test for the policy builder

## Tests

- Unit: the builder includes `frame-ancestors 'none'`, `object-src 'none'`, and every inventoried
  host. `script-src` has a nonce or script hashes, and neither `'unsafe-inline'` nor
  `'unsafe-eval'`. `img-src`, `media-src`, and `connect-src` allow `https:`.
- Do not run the web app or the suite. Plan 99 runs the gate. The operator runs the pages listed
  in plan 99.

## Release scratchpad

Append: "The website now sends a Content-Security-Policy that blocks injected scripts."
