## Plain text keeps punctuation next to the word

- Surfaces: helpers, web
- Change: When a closing inline tag sits directly against punctuation, plain text does not keep a space where that tag was. A space written in the text stays. A sentence that ends in bold reads `more.` in SEO text and other plain-text uses.
- Who notices: people reading search snippets and other plain-text descriptions
- Operator steps: none

## Second factor login can store its challenge

- Surfaces: api, management-api
- Change: The second-factor Valkey client connects before the first read or write. A password
  login that must set up or ask for a second factor no longer fails because that client was
  created and never opened.
- Who notices: accounts and admins whose second factor is required or already confirmed
- Operator steps: none

## Queue history limit notice can be dismissed

- Surfaces: api
- Change: Acknowledging the current queue history cap returns success. The row was updated, and
  the response now reads that update instead of treating it as a cap mismatch.
- Who notices: listeners dismissing the queue history limit notice

## Player play control shows a spinner until audio starts

- Surfaces: web, mobile
- Change: The mini player, full player, and web player bar and modal show a spinner while a play
  request has not produced audio. A livestream that must reconnect or seek to the live edge spins
  immediately. A resume that can stay in place, and a file already playable or on disk, shows pause
  immediately and spins only if audio has not started after 200ms. A stall after audio has started
  does not change the control. List and detail play buttons stay play/pause. Pressing the control
  while it is spinning pauses.
- Who notices: listeners who press play on a livestream or a file that is not already buffered

## Livestreams do not offer clips

- Surfaces: mobile, web
- Change: The mobile full player omits the Clips chip and the create-clip control while a
  directory or Add by RSS livestream is playing. Opening a directory livestream on mobile omits
  the Clips chip. The website player hides the create-clip control when the playing item is a
  live item. A regular episode still offers clips.
- Who notices: someone playing or opening a livestream
- Operator steps: none
