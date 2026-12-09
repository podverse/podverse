# Alpha simulated listeners

Twenty signed-in Alpha accounts that behave like ordinary listeners, so show
recommendations can form from overlapping taste. One Grok bot runs a fixed script
once a day and writes a short summary. The script decides the HTTP calls. The model
does not invent them.

The accounts are Premium, not trial. Alpha popularity counts their listens. They do
not buy anything, send value, or open notification screens.

## What each account does

Profiles live in [tools/alpha-sim-users/profiles.json](/tools/alpha-sim-users/profiles.json).
The slug is the username. The email is `alpha-sim-<slug>@example.com`. `example.com`
does not deliver mail. The seed marks the address verified.

The 20 accounts follow partial, overlapping groups from one reviewed pool of 108
shows. The daily run does not choose new shows. The pool is the `groups` lists in
the profiles file. Each show has a title, a Podcast Index id, an https feed URL,
and a kind: `podcast`, `album`, or `artist`.

| Group               | Shows | Who follows it |
| ------------------- | ----- | -------------- |
| Podcasting          | 17    | five accounts  |
| Comedy              | 19    | five accounts  |
| Interviews          | 19    | five accounts  |
| Tech                | 17    | five accounts  |
| History and science | 21    | five accounts  |
| Music               | 15    | five accounts  |

Music is ten album feeds and five artist feeds. The circle alternates so every
stretch of three shows includes an album and an artist. Three accounts follow only
that group, with a 60 second listen cap, so album and artist recommendations have
listeners too. The other 17 accounts use the podcast queue. Ten of those sit in
two groups. A group needs five members before every pair of its shows can be held
by at least three accounts while every member is still missing shows. Six bridges
cannot fill six groups, so this assignment uses ten.

Each account follows every show in its group except a short arc. The arcs in a
group partition the circle. Every pair of shows is held by at least three
accounts, and each account is missing at least three shows its neighbors hold. A
podcast account is missing at least five podcast shows. `epochDate` is
`2026-11-23`. That ISO week follows the whole assignment. Each later ISO week
slides every arc in a group forward by one show, in that fixed order: one show
rotates out and one rotates in. An account in two groups changes one show in each
group. The runner unfollows the pool show that left the assignment and follows the
show that entered it. A channel added through directory add is outside the pool,
so that follow stays.

Podfather Daily also follows the person Adam Curry. The runner loads a stored
channel with `GET /channel/podcast-index/:id`. When that channel is not stored,
it requests the feed once with `POST /mq/rss/add/on-demand` and reports the show
as waiting. A later day follows and listens after the parser stores the channel.
One successful follow does not skip the shows that were missed. A failed add is
not recorded, so a later day can try again.

`weekdays` is a list of UTC days, Sunday = 0. An account with `"active": false` is
seeded and then rests every day. Commute Brief is active on weekdays. `listenCount`
is 1, 2, or 3 short counted listens. Podcast listens are capped at 300 seconds, or
half the episode when that is shorter. Music is capped at 60 seconds. The runner
does not download the episode file. Its `User-Agent` is `PodverseAlphaSim/1.0 (bot)`
and the mobile device label is `Podverse Alpha Sim`.

On an active day the runner browses, drops a rotated-out pool show when the state
still has it, follows assignment shows that are not followed yet, follows Adam
Curry when the profile names him (once), and keeps one private playlist. It posts
the day's listens, including one album listen when an account follows albums. It
adds the item to the queue and the playlist only when the show kind matches the
account medium. Taste Profile is already accepted at seed time. Clip Saver also
saves one private clip on Monday and Thursday. Nothing in the runner calls
notification, billing, boost, purchase, or personal Add by RSS routes.

## When recommendations show up

Run the bot during the UTC afternoon or evening. The recommendations job
`worker-stats-recommendations-refresh` runs at 02:15 UTC and rebuilds similarity
from Taste Profile weights. Discoveries stay empty until that job has run after the
listens. A same-evening look at recommendations is too early. The morning after is
the first useful check.

