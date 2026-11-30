## Value time-split remote item guids

- Surfaces: parser, orm
- Change: A value time-split that points at another episode stores that episode's guid up to 2083
  characters, the same limit as the episode record. A later parse replaces a shorter guid already
  stored on that split, so lookup can match the episode.
- Who notices: a feed whose value time-split names an episode with a long guid; after the next
  parse, that pointer can resolve to the episode
- Operator steps: none

## Cron jobs wait for the schema migration

- Surfaces: k8s
- Change: Scheduled CronJobs in the cron chart wait for Postgres and for the app migration (workers
  image) or the management migration (management-api session purge) before the task starts. The
  Job's existing deadline ends the wait. Migrations stay manual.
- Who notices: operators during a deploy. A cron run that starts after the new image syncs and
  before the migrate Job no longer fails on a missing column.
- Operator steps: none beyond the existing manual ops-db-migrate-app and ops-db-migrate-management
  Jobs

## Push notifications use a shrunk JPEG

- Surfaces: workers, parser, notifications, web
- Change: New-episode pushes attach a shrunk JPEG, PNG, or GIF, preferring the episode image and
  then the show image. An origin image URL is no longer sent. Web and UnifiedPush use that same
  image as the notification icon, and the app icon when no shrunk image exists. Image shrink no
  longer fails when the origin answers 304, and a missing shrunk row is downloaded again instead of
  being treated as unchanged.
- Who notices: people who get episode notifications on the website and on Android once the workers
  image is deployed, and on iOS after a new app build is installed. The iOS build includes a
  notification extension that downloads the image URL.
- Operator steps: deploy the workers image. The next image-shrink hint or backfill run creates the
  missing shrunk rows. Install a new iOS build so the notification extension is on the device.
  Automatic signing registers `com.podverse.app.next.ImageNotification`. A notification that already
  went out does not update.

## First Subscribe skips the push dialog when this device already allows notifications

- Surfaces: web, mobile
- Change: The first Subscribe on a podcast, artist, or album no longer asks "Enable Push
  Notifications?" when this device already allows notifications. Web treats a granted browser
  permission, or push already enabled on this browser including Unified Push, as allowed. Mobile
  treats granted system permission, or Unified Push registered on the phone, as allowed. The
  subscribe continues, and that answer is remembered on the device. Category push toggles and the
  per-show inbox switch are left as they are. When the browser has already allowed notifications
  but has no push subscription, the website registers that subscription without another browser
  prompt, and does not do that when the account uses Unified Push.
- Who notices: someone who already allowed notifications and then subscribes to a show
- Operator steps: none

## Temporary debug trace on the error log

- Surfaces: mobile
- Change: More › Advanced › Error Log has a Debug Trace switch. Turning it on records sync
  job boundaries, settled API calls (method, path, status, duration), and playback transport
  changes for 5 minutes, then stops. Lines stay until clear, a new recording, sign-out, or a
  custom API address change. The trace is capped at 1000 lines and 512 KB. Query strings and
  URL userinfo are removed before anything is stored. Sharing the trace asks first and says it
  can include feed and media addresses from this phone.
- Who notices: someone who turns the trace on from the error log
- Operator steps: none
