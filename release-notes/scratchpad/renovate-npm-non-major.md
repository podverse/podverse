## Mobile and root non-major dependency bumps

- Surfaces: mobile, workers, api
- Change: React Native 0.88.1, React 19.3.1, Reanimated 4.8.0 with Worklets 0.14.1, Gesture Handler 3.5, safe-area-context 5.11, react-native-svg 15.16.2, and expo-web-browser 58.1. Root pins move to sharp 0.35.6, glob 14.0.7, esbuild 0.28.2, prettier-plugin-sh 0.20, and patch overrides for ip-address, brace-expansion, minimatch, and teeny-request. The mobile `@xmldom/xmldom` override stays on 0.8.15 because `@expo/plist` calls `parseFromString` without a mimeType.
- Who notices: the next mobile dev-client build picks up the native module bumps. Image processing and install tooling pick up the root patch pins.
- Operator steps: rebuild the mobile dev client after this reaches the branch you run
