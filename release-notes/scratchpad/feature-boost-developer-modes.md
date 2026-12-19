## Boost developer modes and visible disabled fields

- Surfaces: web, mobile
- Change: A phone text field that cannot be edited now looks disabled, with a muted fill and secondary text. While the Boost preview is locked, Cancel and Submit stay disabled on the phone sheet and the website form. Local `LOCAL_BOOST_SKIP_PAYMENT` accepts `require-wallet` and `skip-wallet`. `true` still means `skip-wallet`. Either developer mode names itself on the form and never sends sats. `require-wallet` still needs a connected wallet. `skip-wallet` lets a simulated boost go through without a wallet.
- Who notices: People using a local developer build of Boost, and anyone who opens Boost before a wallet is connected.
- Operator steps: Set `LOCAL_BOOST_SKIP_PAYMENT` to `require-wallet` or `skip-wallet` in the home `value-for-value.env` override, then run `make local_env_setup`. Reload the website and Metro after that.
