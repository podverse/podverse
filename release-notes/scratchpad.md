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
