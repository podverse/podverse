## Switch Device stays paused when the other device is paused

- Surfaces: web, mobile
- Change: Switch Device, including Take Over Here, starts playback only when the sending device's status is playing. A paused or still-loading transfer loads the same item at the transferred position, or at the live point for a livestream, and stays paused. Play Item, a remote Play command, and the queue Switch Episode prompt still start playback.
- Who notices: someone switching playback to another signed-in web tab or phone
- Operator steps: none

## Mobile detail screens stay visible during a background token refresh

- Surfaces: mobile
- Change: Episode, track, and clip detail, Add by RSS item detail, and a podcast's episode, clip, official-clip, and remote-item lists keep the content already on screen when the access token refreshes. The first open of an entity that has nothing painted still shows the loading spinner. Opening a different episode, track, clip, or feed loads that entity. Sort, range, offline mode, and pull-to-refresh still reload those lists.
- Who notices: someone reading an item or a podcast list while the app refreshes its session in the background
- Operator steps: none
