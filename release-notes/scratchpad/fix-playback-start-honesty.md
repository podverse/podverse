## Playback stays still until audio plays

- Surfaces: mobile, web
- Change: The playhead stays at the load position until the engine reports that audio is playing. If a play request is still waiting, the engine has not reported playing or an error, and no new media has arrived for 30 seconds, the transport becomes the existing playback error (`playback_did_not_start`, shown with the unknown-playback copy). A buffer that is still receiving media keeps the spinner. Web uses the same quiet-start decision for the non-live player.
- Who notices: listeners, when a file never starts
- Operator steps: none
