**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 11 — Android cleartext split (network security config)

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R35

## Runs after

10

## Goal

Release Android builds stop setting the blanket `android:usesCleartextTraffic="true"`. They ship
a network security config that still allows cleartext in general, because podcast enclosures and
artwork on the open web are often plain HTTP, and refuses cleartext to our own API host when that
host is HTTPS. Debug and E2E builds keep working against `http://10.0.2.2:2111` (test-assets),
`http://10.0.2.2:4230` (E2E API), and Metro on `http://localhost:8081`.

## What the code does today

- `apps/mobile/app.config.ts`, `expo-build-properties` plugin options, `android: { usesCleartextTraffic: true }`
  with the comment "ExoPlayer needs cleartext for E2E test-assets…". That writes the attribute on
  the **main** manifest, so every variant, release included, allows all cleartext.
- The Expo prebuild template (`apps/mobile/node_modules/expo/template.tgz`) already ships
  `android/app/src/debug/AndroidManifest.xml` and `src/debugOptimized/AndroidManifest.xml` with
  `android:usesCleartextTraffic="true"` and `tools:replace`. Its main manifest sets no
  cleartext attribute.
- Release signing and manifests otherwise come from that template; `apps/mobile/android` is
  generated and gitignored.

## Decisions (settled; transcribe, do not reopen)

- **Applies to every Android build, Play and free-software.** One manifest shape means one thing
  to scan and nothing flavor-specific to drift. The Play build loses nothing: the base config
  still permits cleartext, and our API is HTTPS on every deployed environment.
- **The config is in the main manifest for all variants.** On Android 7+ a network security config
  overrides `usesCleartextTraffic`, so debug builds follow the same file. That is safe because the
  base config permits cleartext, and local or E2E API URLs are `http://`, so they get no deny
  entry (see the next decision).
- **Deny list:** exactly the host of the effective Android API base URL, only when that URL is
  `https:`. The effective URL is `EXPO_PUBLIC_MOBILE_API_BASE_URL` when set (trimmed, non-empty),
  else `EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID`. This matches the Android branch of
  `selectMobileApiBaseUrl` in `apps/mobile/src/config/env.ts`. `includeSubdomains="false"`. An `http:` URL, an unparsable
  URL, or a hostname that is not `[a-z0-9.-]+` adds no entry.
- **A user-entered custom API** (More › Custom API) is not in the file. If a user points the app at
  an `http://` server, it still works under the base config. That is intended.
- **Trust anchors:** system only, as today's release default. No user CAs.
- **iOS is untouched** (`NSAllowsLocalNetworking` stays).

## Files

apps/mobile/plugins/androidNetworkSecurity.js
apps/mobile/plugins/androidNetworkSecurity.test.ts
apps/mobile/plugins/withPodverseAndroidNetworkSecurity.js
apps/mobile/app.config.ts
apps/mobile/vitest.config.ts
release-notes/scratchpad.md

## Steps

### 1. `apps/mobile/plugins/androidNetworkSecurity.js` (new, pure CommonJS)

No Expo imports, so vitest can load it in node.

- `NETWORK_SECURITY_CONFIG_RESOURCE` = `'network_security_config'`
- `resolveCleartextDeniedHosts(env)` → `string[]`. Effective URL per the decision above; parse
  with `new URL()` in a `try`; return `[hostname]` only when `protocol === 'https:'` and the
  hostname matches `/^[a-z0-9.-]+$/`; otherwise `[]`.
- `buildNetworkSecurityConfigXml(deniedHosts)` → string, exactly this shape (two-space indent,
  trailing newline), with the `domain-config` block omitted when the list is empty and one
  `<domain>` line per host, deduplicated, in input order:

```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">api.example.com</domain>
  </domain-config>
</network-security-config>
```

A short header comment states the constraint: enclosures and artwork are served over plain
HTTP by many hosts, so cleartext stays allowed in general, and the app's own HTTPS API never
accepts it.