## Seed the accounts

Do this after the Alpha workers image includes `alphaSimUsersSeed`. That image is
published with the workers image on the staging publish, then pinned for Alpha the
usual way. If the job logs an unknown command, the image is older than this change.

Choose one password and keep it out of git and out of shell history. It must be at
least 8 characters and include one character that is not a lowercase letter. The
same value goes in the Job secret and, later, on the Grok bot secret card.

In **Root**, from the repo root, run the script. It asks for the password twice,
does not echo it, and does not take it as an argument. A secret that already
exists is updated. Store the value in a password manager so you can enter it on
the Grok card later.

```bash
bash tools/alpha-sim-users/create-password-secret.sh
```

Copy the current `TERMS_OF_SERVICE_VERSION` and `TASTE_PROFILE_AGREEMENT_VERSION`
from `k.podcastdj.com` `apps/podverse-alpha/api/source/api.env`. Workers do not have
those keys. If the Job uses a different string than the API, Taste Profile Yes is
stored against the wrong agreement and the listens do not update taste.

In **Root**, print the workers image the recommendations cron is already running:

```bash
kubectl -n podverse-alpha get cronjob worker-stats-recommendations-refresh -o jsonpath='{.spec.jobTemplate.spec.template.spec.containers[0].image}'
```

Edit [tools/alpha-sim-users/seed-job.example.yaml](/tools/alpha-sim-users/seed-job.example.yaml)
and replace the three `REPLACE_WITH_*` values: the image, and the two version
strings. Leave the password as a secret key. Do not add this Job to the Alpha
kustomization. Applying it starts the seed once.

For a preview that reads the database and writes nothing, add `--dry-run` as a
fourth `command` entry, apply, read the logs, delete the Job, then remove
`--dry-run` and apply again. A Job's spec does not change in place.

```bash
kubectl apply -f tools/alpha-sim-users/seed-job.example.yaml
kubectl -n podverse-alpha logs job/alpha-sim-users-seed
```

Expect one line per account: `action=create` or `action=refresh`, and `grant=yes`
on the first run. The password is not in the log. A failed account fails the Job.
Fix the cause and run again. Delete the finished Job before the next apply:

```bash
kubectl -n podverse-alpha delete job alpha-sim-users-seed
```

A later run refreshes the password hash, display name, verified flag, terms, and
Taste Profile Yes if it is missing. It writes a new Premium end, 365 days from that
run, only when the current end is inside 60 days. It does not remove follows or
taste. Notifications stay off (`allow_notifications` false). Signup still inserts
the short trial; the seed's next step replaces it with Premium.

## Put the runner on its own bot

Create a bot named `Podverse alpha sim`. Do not add this routine to `Podverse alpha triage`.
Grok Bot runs every bot on one Cursor account on one cloud computer, so keep this
job's files under `/workspace/alpha-sim/` and do not read the triage bot's directory. Do
not give this bot a database URL, a management token, or any secret except
`ALPHA_SIM_PASSWORD`.

After this change is on `develop`, the three files to place in `/workspace/alpha-sim/`
are:

- `tools/alpha-sim-users/planner.mjs`
- `tools/alpha-sim-users/run-day.mjs`
- `tools/alpha-sim-users/profiles.json`

Send the bot this. It downloads the files and does not print them.

```text
Create /workspace/alpha-sim. Download these three files into that directory. Do not print their contents. Reply with each path, its byte size, and the output of node --version.
https://raw.githubusercontent.com/podverse/podverse/develop/tools/alpha-sim-users/planner.mjs
https://raw.githubusercontent.com/podverse/podverse/develop/tools/alpha-sim-users/run-day.mjs
https://raw.githubusercontent.com/podverse/podverse/develop/tools/alpha-sim-users/profiles.json
```

