## Valkey image 9.2.0

- Surfaces: k8s, local docker, alpha docker, lighthouse
- Change: The keyvaldb image `valkey/valkey` moves from 9.0.1 to 9.2.0. App code and
  the Valkey startup flags stay the same. 9.2 features such as forkless snapshots,
  lz4 or zstd RDB compression, and ACL roles stay off. Playback presence reads use
  numeric score bounds, including an exclusive `(<timestamp>` bound, which 9.2 still
  accepts. A bare `(` or an empty score bound is now an error. This repo does not
  send those.
- Who notices: local and alpha keyvaldb after the container or pod is recreated.
  The cluster volume is empty on each start. A local Docker volume keeps the 9.0
  dataset, and 9.2 loads it. After 9.2 writes a snapshot, that file is RDB version
  81, and 9.0 cannot read it.
- Operator steps: pull the new image and recreate keyvaldb. A GitOps overlay that
  copies the `valkey/valkey` tag needs `9.2.0` on the next pin. Do not roll the
  image back to 9.0 after 9.2 has saved the volume.
