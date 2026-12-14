## Sheets and dialogs stay visible and keep receiving taps

- Surfaces: mobile
- Change: In-app sheets and dialogs animated their open and close with native-driver `Animated`. A re-render could put the panel back at opacity 0 while the full-screen overlay still owned taps, so the sheet looked gone and the app ignored presses. That progress is now a Reanimated shared value. Boost, Add to Playlist, confirm dialogs, the FAQ reader, OPML import, the trial sheet, and the Make Clip how-to card all use this overlay.
- Who notices: people who open those sheets and dialogs on iOS and Android
- Operator steps: none
