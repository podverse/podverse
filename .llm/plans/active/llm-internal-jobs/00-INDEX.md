# Internal model jobs — planning briefs

Status: briefing only. Recorded 1 December 2026. These files are the input for a later planning
pass. They are not a plan-runner set. There is no `COPY-PASTA.md`. Do not implement from this
folder. Do not provision a server, buy hardware, or call a model provider from this folder.

The first job is person research, [issue 412](https://github.com/podverse/podverse/issues/412),
briefed in [412-person-research](../412-person-research/00-REQUEST.md). That request owns the
product behavior. This folder owns how any internal model job is allowed to run. Later jobs
follow the same boundary.

## Read in this order

| File | Question it answers |
| --- | --- |
| This index | What the operator has already decided, and what is still a choice. |
| [job-boundary](job-boundary/00-BRIEF.md) | Permissions, writes, spend, and how a later research stage is added. |
| [412-person-research](../412-person-research/00-REQUEST.md) | What the people job may conclude, and which product questions are open. |

## Operator decisions, 1 December 2026

A later planning pass uses these as settled. Change one by editing the Overrides section. Until
then, do not reopen them.

1. **Person research is the first internal model job.** More jobs may follow, with different
   tasks. They share one boundary. Do not invent a second runtime for the second job.
2. **The job has a finite set of actions.** It must not be able to damage the database. Podcast
   text is untrusted input. A description can contain instructions aimed at the model.
3. **The ongoing spend target is about $20 a month, or less.** A later pass re-reads prices
   before choosing a provider or a machine. The figures in the boundary brief are notes from
   1 December 2026, not a quote.
4. **Outbound web research is anticipated and is not part of the first slice.** Audio
   transcription is not part of the first slice.
5. **The host is not chosen.** The operator named two options and deferred the choice:
   a DigitalOcean droplet, or a Mac Mini they would buy. A hosted model API was raised the
   same day because of the monthly target. Do not provision, purchase, or integrate any of
   the three until the operator picks one.

## Defaults the boundary brief takes

These are the shape a later plan follows unless an override below says otherwise.

- The model has no database login, no shell, and no general fetch tool.
- A worker command owns the database connection. The model returns JSON. The worker checks
  that JSON against a schema and inserts a proposal row.
- Applying a proposal is a separate management action. It uses the existing catalog-add path.
  The research role cannot insert a feed.
- A later research stage is another step in the same command, called only for rows that stay
  ambiguous. It is not a second model service talking to the first.
- The first slice writes proposals from text the catalog already stores. Nothing inferred is
  public until the open questions on issue 412 are answered.

## Overrides

None. Add a dated line here when the operator changes a decision above or a default in the
boundary brief.
