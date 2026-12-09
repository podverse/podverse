## Image proxy serves raster images only

- Surfaces: web
- Change: When the image proxy is enabled, it responds with JPEG, PNG, GIF, or WebP only. A wildcard upstream type is accepted when the bytes are one of those images, and the response type is that specific type plus `X-Content-Type-Options: nosniff`. SVG is refused.
- Who notices: operators who turn on `NEXT_PUBLIC_IMAGE_PROXY_ENABLED`. Cover art that was served as SVG no longer loads through the proxy.
- Operator steps: none

## Reset and verification email responses stay the same for unknown addresses

- Surfaces: api
- Change: `POST /account/send-reset-password-email` and `POST /account/send-verification-email` return the same 200 body when the email has no account, and they do not send mail in that case. A verification mailer failure for an account that exists is still 503.
- Who notices: clients that treated a 500 "Account not found." on those two routes as "no such email"
- Operator steps: none
