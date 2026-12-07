# Update the alpha sim bot

Use this when runner files on `develop` have changed and the bot named `Podverse alpha sim`
is already running. Merging the pull request into `develop` is the release. Do not wait
for an Alpha image pin or a workers deploy. The daily script is the copy under
`/workspace/alpha-sim/` on the bot, and the API routes it calls are already on Alpha.

The on-demand parser on Alpha has to be running. A show that stays `waiting` for more
than one daily run means that feed was requested and has not been stored yet.

## Replace the runner files

Send this to `Podverse alpha sim`. It replaces the three files and leaves
`/workspace/alpha-sim/state.json` in place. Do not add it to the schedule.

```text
Create /workspace/alpha-sim if it is missing. Replace these three files in that directory. Leave /workspace/alpha-sim/state.json in place. Do not print their contents. Reply with each path and its byte size.
https://raw.githubusercontent.com/podverse/podverse/develop/tools/alpha-sim-users/planner.mjs
https://raw.githubusercontent.com/podverse/podverse/develop/tools/alpha-sim-users/run-day.mjs
https://raw.githubusercontent.com/podverse/podverse/develop/tools/alpha-sim-users/profiles.json
```

If the download is rejected, copy those three files from a local checkout of `develop`
into that directory.

## Quote waiting in the daily summary

The routine stays `alpha-sim-day` at 16:00 UTC (`0 16 * * *`). Edit only the summary
step so a queued feed is not reported as a miss.

```text
Update the alpha-sim-day routine. Change only the summary step. The schedule and the other steps stay the same.
Reply with a short summary. One line per account, including accounts that rested or already finished today. Use the slug and the status from stdout. If a result says miss, error, or waiting, quote that show or message. Waiting means the feed was requested and is not stored yet. Do not add listens or follows the script did not report.
```

## Run once after the file replace

This enqueues feeds that are not stored yet, and it follows and listens to shows that
already are. Stored shows today are No Agenda Show and Podcasting 2.0. The other
profile shows should say waiting on this run, then follow and listen on a later run
after the parser stores them. Commute Brief stays inactive.

```text
Run node /workspace/alpha-sim/run-day.mjs
Reply with the summary the daily routine would post. Do not change the routine, the scripts, the profiles, or /workspace/alpha-sim/state.json. Do not print ALPHA_SIM_PASSWORD or the state file.
```

Accounts whose UTC weekday is not in their mask reply `rest`. Active accounts name
the shows they followed or listened to. A line that says waiting names the feed that
was requested.

If that UTC day already finished, the script prints `done` for those accounts and
does not request feeds. Run this before the routine has completed the day, or leave
the one-time run out and let the next 16:00 UTC routine do it.

## Check recommendations the next morning

`worker-stats-recommendations-refresh` runs at 02:15 UTC. Discoveries stay empty
until that job has run after real listens. The morning after a day of listens is the
first useful check. A same-evening look is too early.

## Choose a feed for Commute Brief

Commute Brief does nothing until its show is a real feed. Podcast Index search does
not return The Daily from The New York Times for the titles that were tried. When
you have a feed URL and its Podcast Index id, put that show on the account, set
`"active": true`, and send the file-replace prompt again. Leave the state file in
place.
