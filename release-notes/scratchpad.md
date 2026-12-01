## iOS notification image extension signs on EAS builds

- Surfaces: mobile
- Change: EAS iOS builds declare the `ImageNotification` service extension
  (`com.podverse.app.next.ImageNotification`) so the build creates a provisioning profile for it
  and assigns Apple team `DF9KG8H54B`. The generated Xcode project sets that team on every iOS
  target. Without this, Xcode stops with `Signing for "ImageNotification" requires a development
  team` (eas-cli reports that as the resource-bundle signing error).
- Who notices: operators running an iOS EAS store build
- Operator steps: On the next iOS EAS build, log in to Apple when asked so EAS can create the
  extension provisioning profile. Reuse the existing distribution certificate.
