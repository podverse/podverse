## Shared gate table lets a free account subscribe

- Surfaces: web, mobile
- Change: Synced channel subscribe, and following a person, a playlist, or another account, are account tier. A signed-in account is allowed with or without a valid membership. Signed out still needs an account. Queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync stay on `queue_history_sync` at membership. Directory Add by RSS stays membership as the client floor. Call sites and the API follow this table in later plans of the same set.
- Who notices: a signed-in person whose Trial or Premium has lapsed, once the later plans ship. Mobile already calls `evaluateFeature('subscribe_sync')` on the podcast, album, artist, and full-player screens, so this table is the answer those screens use. Web subscribe still goes through the API until area E.
- Operator steps: none

## A signed-in account can follow without a membership

- Surfaces: api
- Change: A session can follow a channel (one or many), a person, a playlist, or another account without a valid membership. Unfollow was already allowed. The follow does not create notification rows unless the account still has a valid membership and the notifications capability. Taste seeding still uses the existing listen rule, so a lapsed account does not seed and a Trial or Premium account still does. An API key still requires a valid membership on every route.
- Who notices: a signed-in person whose Trial or Premium has lapsed, when they subscribe or follow.
- Operator steps: none

## Playing a saved queue row stays available after membership ends

- Surfaces: api
- Change: A session can post now-playing for a clip, item, soundbite, or Add by RSS item, and can replay playback events, when that row is already in the queue, even when the membership is no longer valid. A post or replay that would insert a row returns the existing membership-expired 403 and writes nothing: no new row, and no move of another row. A session with a valid membership can still insert through those routes. Switching the active queue stays available. Adding a row through the add routes still requires a valid membership. An API key still requires a valid membership on the whole route.
- Who notices: a signed-in person whose Trial or Premium has ended, when they play or replay a queue or history row the server already has, or when they try to add one through now-playing or replay.
- Operator steps: none

## OPML import follows subscribe and Add by RSS

- Surfaces: api
- Change: A signed-in account can still start an OPML import without a valid membership. Feeds that already match a directory channel are followed. A feed that is not in the catalog is saved as Add by RSS, or sent to the directory-add job, only when that account would be allowed to do the same thing on the matching HTTP route. A feed that is refused is recorded as `failed` on that import. The import request itself still returns.
- Who notices: a signed-in person whose Trial or Premium has lapsed, when they import an OPML file.
- Operator steps: none

## Expired membership reminder returns after a week

- Surfaces: web, mobile
- Change: Dismissing the expired notice on the phone strip, the website toast, or the website banner hides that notice on that device or browser for seven days, then it returns. Dismissing either website notice hides both. Dismissing the expiring-soon notice still lasts for that expiry only.
- Who notices: a signed-in person whose Trial or Premium has expired, after they dismiss the notice.
- Operator steps: none

## Add by RSS rows can remember an account

- Surfaces: mobile
- Change: The phone's Add by RSS table can store which account a feed belongs to, and when this phone last stored a parsed copy of that feed. Existing feeds are unchanged. Signing in and signing out still show the same feeds they show today.
- Who notices: no one from this plan alone. Later plans in this set write the columns.
- Operator steps: none

## The account payload includes the follow cap

- Surfaces: api, mobile
- Change: The signed-in account payload's membership status includes the stored follow cap. Empty storage still means the shared default of 500. A stored -1 still means no cap. The phone can read the value on the next account refresh. Older snapshots that lack the field read as empty storage.
- Who notices: no one until the sign-in offer uses the value. A person whose account has a raised or unlimited follow cap keeps that cap.
- Operator steps: none

## Decided membership and sign-in strings

- Surfaces: web, mobile
- Change: The lapsed comparison table gets column headers Expired membership and Active membership, a More info label, and fourteen row labels. Queue and history show one banner: you can play and remove what is already there, and adding resumes when you renew Premium. The lapsed dialog stays "Your membership has expired." The never-member dialog says this feature needs a membership. History gains Remove from History. The phone sign-in offer gets its titles, Clear, Select, the remaining counter, Add, and the load error. Log in to use this feature stays the sign-in sentence, with no membership wording. Boosting is not in this set.
- Who notices: a signed-in person whose Trial or Premium has expired, on the renew banner, the comparison table, and queue or history; a signed-in person with no membership who taps a membership-only action; a person removing a history row; a person signing in on the phone when the phone has local subscriptions or signed-out feeds to offer.
- Operator steps: none

## Lapsed membership comparison

- Surfaces: web, mobile
- Change: After a membership expires, More info on the in-app renew banner opens a table with columns Expired membership and Active membership. The website page is /membership/lapsed. Only an expired account sees the table. Anyone else is sent to /membership. The public free-versus-premium table is unchanged. The expiring-soon notice does not link here.
- Who notices: a signed-in person whose Trial or Premium has expired.
- Operator steps: none

## A free account keeps the on-device resume at sign-in

- Surfaces: mobile
- Change: Signing in to an account that cannot sync the queue leaves the on-device resume in place, and the mini player is not replaced by the account queue. An account that can sync the queue still drops that resume and uses the account queue.
- Who notices: someone who was listening signed out, then signs in to an account whose Trial or Premium has ended.
- Operator steps: none

