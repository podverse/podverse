## Player play control shows a spinner until audio starts

- Surfaces: web, mobile
- Change: The mini player, full player, and web player bar and modal show a spinner while a play
  request has not produced audio. A livestream that must reconnect or seek to the live edge spins
  immediately. A resume that can stay in place, and a file already playable or on disk, shows pause
  immediately and spins only if audio has not started after 200ms. A stall after audio has started
  does not change the control. List and detail play buttons stay play/pause. Pressing the control
  while it is spinning pauses.
- Who notices: listeners who press play on a livestream or a file that is not already buffered
- Operator steps: none
