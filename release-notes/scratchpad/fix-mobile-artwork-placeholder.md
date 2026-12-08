## Artwork placeholder only after every image fails

- Surfaces: mobile
- Change: Artwork slots stay blank while an image URL is loading or the screen may still learn
  one. A file that has loaded stays up until a later file loads. The headphone placeholder shows
  only when the screen is finished looking and has no image, or after every URL has failed.
  Episode, track, Add by RSS, and channel headers try the image already shown on the previous
  screen first, then a larger file, and swap only after that larger file loads. The player walks
  chapter, episode, and show images without the placeholder between failures. The full-screen
  viewer stays blank while its image loads and shows the placeholder only if that image fails.
- Who notices: people moving between podcast, episode, track, and player screens, and anyone
  opening a full-screen image
- Operator steps: none
