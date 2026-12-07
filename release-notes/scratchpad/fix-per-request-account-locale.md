## Web server render keeps each viewer's language

- Surfaces: web
- Change: Locale detection for a server-rendered page reads that request's signed-in account
  through the per-request session helper. Overlapping renders no longer share one module-level
  account, so one viewer cannot receive another viewer's account language. Priority is unchanged:
  account setting, then the NEXT_LOCALE cookie, then the configured default, then Accept-Language.
  A signed-out request does not pick up a signed-in account's locale.
- Who notices: people using the website while other viewers load pages at the same time, especially
  when their account language differs
- Operator steps: none
