## Yellow speech-bubble boost icon

- Surfaces: web, mobile
- Change: Page-header boost controls keep the speech bubble with a dollar sign in the theme
  highlight yellow at rest, on hover, and on focus. Mobile boost controls use that same solid
  glyph in the same highlight yellow. The subscribed channel bell stays yellow at rest with that
  accent.
- Who notices: listeners sending a boost from a web page header or a phone title bar, and
  listeners who turn channel notifications on
- Operator steps: none

## iOS notification image extension signs on EAS builds

- Surfaces: mobile
- Change: EAS iOS builds declare the `ImageNotification` service extension
  (`com.podverse.app.next.ImageNotification`) so the build creates a provisioning profile for
  that target and assigns the Apple team from the account credentials. The extension has no
  entitlements. It only downloads the push image.
- Who notices: operators running an iOS EAS store build
- Operator steps: On the next iOS EAS build, log in to Apple when asked so EAS can create the
  extension provisioning profile. Reuse the existing distribution certificate.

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

## Episode progress stays visible after playback stops

- Surfaces: web, mobile
- Change: Podcast and video episode rows, queue, history, playlists, Add by RSS episodes, and episode detail pages keep the thin progress bar beside Play when saved listening position is greater than zero. Reaching the end hides the bar and shows the played check. Playing the episode again shows the bar, and a replay that is paused partway keeps the check beside the new bar. Clips, chapters, official clips, music tracks, and livestreams are unchanged.
- Who notices: signed-in listeners scanning episode lists and episode pages
- Operator steps: none
