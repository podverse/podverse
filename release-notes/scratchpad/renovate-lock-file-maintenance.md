## Monthly lockfile refresh

- Surfaces: api, web, mobile, workers, management-api, management-web
- Change: Lockfile maintenance refreshes resolved versions inside the existing ranges.
  Mobile Expo resolves to 58.1.1, and expo-notifications resolves to 58.1.11. The
  free-software patch file is named for 58.1.11 and still removes Firebase from that
  package. Root resolutions stay on versions that are at least three days old, so a
  few packages move back one patch from a version published inside that window.
- Who notices: the next mobile native build picks up the Expo patch updates. The
  free-software Android build still compiles notifications without Firebase.
- Operator steps: none
