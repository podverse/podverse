## Mobile Expo SDK 59 beta

- Surfaces: mobile
- Change: The dev client moves from Expo SDK 58 and React Native 0.88.1 to Expo 59.0.1 and React Native 0.89.0, with the native modules that 59.0.1 ships. This is the npm next beta. The stable SDK 59 release is not out. The app still uses a dev client. It does not use Expo Go, and it does not use expo-updates. A rebuild of the dev client is required before the new native modules run. Async storage is pinned to 2.2.0, the version this SDK ships, down from 3.x, so an existing dev-client install should be reinstalled.
- Who notices: people running a newly built dev client, and the next store binary after this ships
- Operator steps: rebuild the dev client. Expo Go for SDK 59 is not on the stores.
