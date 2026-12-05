## Local recipient LND image v0.21.8-beta

- Surfaces: local v4v docker
- Change: alice, bob, and fee use `lightninglabs/lnd:v0.21.8-beta`. The compose omits
  `--bitcoin.active` because that flag is ignored, and sets `--nobootstrap` so these
  regtest nodes do not seek peers. Provisioning still connects them to Nigiri. They stay
  on the default bbolt backend, so the optional native SQL migrations do not run.
- Who notices: operators of the local V4V Lightning stack, the next time those containers start
- Operator steps: pull the image. Existing recipient volumes migrate forward on startup. Do
  not run an older image against those volumes. If a node cannot open its database, remove
  that local volume and run the local Lightning setup again. These nodes use `--noseedbackup`.
