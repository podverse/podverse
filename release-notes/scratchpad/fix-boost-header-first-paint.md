## Boost header on first paint

- Surfaces: api, web, mobile
- Change: Channel list and detail reads include `can_show_boost_action`, computed from value rails and MetaBoost without shipping recipient rows. The phone stores that flag and paints the channel Boost header on the first frame when the show is eligible. Opening Boost still waits for the full channel payload. The website player Boost control uses the same flag so it can appear before value rows finish loading, then fetches those rows before the Boost form opens.
- Who notices: Listeners who open a podcast, album, or artist that accepts Boosts, and listeners who open Boost from the website player.
- Operator steps: none
