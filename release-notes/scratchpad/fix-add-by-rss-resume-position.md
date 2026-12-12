## Add by RSS keeps its place after another episode starts

- Surfaces: mobile, web, api
- Change: Playing an Add by RSS episode resumes from the account queue row (the same saved position catalog episodes use) instead of the feed row's playback text, which was 0. The previous episode's progress bar stays after another episode starts, unless the listen was finished. A late progress tick cannot take now-playing away from a newer episode, which was tripping the now-playing timestamp check on queue nVCyIvUEJM.
- Who notices: signed-in listeners of Add by RSS feeds on the phone and the website
- Operator steps: none
