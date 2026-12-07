# Internal model jobs — planning briefs

Status: dropped. [Issue 412](https://github.com/podverse/podverse/issues/412) is closed. No
internal model job is approved. Do not implement from this folder, do not write plans from it,
and do not provision a server, buy hardware, or call a model provider.

Person research was the job these notes described. It is dropped with that issue. People, Cast,
and Appearances stay on `podcast:person` credits. The sections below record the boundary that
was drafted. They do not authorize work.

## Read in this order

| File | Question it answers |
| --- | --- |
| This index | The boundary notes, retired by the override below. |
| [job-boundary](job-boundary/00-BRIEF.md) | Permissions, writes, and spend in the dropped draft. |
| [412-person-research](../412-person-research/00-REQUEST.md) | The dropped product brief. |

## Operator decisions, 1 December 2026

Recorded before the drop. The override below retires them. Do not plan from this list.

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
   same day because of the monthly target. The override drops the choice. Do not provision,
   purchase, or integrate any of the three.

## Defaults the boundary brief takes

These were the shape a later plan would have followed. The override below drops that plan.

- The model has no database login, no shell, and no general fetch tool.
- A worker command owns the database connection. The model returns JSON. The worker checks
  that JSON against a schema and inserts a proposal row.
- Applying a proposal is a separate management action. It uses the existing catalog-add path.
  The research role cannot insert a feed.
- A later research stage is another step in the same command, called only for rows that stay
  ambiguous. It is not a second model service talking to the first.
- The first slice writes proposals from text the catalog already stores. That slice is dropped
  with issue 412. Inferred appearances are not stored.

## Overrides

6 December 2026: Person research is dropped with issue 412. No internal model job is approved.
Do not provision a host, buy hardware, or call a model provider. The decisions above do not
authorize work.
