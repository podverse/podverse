## Local boosts can skip Lightning and still post MetaBoost

- Surfaces: web, mobile, local env
- Change: `LOCAL_BOOST_SKIP_PAYMENT=true` in the home `metaboost.env` override writes
  `NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` for the website and
  `EXPO_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` for mobile. When that value is `true` and the build
  is not production, Submit on the web boost form (channel, item, and Donate) and on the
  mobile boost sheet does not open a wallet. It still posts the MetaBoost message that would
  have been posted after the largest split succeeded, using the sats typed in the form. The
  person must be signed in and the MetaBoost capability check must already have succeeded.
  A boost with no MetaBoost URL still uses the wallet. Production and store builds ignore
  the flag. The same override file can set `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1` so the
  full-player boost row shows.
- Who notices: someone testing MetaBoost locally against the org-shared corpus, whose feeds
  use stand-in keysend addresses
- Operator steps: set the flag in `~/.config/podverse/local-env-overrides/metaboost.env`, then
  run `make local_env_setup` and restart the website and Metro
