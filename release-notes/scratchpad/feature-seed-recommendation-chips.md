## Signed-out recommendations stay on the page

- Surfaces: web, mobile, api
- Change: Recommendations no longer shows a login call to action or the create-an-account sentence. Signed-out web and mobile load the preview. When that preview has no followed shows, it is seeded from public channels with the highest month popularity for the chip. Listeners Like You stays empty, and that empty line says login is required. Hide stays signed in.
- Who notices: anyone opening Recommendations without an account
- Operator steps: none

## Recommendations is free and premium on the comparison table

- Surfaces: web, mobile, api
- Change: The Free and Premium comparison lists Recommendations under Android Auto and above Chapters. Both columns have a check.
- Who notices: anyone reading Membership or About
- Operator steps: none

## Local seed fills recommendation sections

- Surfaces: workers
- Change: The local user-content seed also follows artist channels, records Taste Profile Yes for `TASTE_PROFILE_AGREEMENT_VERSION`, and writes taste rows from those follows. `make local_env_setup` copies that version onto the workers env. The org-shared seed then runs a full recommendations refresh.
- Who notices: local accounts after `make seed` in org-shared dev-env
- Operator steps: re-run `make local_env_setup` so workers have `TASTE_PROFILE_AGREEMENT_VERSION`, then seed again
