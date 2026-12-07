## Download handoff keeps lock-screen title and artwork

- Surfaces: mobile
- Change: When a streaming episode finishes downloading and playback switches to the local file, the engine reload includes the same now-playing meta as a normal play (title, subtitle, artwork URL, and item identity) on iOS and Android. Lock screen, Control Center, Dynamic Island, and Android system media controls keep that metadata, and a later JS restart can still adopt the item that kept playing.
- Who notices: listeners who start an episode while it is still downloading
- Operator steps: none
