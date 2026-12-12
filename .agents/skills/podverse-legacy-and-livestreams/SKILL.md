---
name: podverse-legacy-and-livestreams
description: Read when naming the legacy app, v4, or a livestream. Livestreams are a flag on a feed medium, not a medium of their own.
---

# Legacy app and livestreams

**v4 / OGen / Legacy** is current production: `podverse-api`, `podverse-rn`, and the other v4
checkouts in
[01](/docs/proposals/v4-to-v5-migration/01-legacy-repos-and-reference-setup.md).
**legacy app** (also **podverse-rn**, **v4 mobile**) is the sibling checkout `../podverse-rn`.
**v5 / NextGen** is this monorepo, including `apps/mobile`. See **legacy-app-reference** and
**v4-backend-reference**.

A feed's medium (podcast, music, video, and so on) comes from the feed. Livestreams are a flag
on top of that medium. A feed with live items is not always, or only, a livestream feed.

Live items are item-level (`live_item`). Livestream links choose `/podcast/livestream/` or
`/music/livestream/` by medium.

Do not model livestreams as a medium, a feed type, or an `AddByRSSResourceType` value. Regular
and Add by RSS content follow the same rule.
