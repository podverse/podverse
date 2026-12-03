## Pin websocket-driver to 0.8.3

- Surfaces: api, workers, web, management-api, management-web
- Change: Root override pins `websocket-driver` to 0.8.3. `@firebase/database` pulls
  `faye-websocket@0.11.4`, which was resolving `websocket-driver@0.8.0`. That release is inside the
  high memory-exhaustion advisories (zero-length fragments, data buffered after close, and small
  fragments retaining TCP reads). `0.8.3` includes those fixes. The publish audit omits
  devDependencies and was failing on this package.
- Who notices: staging and main promotion, which refuse while the root production audit reports it.
  Firebase Realtime Database clients parse sockets with this package.
- Operator steps: none
