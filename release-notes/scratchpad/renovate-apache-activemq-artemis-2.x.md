## ActiveMQ Artemis image 2.44.0

- Surfaces: k8s, ops, docker local, docker alpha, lighthouse
- Change: The ActiveMQ Artemis image moves from 2.37.0 to 2.44.0 for local
  compose, alpha compose, the Lighthouse compose file, the alpha Kustomize
  overlay, and the queue provisioner job. AMQP stays on port 5672 and the Core
  protocol stays on port 61616. The image still uses uid 1001, `ARTEMIS_USER`,
  `ARTEMIS_PASSWORD`, and the instance directory `/var/lib/artemis-instance`.
  The management console is the one shipped since 2.40.
- Who notices: operators who deploy the broker or open its web console
- Operator steps: roll or recreate the broker so it pulls 2.44.0. No env change
  and no journal migration. These manifests do not persist
  `/var/lib/artemis-instance`, so a new container creates a new broker and the
  existing provision script recreates the queues.
