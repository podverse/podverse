## Clip Boost on the first frame

- Surfaces: mobile
- Change: Opening a clip on the phone keys the header Boost control on the parent episode, the same way episode and track screens do. A list row or a previous visit that already knows that episode can paint Boost on the first frame. A deep link that only has the clip id still waits for the clip and episode records. Boost still targets the parent episode.
- Who notices: Listeners who open a clip whose parent episode accepts Boosts.
- Operator steps: none

## Add by RSS download settings and background fetch

- Surfaces: mobile
- Change: A followed Add by RSS podcast or album now shows the same auto-download switch, inherit or custom state, reset, format, cellular, backfill, Download all, and Delete all as a directory podcast or album. The feed URL stands in for the channel id. Artist feeds show Download all and Delete all only. The existing Podcasts and Music albums globals still apply. A feed that needs a username and password auto-downloads only when this device has a usable pair. OS background fetch refreshes a few stale Add by RSS feeds with the parse path the phone already uses, then runs the existing catch-up. There is no silent push and no new server poller.
- Who notices: Listeners who follow Add by RSS feeds on the phone and use auto download or Download all.
- Operator steps: none
