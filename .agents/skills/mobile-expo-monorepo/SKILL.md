---
name: mobile-expo-monorepo
description: Use when installing or running the Podverse mobile app. It is a standalone Expo install, and the command is never a bare root npx expo.
---

# Mobile Expo

`apps/mobile` is outside the root npm workspace. Install with `npm run mobile:install`. Do not
run a bare `npx expo` from the repo root, and do not add Expo to the root lockfile.

Commands and the usual failures are in [reference.md](reference.md).