## Playlist follow works without a membership

- Surfaces: mobile
- Change: On a playlist page, follow works for a signed-in free account. Edit and reorder still ask for a membership. Removing an item from the playlist stays available.
- Who notices: a signed-in person whose Trial or Premium has ended, on a playlist they do not own, and on a playlist they own when they tap Edit or Reorder.
- Operator steps: none

## Membership dialog on a tapped action

- Surfaces: web
- Change: Tapping a membership-only action while signed in opens the existing login-required modal. A lapsed Trial or Premium account gets one dialog, with the extend label, and that button goes to the renew page. An account that is signed in and is not a member and is not expired gets the premium-required dialog, with the upgrade label, and that button goes to the membership page. Signed out still gets the login dialog the call site already opens. Follow-limit and Add by RSS feed-limit dialogs stay as they are.
- Who notices: a signed-in person whose Trial or Premium has lapsed, or a signed-in account with no membership, when they tap a membership-only action.
- Operator steps: none

## Free account Add by RSS stays on the phone

- Surfaces: mobile
- Change: A signed-in account whose Trial or Premium has lapsed can add and refresh Add by RSS on the phone. There is no feed limit and no server parse. Those feeds stay on the phone. They are hidden after sign-out and show again when that same account signs in. Feeds followed while signed out stay hidden while an account is signed in. Feeds saved while the account had a valid membership stay visible and refresh on the phone. They are not turned into phone-only feeds.
- Who notices: a person using the phone with a free account, or with a lapsed Trial or Premium.
- Operator steps: none

## A free account can subscribe on the phone

- Surfaces: mobile
- Change: On a podcast, album, artist, and the full player, a signed-in account can subscribe and that follow syncs, with or without a valid membership. Signed out still subscribes only on the phone. Unsubscribe stays available in every state.
- Who notices: a signed-in person whose Trial or Premium has ended, when they subscribe to a podcast, album, or artist, including from the full player.
- Operator steps: none

## Following a person works without a membership

- Surfaces: mobile
- Change: On a person's page, follow works for a signed-in free account. Signed out still has to sign in. Unfollow stays available. Playlist follow is already specified elsewhere. A profile page on the phone has no follow control.
- Who notices: a signed-in person whose Trial or Premium has ended, when they follow someone from that person's page.
- Operator steps: none

## Playing on the website does not add a queue row after membership ends

- Surfaces: web
- Change: Playback for a signed-in account that cannot sync the queue stays in the browser when that episode, clip, soundbite, or Add by RSS item is not already a queue or history row. Playing a row the server already has still updates that row. Finishing or skipping does not call the add-to-history routes. A membership refusal on a now-playing post does not stop the audio and does not open a dialog. A member still writes the queue the way they do today.
- Who notices: a signed-in person whose Trial or Premium has ended, when they play something on the website.
- Operator steps: none

## Playing on a free account does not add a queue row

- Surfaces: mobile
- Change: Playback on a free account stays on the phone and does not add a queue or history row. Playing a row the server already has still updates that row. A membership refusal drops the queued playback write and does not stop the audio.
- Who notices: a signed-in person whose Trial or Premium has ended, while they play.
- Operator steps: none

## API key create uses the shared membership dialog

- Surfaces: web
- Change: Create API Key for an account that never had a membership opens the same premium-required dialog as other membership actions, and the button goes to the membership page. It no longer uses the API-key-only title. List and revoke stay available. An expired membership still sees the shared expired dialog from the gate plan.
- Who notices: a signed-in person with no membership, on Settings → Developer, when they tap Create API Key.
- Operator steps: none

## Phone-only Add by RSS passwords stay on the phone

- Surfaces: mobile
- Change: The username and password for a feed a free or lapsed account keeps on the phone stay in secure storage, keyed to that account. They are still there after sign-out, and that account can use them the next time it signs in on this phone. Passwords for feeds the account follows on the server still end at sign-out. Switching the API host still removes every account password, including the phone-only ones.
- Who notices: a person who saved a password on a phone-only Add by RSS feed, then signed out and signed back in with the same account.
- Operator steps: none

## Renewed membership does not upload phone-only feeds

- Surfaces: mobile
- Change: When a membership is valid again, feeds the phone kept for that account stay on the phone and are not uploaded. A feed saved during the membership keeps the copy this phone parsed until a server refresh is newer than that copy.
- Who notices: a person whose membership lapsed, who added or refreshed Add by RSS on the phone, and whose membership is valid again.
- Operator steps: none

## OPML on a free account stores the other feeds on the phone

- Surfaces: mobile
- Change: An OPML import while the account cannot save Add by RSS on the server still follows directory podcasts. Feeds the server records as failed are parsed on the phone and kept there. The import still asks the person to sign in when they are signed out.
- Who notices: a person with a free or lapsed account who imports an OPML file on the phone.
- Operator steps: none

## Membership tap dialog matches the two actions

