import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../dist/config.js';

test('resolves API-key auth and method filters', () => {
  const config = loadConfig({
    MCP_RELEASE: 'X.Y.Z-staging.N',
    MCP_TRANSPORT: 'http',
    PODVERSE_API_KEY: 'pvk_test',
    ALLOWED_METHODS: 'get, delete',
    OPENAPI_URL: 'http://podverse-api:3000/api/v2/docs.yaml',
    MCP_ALLOWED_ORIGINS: '',
  });

  assert.equal(config.upstreamAuthMode, 'apiKey');
  assert.equal(config.upstreamToken, 'pvk_test');
  assert.deepEqual(config.allowedMethods, ['GET', 'DELETE']);
  assert.equal(config.openapiUrl, 'http://podverse-api:3000/api/v2/docs.yaml');
  assert.equal(config.mcpRelease, 'X.Y.Z-staging.N');
  assert.deepEqual(config.httpAllowedOrigins, []);
});

test('auto-detects API keys in PODVERSE_BEARER_TOKEN', () => {
  const config = loadConfig({
    MCP_RELEASE: 'X.Y.Z-staging.N',
    PODVERSE_BEARER_TOKEN: 'pvk_legacy',
  });
  assert.equal(config.upstreamAuthMode, 'apiKey');
  assert.equal(config.upstreamToken, 'pvk_legacy');
});

test('treats a non-pvk bearer token as a session bearer', () => {
  const config = loadConfig({
    MCP_RELEASE: 'X.Y.Z-staging.N',
    PODVERSE_BEARER_TOKEN: 'session-jwt',
  });
  assert.equal(config.upstreamAuthMode, 'bearer');
  assert.equal(config.upstreamToken, 'session-jwt');
});

test('supports explicitly disabling upstream auth', () => {
  const config = loadConfig({
    MCP_RELEASE: 'X.Y.Z-staging.N',
    PODVERSE_AUTH_MODE: 'none',
    PODVERSE_API_KEY: 'pvk_ignored',
  });
  assert.equal(config.upstreamAuthMode, 'none');
  assert.equal(config.upstreamToken, '');
});

test('reports every invalid value in one error', () => {
  assert.throws(
    () =>
      loadConfig({
        MCP_RELEASE: ' ',
        MCP_TRANSPORT: 'carrier-pigeon',
        ALLOWED_METHODS: 'GET,TELEPORT',
        PODVERSE_AUTH_MODE: 'magic',
      }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /Missing or empty MCP_RELEASE/);
      assert.match(error.message, /Invalid MCP_TRANSPORT/);
      assert.match(error.message, /Invalid ALLOWED_METHODS/);
      assert.match(error.message, /Invalid PODVERSE_AUTH_MODE/);
      return true;
    }
  );
});

test('rejects invalid methods and auth modes', () => {
  assert.throws(
    () => loadConfig({ MCP_RELEASE: 'X.Y.Z-staging.N', ALLOWED_METHODS: 'GET,TELEPORT' }),
    /Invalid ALLOWED_METHODS/
  );
  assert.throws(
    () => loadConfig({ MCP_RELEASE: 'X.Y.Z-staging.N', PODVERSE_AUTH_MODE: 'magic' }),
    /Invalid PODVERSE_AUTH_MODE/
  );
  assert.throws(
    () => loadConfig({ MCP_RELEASE: 'X.Y.Z-staging.N', MCP_TRANSPORT: 'carrier-pigeon' }),
    /Invalid MCP_TRANSPORT/
  );
  assert.throws(() => loadConfig({}), /Missing or empty MCP_RELEASE/);
  assert.throws(() => loadConfig({ MCP_RELEASE: '  ' }), /Missing or empty MCP_RELEASE/);
});

test('accepts an HTTP URL in OPENAPI_FILE_PATH', () => {
  const config = loadConfig({
    MCP_RELEASE: 'X.Y.Z-staging.N',
    OPENAPI_FILE_PATH: 'http://podverse-api:3000/api/v2/docs.yaml',
  });
  assert.equal(config.openapiFilePath, 'http://podverse-api:3000/api/v2/docs.yaml');
});
