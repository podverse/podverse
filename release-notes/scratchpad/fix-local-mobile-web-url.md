## Local setup fills the mobile website URL

- Surfaces: mobile, local env
- Change: `make local_env_setup` sets `EXPO_PUBLIC_MOBILE_WEB_BASE_URL` from the API env
  `WEB_PROTOCOL` and `WEB_DOMAIN`. The local default is `http://localhost:3002`. A blank
  `BRAND_DOMAIN` no longer leaves Share without a host, and a set `BRAND_DOMAIN` does not
  replace that URL. Share of a directory item uses that host (`/episode/{id}` and the other
  public routes). Add by RSS still has no public page.
- Who notices: local mobile development. Restart Metro after setup so the app reads the URL.
- Operator steps: `make local_env_setup`, then restart Metro and reload the app
