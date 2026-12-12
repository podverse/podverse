## Add by RSS duration uses the episode length

- Surfaces: web, mobile
- Change: History, Queues, and Playlists show an Add by RSS episode's length in hours and minutes from the feed duration in seconds. New stored `duration` values are seconds. Existing rows still have the enclosure file size in `duration` and display from `bundle.about.duration` without a migration. Replaying an episode no longer seeds the player clock from that file size. A live item still starts with duration 0.
- Who notices: listeners with Add by RSS items in History, Queues, or Playlists
- Operator steps: none
