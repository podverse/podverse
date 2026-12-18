## Clip preview clock and inline clip video

- Surfaces: mobile, web
- Change: Clip start preview still begins at the captured start. Clip end preview still begins 3 seconds before the captured end. On mobile, the playback clock no longer interpolates forward while a seek hold is waiting for the engine, and when that hold ends the clock snaps to the landed position even if an MP4 keyframe is a little before the requested second. Make Clip on a video item shows the same native video surface already used by the mini player and full player, in a compact band under the title bar, with no fullscreen control. Dismissing Make Clip returns that surface to the full player when it is still underneath, otherwise to the mini player. On the website, Create Clip and Edit Clip teleport the existing video into the form and return it to the floating portal on close.
- Who notices: A listener making or editing a clip, especially on a video episode, and anyone previewing a clip end time on mobile.
- Operator steps: Rebuild the mobile native app after this change so the new `clip` video surface target is in the binary. A Metro reload is not enough.
