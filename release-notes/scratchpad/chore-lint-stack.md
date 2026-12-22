## Enable remaining lint rules

- Surfaces: api, web, management, mobile, workers, packages
- Change: Remaining type-assertion, named-export, raw-fetch, and config-default lint rules are on. Web signup mode is read through a type guard. A missing value stays unset so prerender can run before sidecar env is loaded. An invalid value throws.
- Who notices: Operators running lint. Web signup screens still follow the configured mode when the sidecar supplies it.
- Operator steps: none
