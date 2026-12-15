# Update the alpha listener runner

Use this when runner files on `develop` have changed and the daily job is
already running. Merging the pull request into `develop` is the release. Do not
wait for an Alpha image pin or a workers deploy. The daily script is the copy
on the computer that runs Hermes, and the API routes it calls are already on
Alpha.

The on-demand parser on Alpha has to be running. A show that stays `waiting`
for more than one daily run means that feed was requested and has not been
stored yet.

## Replace the runner files

Copy these three files from `develop` into the job directory. Leave `state.json`
in place. Do not add the copy to the schedule.

- `tools/alpha-sim-users/planner.mjs`
- `tools/alpha-sim-users/run-day.mjs`
- `tools/alpha-sim-users/profiles.json`

The schedule stays `alpha-sim-day` at 16:00 UTC (`0 16 * * *`). The run is
`node run-day.mjs`. The room message is the summary in
[podverse/bots](https://github.com/podverse/bots/blob/main/docs/user-testing.md).
If a result says miss, error, or waiting, quote that show or message. Waiting
means the feed was requested and is not stored yet. Do not add listens or
follows the script did not report.

## Run once after the file replace

This enqueues feeds that are not stored yet, and it follows and listens to that
week's assignment. A show that is not stored yet says waiting, then follows and
listens on a later run after the parser stores it. Commute Brief is active on
weekdays.

Run `node run-day.mjs` in the job directory. Do not change the schedule, the
scripts, the profiles, or `state.json` as part of that run. Do not print
`ALPHA_SIM_PASSWORD` or the state file.

Accounts whose UTC weekday is not in their mask reply `rest`. Active accounts
name the shows they followed or listened to. A line that says waiting names the
feed that was requested.

If that UTC day already finished, the script prints `done` for those accounts
and does not request feeds. Run this before the job has completed the day, or
leave the one-time run out and let the next 16:00 UTC run do it.

## Check recommendations the next morning

`worker-stats-recommendations-refresh` runs at 02:15 UTC. Discoveries stay empty
until that job has run after real listens. The morning after a day of listens is
the first useful check. A same-evening look is too early.

## Directory-add candidates

Feed Spec Nerd, Guest Hopper, and Namespace Fan keep an empty `directoryAdd` until
you set a feed URL and Podcast Index id. That edit is on the job's `profiles.json`,
and in git when it should outlive that copy. Leave the state file in place.
Commute Brief already follows its interviews and tech shows.
