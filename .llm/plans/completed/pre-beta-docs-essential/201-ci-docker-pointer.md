**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# CI Docker page matches the compose file

`infra/docker/ci/INFRA-DOCKER-CI.md` says the CI compose file was not migrated into this repo and that the source of truth lives elsewhere. `infra/docker/ci/docker-compose.yml` is in this directory. It defines nginx-proxy, the Let's Encrypt companion, a Jenkins Docker-in-Docker service, and the Jenkins controller. Replace the page with a short pointer. Keep the path. The convention requires this filename. Do not delete it.

Do not run tests. Do not edit `docker-compose.yml`. Do not edit `infra/pipelines/`. Do not edit `.cursor/`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `infra/docker/ci/INFRA-DOCKER-CI.md`

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

The path stays `infra/docker/ci/INFRA-DOCKER-CI.md`.

## Leave

`infra/pipelines/jenkins/alpha/PIPELINES-JENKINS-ALPHA.md` is the short path for syncing alpha Jenkins jobs. The make targets in that page exist. Do not rename that file and do not edit it.

## Replace the page

Replace `infra/docker/ci/INFRA-DOCKER-CI.md` with the page below. Do not mention another repository, a migration, or a host path from the compose file. Do not add start commands. No Make target in this repo starts this compose file.

~~~~markdown
# CI Docker host

`docker-compose.yml` in this directory is the Jenkins CI host: nginx-proxy, the Let's Encrypt companion, a Jenkins Docker-in-Docker service, and the Jenkins controller.

It is not the application stack. No Make target in this repo starts it. The compose file binds paths on the machine that runs Jenkins.

Alpha job definitions and the sync commands are [PIPELINES-JENKINS-ALPHA.md](/infra/pipelines/jenkins/alpha/PIPELINES-JENKINS-ALPHA.md).
~~~~