If the download is rejected, copy those three files from a local checkout of
`develop` into that directory. `node` must be on the bot's PATH (Node 20 or newer).

The daily routine does not download these files again. When a reviewed change is
on `develop`, send a one-time prompt to replace the three files and leave
`/workspace/alpha-sim/state.json` in place. Do not add that download to the
schedule. A pause or a directory-add edit on the bot is kept until you send that
prompt on purpose.

Add the password the same way the alert-triage walkthrough adds a secret: ask for a
secure secret card, and do not paste the password in chat.

```text
Show a secure secret card for an environment variable named ALPHA_SIM_PASSWORD. Do not ask me to type the value in the chat.
```

Enter the same password the seed Job used. Then confirm the shell can see it
without revealing it.

```text
Run node -e "process.stdout.write(process.env.ALPHA_SIM_PASSWORD ? 'present' : 'missing')" and reply with that word only. Do not print the secret.
```

The reply should be `present`. If it is `missing`, use the same secret-card check
described in the alert-triage walkthrough before scheduling the routine.

Ask for a dry run next. It prints the day's plan and does not sign in.

```text
Run node /workspace/alpha-sim/run-day.mjs --dry-run
Reply with the JSON only. Do not change any file.
```

You should see 20 accounts, with `rest` on anyone whose UTC weekday is not in their
mask. Then create the daily routine. If the product asks for a cron expression, use
`0 16 * * *` (16:00 UTC), which is before the 02:15 UTC recommendations job.

```text
Create a routine named alpha-sim-day. Schedule it once a day at 16:00 UTC.
The routine does only this:
1. Run node /workspace/alpha-sim/run-day.mjs
2. Read its stdout. Do not call the Podverse API yourself. Do not download or replace the scripts or profiles. Do not edit the scripts, profiles, or /workspace/alpha-sim/state.json. Do not print ALPHA_SIM_PASSWORD or the state file.
3. Reply with a short summary. One line per account, including accounts that rested or already finished today. Use the slug and the status from stdout. If a result says miss, error, or waiting, quote that show or message. Waiting means the feed was requested and is not stored yet. Do not add listens or follows the script did not report.
```

When the bot is already running and these files have changed on `develop`, follow
[alpha-sim-bot-update.md](alpha-sim-bot-update.md). That update does not wait on an
Alpha image publish. The runner is the files on the bot.

The state file is created on the first real run. It holds refresh tokens, playlist
ids, and which accounts already ran today. A second run the same UTC day prints
`done` for those accounts and does not listen again. Leave the file on the bot
computer. It is gitignored as `tools/alpha-sim-users/state.json` if a copy lands in
a checkout.

## Directory adds

Feed Spec Nerd, Guest Hopper, and Namespace Fan each have a `directoryAdd` object
with an empty URL. The planner skips those until you set `url` to an RSS feed and
`podcastIndexId` to that feed's Podcast Index id (an integer of 1 or more).
`relatedShowTitle` should be a show that account follows in the starting week. The
runner then calls
`POST /mq/rss/add/on-demand` once. The whole set adds at most one feed per ISO
week, and each account adds at most one feed ever. On a later day, if that Podcast
Index id is a channel, the same account follows it and records one listen.

Update the bot's copy of `profiles.json` when you fill a candidate. If Alpha's
catalog allowlist refuses on-request adds, the log says the add failed and the
script does not record it, so a later day can try a feed the catalog accepts.

## Quiet an account

Set `"active": false` on that account in the bot's `profiles.json`. The seed does
not have to be repeated. Change the copy in git as well when the pause should
outlive the bot's file. Run the seed Job again to change the password. The Premium
end moves only when it is already inside 60 days. An earlier run still refreshes
the password and leaves that end date alone.

## Check the planner locally

In **Root**, from the repo root:

```bash
node --test tools/alpha-sim-users/planner.test.mjs
```
