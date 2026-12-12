---
name: mobile-playback
description: Use when changing Podverse mobile playback, queue advance, or the native bridge. Do not use react-native-track-player.
---

# Mobile playback

Use `@podverse/playback-core` for seek, resume, auto-play, and queue decisions. Route screen
actions through the controls hook to `NativePlaybackBridge`. Do not use
`react-native-track-player`, and do not edit the web bridge for mobile.

Queue advance, video reparenting, the car cache, and the full-player region are in
[reference.md](reference.md).
