## Alpha sim listeners resolve shows by Podcast Index id

- Surfaces: ops
- Change: The alpha sim runner loads each profile show with `GET /channel/podcast-index/:id`. When the channel is not stored, it requests that feed once and reports the show as waiting until a later day. A follow that succeeds for one show no longer skips the rest. Profiles name No Agenda Show, Podcasting 2.0, and Podnews Daily, drop The Podcast Index and Podping, leave Commute Brief inactive, and point Album Skimmer at the All Songs Considered podcast. There is no music account in the set.
- Who notices: the operator of the Podverse alpha sim bot, after the runner files on the bot are replaced
- Operator steps: follow docs/operations/alpha-sim-bot-update.md after the change is on develop. No Alpha image publish.
