## curl init container 8.24.0

- Surfaces: web, management-web
- Change: The wait-for-API init containers use curlimages/curl 8.24.0 instead of 8.23.0.
- Who notices: the next web and management-web deploy, in the init container only
- Operator steps: none

