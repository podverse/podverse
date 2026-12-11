## Add to Playlist shows which playlists already contain the item

- Surfaces: api, web, mobile
- Change: Add to Playlist on web and mobile uses the same playlist row as the playlist list (title, item count, description, tags). Opening it asks which of the account's playlists already hold that episode, clip, soundbite, or Add by RSS item, and those rows show a check. Tapping a row adds the item at the top or removes it, and that row's item count changes immediately. A new read, POST /playlist/private/contains, returns only the playlist ids. Playlist create and edit put Sharable Status first, Playlist Type under that, then title, description, and tags. Cancel and Save sit on one row, Cancel on the left. On web, the clip form's Cancel and Submit stay on one row at every width.
- Who notices: anyone adding an episode to a playlist, and anyone creating or editing a playlist or a clip on the web
- Operator steps: none
