## Boosts agreement page

- Surfaces: api, web, mobile
- Change: The Boosts agreement is a public page at `/boosts/agreement` and a matching phone screen. Both load the current markdown from `GET /legal/boosts-agreement`. Saving a choice is `PATCH /account-settings/boosts-agreement`. A mint without the current Yes returns `boosts_agreement_required`. The agreement text says Boosts. The version is `2026-12-17`, so a Yes stored for `2026-12-14` is stale. The website and the phone no longer replace the app or the boost form with the agreement. A boost form stops and links to the agreement until the account accepts the current text.
- Who notices: A listener opening the agreement, and anyone sending a boost after this version.
- Operator steps: Set `VALUE_FOR_VALUE_AGREEMENT_VERSION` and `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION` to `2026-12-17` where those keys are overridden. The base env files already use that date.
