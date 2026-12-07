# Request — Person research

## Status

Dropped. [Issue 412](https://github.com/podverse/podverse/issues/412) is closed. Do not implement
this file, do not write plans from it, and do not provision a host.

People, Cast, and Appearances stay on `podcast:person` credits. A title, description, or show
notes do not create an appearance. `distinction_key` stays empty and `summary` stays empty until
a real shared-name collision needs a human decision. That decision is a new issue.

The sections below record the brief that was dropped. They do not authorize work.

## Issue

https://github.com/podverse/podverse/issues/412

Issue 411 is the people directory (Cast, Appearances, the Browse People chip, person pages, and
follows). This request was the research mode. It does not ship.

## Request

People in the directory come from `channel_person` and `item_person`. Those tags do not give a
stable id that separates two people who share a name. The directory therefore uses one row per
standardized name.

The operator also wants a second mode, planned later:

- A research job, with limited access, looks for appearances the tags do not name. The aim is to
  help someone find many appearances by a person, including ones with no person tag, when the job
  is confident the person is actually there.
- The job must not add feeds on its own. New feeds cost storage. A proposed feed goes to
  management (management API and management web) and an administrator approves it before it is
  added. The job records how confident it is that the feed is a real appearance.
- The job can also separate people who have the same name, so each person has their own public id
  and a label that tells them apart.
- A short summary can be stored and shown with the person. It is basic context for who the name
  refers to, in the same minimal style as a descriptor, not a biography.

## Settled with the directory

These are already the schema and product rules. A later plan keeps them.

- The name key is NFKC, trimmed, lowercase, with runs of characters that are not letters or
  numbers folded to one hyphen, hyphens at the ends removed, and the result cut at 255 characters.
  An empty key creates no person. `Dave Jones` and `dave jones` are one person. `Dave Jones` and
  `David Jones` are two people.
- The first raw name is the display name. Later credits for that same name do not replace it.
- The public page is `/person/:id_text`. The name is not the URL.
- The unique key is `(name_key, distinction_key)`. Every row created from a tag has
  `distinction_key` `''`. A split inserts another row with the same name key, a non-empty
  distinction key, and a new `id_text`. The original row keeps its `id_text`.
- `summary` is nullable and stays empty until something writes it. The web person page shows that
  sentence when it has text.
- Role, group, image, and website stay on the credit. The person row's list image is the portrait
  used on the people list and the person page.
- Channel People lists Cast (`channel_person`) and Appearances (distinct item credits on that
  channel, including people who are also in Cast). Item pages list item credits only.
- Following a person sends an item notification when that account turns notifications on for the person. A show notification of the same type takes precedence. Their Shows, on by default, includes episodes of a show that lists the person as a regular.
- People recommendations are derived from show recommendations and credits. They are not this
  research job.
- Add by RSS stays on the device and is not part of the directory.
- Image fallbacks for person pictures stay on issue 411. This request does not cover them.

The directory migration is `0023_person.sql`. As of 1 December 2026 that file is on `develop`.
Alpha and production still depend on deploy. There is no research table, no confidence column,
and no management approval screen for proposed feeds.

`person.summary` is the short person descriptor in the list above. It is not the item Summary
tab. Do not rename the column to avoid that word.

## Defaults from the boundary brief

These apply when this job is planned, unless the Overrides section in
[llm-internal-jobs](../llm-internal-jobs/00-INDEX.md) says otherwise. They do not answer the
product questions below.

- The model has no database login. A worker command inserts proposal rows and nothing else.
- A match on content already stored, a suggested person split, and a suggested descriptor are
  proposals until a publish path runs. That path does not call the model.
- A feed that is not stored yet stays a proposal. The research role cannot insert it.
- The first slice uses title, description, show notes, and person tags already stored. It does
  not call the internet and does not transcribe audio.
- Before an inferred appearance is public, a trial set of episodes with known people is checked
  against the threshold in question 1.

## Still open

These questions closed with the drop. Do not answer them by planning the job.

1. What confidence is high enough for a match on content already stored to show on the person page
   and in channel Appearances, and does that match still wait for an administrator?
2. Which outside sources may the job call, once the later research stage is allowed? The default
   access boundary (what the research role may read and write) is in the
   [job boundary](../llm-internal-jobs/job-boundary/00-BRIEF.md). The sources themselves are
   still unnamed. A feed that is not stored yet always waits for approval.
3. Can the job join different spellings (`Dave Jones` and `David Jones`), or only split one
   standardized name into more than one person?
4. After a summary is written, who can edit or clear it?
5. An approved feed still has to enter through the existing catalog add path. That path is
   unnamed because the job is dropped. There is no side door that inserts a feed.

Hosting was a separate choice on the
[internal model jobs index](../llm-internal-jobs/00-INDEX.md). That choice is dropped with this
request.
