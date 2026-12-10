## Slide-up screens show the screen underneath while they move

- Surfaces: mobile
- Change: A slide-up screen (full player, Search, image viewer, notifications inbox, Make Clip,
  player queue, Value for Value, and the v4 continue-migration screen) keeps the screen it covers
  mounted. The card slides in JS over the same 250ms as the video surface. Pulling the card down
  from the header band, or from the full player's title block, shows that screen for the whole
  drag. A card that has finished opening stays flush with the window. Login and Sign up use a
  transparent over-full-screen sheet so the same drag shows the tab shell. Lists and the scrubber
  still do not dismiss the card.
- Who notices: anyone opening or dismissing those screens on iOS or Android
- Operator steps: none
