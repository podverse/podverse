# MetaBoost practice sweep

## Status

Closed without a planning run. The alignment passes and metaboost-refresh already landed. The remaining pattern change is the MetaBoost set shared-ui-copy. Do not start this set.

This set is not ready.

`./scripts/abcplan/run.sh plan` waits until `shared-org-guidance` is implemented and in use. When this set is ready, the command is `./scripts/abcplan/run.sh plan metaboost-practice-sweep`.

## Request

we have a large and general task that I need you to create plans for that we can run from the command line to basically dust off the MetaBoost application. And we want to bring it into alignment with the Podverse monorepo. We created the MetaBoost a long time ago and have not updated it deliberately in quite a long time or reviewed its changes in quite a long time. Between Podverse and MetaBoost, they are maintained by the same organization. And so there are general practices that we want the two repos to resemble each other in the way they handle things.

And then, separately, after that has been implemented and the guidance has been shared and we are set up and ready to go, then, separately, I would like us to perform a deep sweep through the MetaBoost repo and make sure that it is aligned with the latest practices.

I think we want option A, but it is important that you at least create bare bones placeholder files in the active plans for the other tasks that have to happen after the other tasks are completed so that we remember to complete the follow-up work.

## Scope

This set is the deep sweep of MetaBoost against current Podverse practices. It starts only after shared org guidance is implemented and in use. It does not stand up that shared guidance, and it does not plan deployment, publishing, or continuous integration alignment.

Podverse is the authority where the same kind of practice conflicts.

Each repo keeps guidance that applies only to that repo.

## Model

"We should only use Grok 4.7."

This set's planning steps and implementation prompts use only Cursor Grok 4.7, reasoning high.
