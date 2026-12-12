## iOS push taps open the episode

- Surfaces: mobile, web
- Change: An iOS push tap reads the episode ids from the remote notification payload and opens the podcast, then the episode (or the livestream item). When Android's notification content is missing those ids, the tap reads them from the Firebase message data. A browser notification click on an already-open tab opens that episode or livestream page when the browser cannot navigate the tab itself.
- Who notices: someone who taps a new-episode or livestream notification on iOS, and someone who clicks a browser notification while the site is already open in a browser that cannot navigate the existing tab
- Operator steps: none. Alpha shows the mobile change after a new mobile build that includes this JavaScript is installed.
