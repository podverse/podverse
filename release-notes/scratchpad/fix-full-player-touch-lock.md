## Full player card stays on screen and keeps receiving taps

- Surfaces: mobile
- Change: After Expo SDK 59 / React Native 0.89, the full player's slide used native-driver `Animated`. A cold-start re-render could put the card back off screen while the transparent modal stayed mounted, so the player looked gone and the app ignored taps. Card motion now uses Reanimated shared values. Closing still pauses the back for the slide, then finishes that same back action instead of starting a second one.
- Who notices: people who open the full player from the mini player on iOS and Android
- Operator steps: none