### 2. `apps/mobile/plugins/withPodverseAndroidNetworkSecurity.js` (new config plugin)

Follow `withPodverseVideoPlayback.js` style (`require('expo/config-plugins')`,
`createRunOncePlugin`, name `'with-podverse-android-network-security'`).

- `withAndroidManifest`: on `AndroidConfig.Manifest.getMainApplicationOrThrow(modResults)`, set
  `$['android:networkSecurityConfig'] = '@xml/network_security_config'` and
  `delete $['android:usesCleartextTraffic']`.
- `withDangerousMod(config, ['android', async (next) => …])`: write
  `buildNetworkSecurityConfigXml(resolveCleartextDeniedHosts(process.env))` to
  `path.join(next.modRequest.platformProjectRoot, 'app/src/main/res/xml/network_security_config.xml')`,
  creating the directory with `fs.mkdirSync(…, { recursive: true })`.

### 3. `apps/mobile/app.config.ts`

- In the `expo-build-properties` options, delete the whole `android` key and its cleartext
  comment. The `ios` block stays exactly as it is.
- Add `'./plugins/withPodverseAndroidNetworkSecurity',` as the last entry of `plugins`, after
  `'./plugins/withPodverseVideoPlayback'`.
- No other edits (plan 10's identity lines stay as written).

### 4. Tests and vitest config

`apps/mobile/plugins/androidNetworkSecurity.test.ts` (new; `createRequire` like
`plugins/notificationServiceExtension.test.ts`). Cases:

- shared `https://api.example.com/api/v2` → `['api.example.com']`.
- shared unset, Android `https://api.example.com/api/v2` → `['api.example.com']`.
- shared `https://a.example.com/api/v2` wins over Android `https://b.example.com/api/v2`.
- `http://10.0.2.2:4230/api/v2` → `[]`; `http://localhost:3000/api/v2` → `[]`; garbage → `[]`;
  both unset → `[]`.
- XML with no hosts has `cleartextTrafficPermitted="true"` on `base-config` and no
  `domain-config`.
- XML with `['api.example.com', 'api.example.com']` has exactly one `<domain …>api.example.com</domain>`
  under a `cleartextTrafficPermitted="false"` `domain-config`.

`apps/mobile/vitest.config.ts`: add `'plugins/androidNetworkSecurity.test.ts'` to `include` beside
`'plugins/notificationServiceExtension.test.ts'`, and one clause for it in the header comment.

## Tests

- `apps/mobile/plugins/androidNetworkSecurity.test.ts` (new, vitest)
- No new Maestro flow. The existing Android flow `apps/mobile/e2e/play-mini-player.yaml` plays from
  test-assets at `http://10.0.2.2:2111` on the E2E debug build; it is the proof that the E2E
  manifest still allows cleartext. Close puts that flow, Android only, in the set's verification.
- The release manifest is proven by plan 12's recipe, which fails when the built APK's manifest
  lacks `android:networkSecurityConfig` or carries `android:usesCleartextTraffic` true.

## Release scratchpad

```markdown
## Android release builds refuse plain HTTP to the API

- Surfaces: mobile (Android build config)
- Change: Android builds no longer set the blanket `usesCleartextTraffic` flag. A network security config allows plain HTTP in general, so podcasts and artwork served over HTTP keep playing and loading, and refuses plain HTTP to the API host named in `EXPO_PUBLIC_MOBILE_API_BASE_URL` (or `_ANDROID`) when that URL is HTTPS. Local and E2E builds, whose API URLs are HTTP, get no deny entry and behave as before.
- Who notices: nobody, unless a build points its HTTPS API host at plain HTTP
- Operator steps: rebuild Android after pulling (`npm run mobile:prebuild -- --clean`, then `npm run mobile:android`)
```

## Out of scope

- iOS App Transport Security.
- Scanning the APK for forbidden libraries (area D).
