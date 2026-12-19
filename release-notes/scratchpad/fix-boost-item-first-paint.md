## Boost on item screens and the player as soon as they open

- Surfaces: api, web, mobile
- Change: Item list and detail reads include `can_show_boost_action`, computed from item value rails and the parent channel without shipping recipient rows. The phone stores that flag and paints the episode, track, and player Boost control on the first frame when the item is eligible. Opening Boost still waits for the full item and channel payloads. Add-by-RSS screens reuse the feed already loaded on the device so Boost does not appear after the page. The website player uses the item flag the same way.
- Who notices: Listeners who open an episode or track that accepts Boosts, and listeners who open Boost from the player.
- Operator steps: none
