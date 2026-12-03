## iOS store build embeds the push image extension with a valid bundle identifier

- Surfaces: mobile (iOS build config)
- Change: the `ImageNotification` notification service extension's Info.plist now carries
  `CFBundleIdentifier`, executable, name, package type, and the app's version and build number
  (written at prebuild from `version` and `ios.buildNumber`). The EAS iOS build failed with
  "Embedded binary's bundle identifier is not prefixed with the parent app's bundle identifier"
  without them (#531).
- Who notices: operators running the iOS store build; no listener-facing change on its own
- Operator steps: re-run the iOS beta build
