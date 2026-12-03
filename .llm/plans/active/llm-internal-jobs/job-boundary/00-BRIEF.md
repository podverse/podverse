# Internal model job boundary

Briefing only. Parent: [../00-INDEX.md](../00-INDEX.md).

Recorded 1 December 2026. Do not implement from this file. The first job that must follow it
is person research ([issue 412](https://github.com/podverse/podverse/issues/412)).

## Purpose

Keep every internal model job inside a finite allowlist. The model judges text. Application
code decides what may be written. A later job reuses this shape instead of adding a new agent
stack.

## Default shape

A command in `apps/workers`, deployed with the other background jobs.

1. The command reads the rows it needs with a database role that exists only for that command.
2. It sends the text to the model as quoted data and asks for JSON only.
3. It parses the JSON with a schema. Invalid output is discarded. The process does not execute
   model text, does not interpolate it into SQL, and does not fetch a URL the model produced.
4. The only write on this path is an insert or update on that job's proposal table. The row
   stores the judgment, a confidence value, a short evidence span, the prompt version, the
   schema version, the model name, and an input hash so a rerun does not duplicate work.
5. A different code path publishes a proposal. For person research that path is a management
   action on the existing admin session. The model is not called there.

The research role:

- `SELECT` on the catalog columns that job needs.
- `INSERT` and `UPDATE` only on its proposal tables.
- No `DELETE`.
- No access to accounts, credentials, billing, or listener-identity tables.
- A statement timeout.

`podverse_app_read_write` is the normal application role. Workers use it today for ordinary
CRUD. The research command does not. Publishing a proposal may use the management API or
`podverse_app_read_write`, and only after the publish path runs. That path still cannot insert
a feed by a side door. An approved feed enters through the catalog-add path named when issue
412 is planned.

Logs store proposal ids and token counts. The provider key stays in env, with the other worker
secrets. Show notes and the key stay out of logs.

Each job has a monthly spend stop in the worker. When the stop is hit, the command exits
without further model calls.

Do not start these jobs with a tool-calling framework or a mesh of model services. Add a shared
helper when a second job exists. Until then the client lives in the worker command.

## Later research stage

Outbound lookup stays off until a plan names the hosts and a monthly cap.

When it is added, it is another step in the same command. The worker sends a query string to
an allowlisted search host and passes the returned text back to the model. The model does not
receive a general fetch tool. A URL the model invents is not requested.

Scraping and audio transcription are separate later plans. They are not implied by turning
the research stage on.

Two model services that message each other are a later option only if a measured job shows
that one command with two steps costs more or hides the allowlist. The efficient default is
one command, local text first, and a metered lookup only for rows that stay ambiguous.

## Host, undecided

The operator has not chosen. Named options:

| Option | What it would run | Notes from 1 December 2026 |
| --- | --- | --- |
| DigitalOcean droplet | Inference only. The worker stays in the existing deploy and calls it. The droplet has no database login. | Basic droplets on the DigitalOcean price page that day: 8 GiB about $48 a month, 16 GiB about $96 a month. A memory-optimized 16 GiB droplet was about $84 a month. An 8B model at 4-bit sizes was described as wanting about 16 GiB for CPU inference. That monthly cost is above the about-$20 target. Re-read https://www.digitalocean.com/pricing/droplets before choosing. |
| Mac Mini | Inference only, same split. Private network path. The inference port is not open to the internet. | One-time purchase plus power. The monthly target does not include the purchase. The exact machine was not named. A later pass prices the machine the operator would buy and checks that the chosen model fits its memory. |
| Hosted model API | No new machine. The worker calls the provider. | Fits the monthly target if the prompt stays short and reasoning tokens are off. Gemini 2.5 Flash-Lite list rates that day were $0.10 per million input tokens and $0.40 per million output tokens. A call near 1,600 input tokens and 250 output tokens is about $0.00026, on the order of tens of thousands of episodes per $20. Gemini 2.5 Flash was deprecated that day and routed to a newer Flash-Lite. Re-read https://ai.google.dev/gemini-api/docs/pricing before choosing. Reasoning tokens billed as output will break the cap, so the call must be able to disable them. |

A GPU droplet was not priced. Treat it as outside the monthly target until a later pass reads
that price list.

Whichever host wins, the database role and the proposal write stay as written above. Choosing
a Mac Mini or a droplet does not grant that machine a database login.

## Outside note considered the same day

An outside suggestion described a DigitalOcean droplet running Docker, with a Python agent,
Ollama, and Qwen3 (8B or 14B), plus Brave Search or SearXNG, Crawl4AI, and optional Whisper.
Its staged pipeline matches this brief: existing person tags first, then a model judgment on
the title, description, and show notes, then internet checks only for ambiguous rows, then
optional audio, then a stored judgment with confidence and evidence. It also said a fixed
pipeline is the right start, and that a fully autonomous agent can wait.

This brief does not adopt the Python agent, a database login on the inference machine, a
tool-calling framework, scraping, or Whisper. Those remain unbuilt. The host row above is
still an operator choice.

## Before anything inferred is public

Run a trial set of episodes whose people are already known. Issue 412 still decides how
confident a match must be before it shows on a person page, and whether an administrator
approves it. This brief does not set that threshold.

## Still open

1. Which host: DigitalOcean, a Mac Mini, or a hosted API.
2. If a droplet or a Mac Mini wins: which model, which quantization, and how the worker
   reaches it on a private network.
3. If a hosted API wins: which provider and model, after a fresh price check, with reasoning
   tokens confirmed off.
4. The dollar figure for the monthly stop, and whether it is per job or shared across jobs.
5. Whether a second job has appeared by implementation time. If it has, the shared client
   moves out of the first command in that same change.
