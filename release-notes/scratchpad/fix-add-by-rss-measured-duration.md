## Add by RSS rows show the measured length after playback

- Surfaces: web, mobile
- Change: History, Queue, and Playlist labels keep the Add by RSS feed duration until playback has stored a measured length greater than 0. After that, the label uses the measured length. A queue or history row reads it from the queue resource. A playlist row, and a mobile playback-target row that is not a queue resource, read it from the abridged Add by RSS entry for that hash. A measured length of 0 stays unknown and the feed duration remains. When both are missing, the label is hidden. Website Add by RSS now-playing and history writes send the player duration only when it is a finite number greater than 0.
- Who notices: people looking at Add by RSS episodes in History, Queues, and Playlists on the website and in the mobile app, after they have played the file
- Operator steps: none
