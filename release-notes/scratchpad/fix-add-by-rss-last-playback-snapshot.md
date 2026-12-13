## Restore Add by RSS playback after relaunch

- Surfaces: mobile
- Change: A signed-out listener who was playing an Add by RSS episode gets that episode back in the mini player after killing and relaunching the app, paused at the position they left. The device-local last-playback snapshot records the Add by RSS playback id and position. If that feed or episode is no longer on the phone, nothing restores. Add by RSS livestreams restore at the live edge, the same way directory livestreams do. Signing in still clears the snapshot so the account queue is authoritative.
- Who notices: people listening to Add by RSS feeds without an account, on the next cold start
- Operator steps: none
