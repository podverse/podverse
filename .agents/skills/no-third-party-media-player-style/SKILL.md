---
name: no-third-party-media-player-style
description: Read when writing playback UI or comments. Do not describe a design as in the style of another media player.
---

# No third-party media-player style

Committed files describe the behavior. They do not say a design is "in the style of", "like",
or "similar to" another media player.

Do not write a `<product>-style` handoff, player chrome, or queue. Name the behavior in
Podverse terms: exclusive active-device handoff (opening device 2 pauses device 1), or a
first-class media-app contract (background audio and car menus from a long-lived native
service).

Protocol and platform names that are the subject stay: RSS `itunes:*` tags, CarPlay, Android
Auto, Apple as a platform vendor. Generated or ingested feed text that mentions another app
is out of scope.
