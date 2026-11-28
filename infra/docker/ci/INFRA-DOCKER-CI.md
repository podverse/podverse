# CI Docker host

`docker-compose.yml` in this directory is the Jenkins CI host: nginx-proxy, the Let's Encrypt
companion, a Jenkins Docker-in-Docker service, and the Jenkins controller.

It is not the application stack. No Make target in this repo starts it. The compose file binds
paths on the machine that runs Jenkins.

Alpha job definitions and the sync commands are
[PIPELINES-JENKINS-ALPHA.md](/infra/pipelines/jenkins/alpha/PIPELINES-JENKINS-ALPHA.md).
