# MetaBoost CI, deployment, and publishing alignment

## Status

Closed without a planning run. CI validate, the i18n workflow, the publish gates, and the release-notes scratchpad landed in metaboost-refresh. Do not start this set.

This set is not ready.

`./scripts/abcplan/run.sh plan` waits until `shared-org-guidance` is implemented and in use. When this set is ready, the command is `./scripts/abcplan/run.sh plan metaboost-ci-publish-align`.

## Request

Furthermore, our deployment and publishing in continuous integration. We generally seek alignment between Podverse and MetaBoost. And I am wondering if you have ideas for how we can bring that alignment as best as possible.

I think we want option A, but it is important that you at least create bare bones placeholder files in the active plans for the other tasks that have to happen after the other tasks are completed so that we remember to complete the follow-up work.

## Scope

This set is deployment, publishing, and continuous integration alignment between Podverse and MetaBoost. It starts only after shared org guidance is implemented and in use. It does not stand up that shared guidance, and it does not perform the MetaBoost practice sweep.

MetaBoost-only publish paths stay MetaBoost-only unless the recommendation shows they are the same kind of practice as Podverse.

PartyTime is not this set.

Podverse is the authority where the same kind of practice conflicts.

Each repo keeps guidance that applies only to that repo.

## Model

"We should only use Grok 4.7."

This set's planning steps and implementation prompts use only Cursor Grok 4.7, reasoning high.
