## Resume where playback left off

- Surfaces: mobile, web, api
- Change: Playing an episode again starts where the playhead was when you last left it, including when you leave by playing something else. The newest listen wins on the phone and the server, so scrubbing back is remembered. A finished episode stays completed, shows 0:00 left, and resumes at the end of the file instead of the beginning. The list progress bar stays when that saved time is past the start. On iOS and Android the player stays silent until the playhead is at the resume position, so the opening of the file is not audible.
- Who notices: listeners on the phone, and listeners on the website the next time an episode resumes
- Operator steps: a phone build is required before the native player change is on a device (`npm run mobile:ios` / `npm run mobile:android`)