- Surfaces: mobile
- Change: Tapping a membership-only action while signed in opens the existing confirm dialog. A lapsed Trial or Premium account gets one dialog, with the extend label, and that button opens Extend Membership. An account that is signed in and is not a member and is not expired gets the premium-required dialog, with the upgrade label, and that button opens the Membership screen. A Trial member refused while adding a feed to the public directory still sees the directory sentence, with the upgrade label, and that button opens the Membership screen. Signed out still gets Login.
- Who notices: a signed-in person whose Trial or Premium has ended, or a signed-in account with no membership, when they tap a membership-only action. A Trial member who taps add on a public-directory feed preview.
- Operator steps: none

## Queue and history stay open after membership ends

- Surfaces: mobile
- Change: A signed-in free account can open queue and history, see a banner at the top, and play or remove rows the server already has. Adding, reordering, and mark as played still ask for a membership. The sentence on the banner is filled by a later plan.
- Who notices: a signed-in person whose Trial or Premium has ended, when they open queue or history.
- Operator steps: none

## Website Add by RSS stays readable after membership ends

- Surfaces: web
- Change: A signed-in account without a valid membership still sees Add by RSS feeds already on the account. Opening a feed list, a feed page, or playback does not start a server parse. Adding a feed and refreshing feeds open the membership dialog and do not start a server parse. The background refresh syncs the list and does not parse.
- Who notices: a signed-in person whose Trial or Premium has lapsed, on the website's Add by RSS pages.
- Operator steps: none

## Playlist create and add still ask for a membership

- Surfaces: mobile
- Change: Creating a playlist, editing one, and adding an item stop on tap when the signed-in account has no valid membership, before the request. Removing an item and deleting a playlist stay available. There is no like control on the phone.
- Who notices: a signed-in person whose Trial or Premium has ended, when they tap create or add on a playlist.
- Operator steps: none

## Clip edit still asks for a membership

- Surfaces: mobile
- Change: Edit on a clip, and Save on Make Clip, stop on tap when the signed-in account has no valid membership. Delete stays available. The full-player create control already asks for a membership.
- Who notices: a signed-in person whose Trial or Premium has ended, when they tap edit on a clip they own or Save on Make Clip.
- Operator steps: none

## Notification switches keep the membership check

- Surfaces: mobile
- Change: Turning channel notifications on or off, changing a channel type, turning a person on, and changing a person's shows still ask for a membership when the account is known and the membership is not valid. Turning a person off still does not. While the account snapshot is still loading, those switches do not open a sign-in dialog. The Home bell is unchanged.
- Who notices: no one in ordinary use. A channel notification switch no longer opens a sign-in dialog during the moment after sign-in before the account snapshot arrives.
- Operator steps: none

## Album and artist auto-download asks for a membership first

- Surfaces: mobile
- Change: On album and artist settings, a signed-in account with no valid membership gets the membership dialog when they tap auto-download. A Trial or Premium member still gets the not-available-yet dialog. Podcast settings and the Downloads settings toggles already ask for a membership before they write.
- Who notices: a signed-in person whose Trial or Premium has ended, on an album or artist settings screen, when they tap auto-download.
- Operator steps: none

## Signing in can add this phone's subscriptions

- Surfaces: mobile
- Change: Signing into an existing account asks which of this phone's subscriptions to add, within the account's follow cap, and, when the account can save Add by RSS on the server, which signed-out feeds to add, within that feed cap. A lapsed account is not asked about feeds. Feeds they do not add stay on the phone and stay hidden while signed in. Subscriptions they do not add are not added, and the account's list replaces the phone's directory list after they finish. Creating an account still uploads every local directory subscription and does not ask.
- Who notices: someone who subscribed or added feeds while signed out, then signs into an account they already have.
- Operator steps: none

## The player queue icon opens for a free account

- Surfaces: mobile
- Change: The queue icon on the full player opens the queue for any signed-in account. Mark as played on that screen still asks for a membership. Signed out, the icon still asks the person to sign in.
- Who notices: a signed-in person whose Trial or Premium has ended, when they tap the queue icon on the full player.
- Operator steps: none

## Queue and history stay open on the website after membership ends

- Surfaces: web
- Change: A signed-in account without a valid membership still opens queue and history, sees a warning banner at the top of both pages, and can play or remove rows the server already has. Dragging to reorder opens the membership dialog and leaves the list where it was. Signed out still sees the login fill. The sentence on the banner is filled by a later plan.
- Who notices: a signed-in person whose Trial or Premium has ended, when they open queue or history on the website.
- Operator steps: none

## Adding to the queue asks for a membership

- Surfaces: web
- Change: Queue Next, Queue Last, and Mark as Played open the membership dialog for a signed-in account that cannot sync the queue, and they do not send the add. A lapsed Trial or Premium account gets the extend dialog. An account that is signed in and is not a member and is not expired gets the premium-required dialog. A member still sends the add. Signed out still gets the login dialog the row already opens.
- Who notices: a signed-in person whose Trial or Premium has ended, or a signed-in account with no membership, when they tap add to queue or mark as played on the website.
- Operator steps: none
