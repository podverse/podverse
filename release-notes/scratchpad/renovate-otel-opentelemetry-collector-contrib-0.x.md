## Prometheus extension collector 0.166.0

- Surfaces: extensions
- Change: The Prometheus extension image copies `otelcol-contrib` from
  `otel/opentelemetry-collector-contrib:0.166.0` (0.120.0 before this upgrade). Generated
  collector config uses the `host_metrics` receiver and the `otlp_grpc` traces exporter. Host
  CPU metrics from the cpu scraper are aggregated across logical CPUs and omit the `cpu`
  attribute. Prometheus names still use underscore escaping and unit suffixes.
- Who notices: operators who chart sidecar host CPU series by logical CPU
- Operator steps: rebuild and roll the extension image. No new env vars.
