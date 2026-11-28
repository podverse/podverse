# CarPlay — entitlement + App Group (operator)

**Master step:** 12.16 (iOS portion). **Audience:** operator / Apple Developer Program Account
Holder (Team Agent).
**Detail:** [395-car-entitlements-declarations](/docs/proposals/mobile/_master-plan_/phase-1/details/395-car-entitlements-declarations.md).

For `com.podverse.app.next`, the CarPlay audio entitlement and App Group
`group.com.podverse.app.next` are already on the App ID, the entitlements are in
`apps/mobile/app.config.ts`, and `PodverseCarPlaySceneDelegate` is connected by
`apps/mobile/plugins/withPodverseCarPlay.js`. The remaining operator task is
[`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md).

Unlike Android Auto (DHU works without a Google “entitlement”), **CarPlay audio apps require an
Apple-managed entitlement** before Simulator or a device will treat the app as a CarPlay audio
app. Apple’s docs: without a provisioning profile that includes CarPlay, **Simulator will not
recognize the app**.

App id for the next-gen mobile app: **`com.podverse.app.next`**.

## Goal (what “done” unlocks)

Browse and play are implemented in this module. With the phone app force-quit and JS dead, the car
reads the native cache:

- Tabs are **Podcasts**, **Music**, **Queue** (title **Recent** when signed out), and **Downloads**
- A channel's items come from `library-children`
- Play goes through the shared `PodverseAudioEngine` (one `AVPlayer`)
- Manual gate: [`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md)

Tab parity beyond the implemented tree stays in
[car-ux-parity proposals](/docs/proposals/mobile/car-ux-parity/000-OVERVIEW.md). Do **not**
block the simulator checklist on that redesign.

## What already exists in code

- Shared `PodverseAudioEngine` (`AVPlayer` + `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter`)
- Durable native cache write/read (`PodverseNativeCache`) — `appGroupIdentifier` now set to
  `group.com.podverse.app.next` (shared App Group container; CarPlay reads it with JS dead)
- iOS cache read spike (file-level): [`NATIVE-CACHE-SPIKE-IOS.md`](./NATIVE-CACHE-SPIKE-IOS.md)
- **CarPlay scene wired (12.7 / 12.16 iOS):**
  - `app.config.ts` → `ios.entitlements` (`com.apple.developer.carplay-audio`,
    `com.apple.security.application-groups`)
  - `plugins/withPodverseCarPlay.js` adds a CarPlay scene beside the phone scene. Expo's prebuild
    generates the phone `SceneDelegate` and `UIApplicationSceneManifest` and creates the
    `UIWindow` there. A CarPlay-only manifest still leaves the phone without a window.
  - `PodverseCarPlaySceneDelegate.swift` connects, builds Podcasts, Music, Queue (Recent when
    signed out), and Downloads, and plays via the shared engine
- Expo generates the phone scene. The plugin adds CarPlay beside it and leaves Expo's phone
  scene delegate in place.

## Verify (operator, after grant + scene)

```bash
# Mobile — confirm entitlement / App Group appear in the built app (paths may vary after prebuild)
npm run mobile:prebuild
rg -n 'carplay-audio|application-groups|CarPlay' apps/mobile/ios
```

Then follow [`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md).

## Cross-links

- Simulator checklist: [`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md)
- Android counterpart: [`ANDROID-AUTO-DECLARATION.md`](./ANDROID-AUTO-DECLARATION.md)
- Cache spike: [`NATIVE-CACHE-SPIKE-IOS.md`](./NATIVE-CACHE-SPIKE-IOS.md)
- Engine gate: [`GO-NO-GO.md`](./GO-NO-GO.md)
- Car rule: [mobile-carplay-android-auto](/.cursor/rules/mobile-carplay-android-auto.mdc)
- UX parity proposals (later): [/docs/proposals/mobile/car-ux-parity/000-OVERVIEW.md](/docs/proposals/mobile/car-ux-parity/000-OVERVIEW.md)

## Request the entitlement for another bundle id

Skip this section for `com.podverse.app.next`.

### What the agent cannot do

An agent cannot submit the Apple form.

- Submit the CarPlay entitlement request (must be the **Team Agent** / Account Holder on the Apple
  Developer Program team).
- Approve managed capabilities on the Apple account.
- Create App Store Connect / Developer portal App IDs or download provisioning profiles on your
  behalf without account access.

### Operator steps — request the entitlement

1. Confirm you are the **Account Holder** (or Team Agent) for the Apple Developer Program team that
   owns the bundle id. Non-agents’ requests are often ignored.
2. Open Apple’s CarPlay contact form: <https://developer.apple.com/contact/carplay/>
3. Request the **CarPlay audio** category entitlement
   (`com.apple.developer.carplay-audio`). Agree to the CarPlay Entitlement Addendum / APIs addendum
   when prompted.
4. Provide:
   - Apple Developer **Team ID**
   - App name / description as a **podcast / music audio player** (media playback; not navigation,
     parking, EV, etc.)
   - The bundle id you intend to ship
5. Wait for Apple. There is **no published SLA** — reports range from days to months. Chase via
   Developer Support / DTS if silent for weeks.
6. When Apple notifies that the capability is assigned (managed capability on the team), continue
   below.

Official references:

- [Requesting CarPlay Entitlements](https://developer.apple.com/documentation/carplay/requesting-carplay-entitlements)
- [CarPlay Audio App Programming Guide (PDF)](https://developer.apple.com/carplay/documentation/CarPlay-Audio-App-Programming-Guide.pdf)
- [CarPlay Developer Guide](https://developer.apple.com/download/files/CarPlay-Developer-Guide.pdf)
  (Apple Developer download)

### Operator steps — after Apple grants the entitlement

1. **Developer portal → Identifiers → App ID** for that bundle id.  
   Enable the **CarPlay Audio** capability (and save).
2. **Create / regenerate a Development (and later Distribution) provisioning profile** that includes
   that App ID with CarPlay. Download and install in Xcode (or let Xcode refresh after capability
   sync).
3. **App Group** (required for cache sharing with a CarPlay scene when JS is dead / scene-only
   launch):
   - Create a group (the exact string is the operator's choice).
   - Enable App Groups on the App ID; add the group to the provisioning profile.
   - For another bundle id, the group string in the portal, `app.config.ts`, and
     `PodverseNativeCache.appGroupIdentifier` must match.
4. Confirm Xcode signing for the mobile target uses a profile that includes CarPlay (Automatic
   signing often works once the capability is on the App ID; if not, set the entitlements path
   explicitly).
5. Run [`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md).

### Entitlements.plist (what code will need)

After grant, the app entitlements must include (boolean true):

```xml
<key>com.apple.developer.carplay-audio</key>
<true/>
```

Plus the App Group:

```xml
<key>com.apple.security.application-groups</key>
<array>
  <string>group.com.podverse.app.next</string>
</array>
```

(Exact group string = whatever you created.) The group string in the portal, `app.config.ts`, and
`PodverseNativeCache.appGroupIdentifier` must match. Do not hand-edit generated `ios/` without a
durable config source.
