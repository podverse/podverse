import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { startHttpServer } from '../dist/http.js';
import { generateToolRegistry } from '../dist/toolgen.js';
import { initializeBody, makeConfig, makeSpec, parseSse } from './fixtures.mjs';

const PAGE_SPEC = {
  openapi: '3.0.3',
  info: { title: 'live', version: '1.0.0' },
  paths: {
    '/a': { get: { operationId: 'getA', responses: { 200: { description: 'ok' } } } },
    '/b': { get: { operationId: 'getB', responses: { 200: { description: 'ok' } } } },
    '/c': { get: { operationId: 'getC', responses: { 200: { description: 'ok' } } } },
    '/d': { get: { operationId: 'getD', responses: { 200: { description: 'ok' } } } },
  },
};

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(address.port);
    });
  });
}

async function post(port, body, options = {}) {
  const token = options.token === undefined ? 'secret' : options.token;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (token !== null) headers.Authorization = `Bearer ${token}`;

  return fetch(`http://127.0.0.1:${port}${options.path ?? '/mcp'}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5_000),
  });
}

test('HTTP transport is stateless and supports independent clients', async (t) => {
  const api = http.createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    if (pathname === '/api/v2/meta') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ release: 'X.Y.Z-staging.N' }));
      return;
    }
    if (pathname === '/api/v2/docs.yaml') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(PAGE_SPEC));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  const apiPort = await listen(api);
  const registry = generateToolRegistry(makeSpec());
  const server = await startHttpServer(
    registry,
    makeConfig({ apiBaseUrl: `http://127.0.0.1:${apiPort}/api/v2` })
  );
  const address = server.address();
  const port = address.port;

  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    api.closeAllConnections?.();
    await new Promise((resolve) => api.close(resolve));
  });

  const first = await post(port, initializeBody(1));
  assert.equal(first.status, 200);
  assert.match(await first.text(), /serverInfo/);

  const second = await post(port, initializeBody(2));
  assert.equal(second.status, 200);
  assert.match(await second.text(), /serverInfo/);

  const toolList = await post(port, {
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/list',
  });
  assert.equal(toolList.status, 200);
  const firstPage = parseSse(await toolList.text());
  assert.equal(firstPage.result.tools.length, 2);
  assert.equal(firstPage.result.nextCursor, '2');

  const nextPage = await post(port, {
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/list',
    params: { cursor: firstPage.result.nextCursor },
  });
  assert.equal(nextPage.status, 200);
  assert.equal(parseSse(await nextPage.text()).result.tools.length, 2);

  const withQuery = await post(port, initializeBody(5), { path: '/mcp?x=1' });
  assert.equal(withQuery.status, 200);
});

test('HTTP transport enforces auth and exposes CORS and health endpoints', async (t) => {
  const registry = generateToolRegistry(makeSpec());
  const server = await startHttpServer(registry, makeConfig());
  const address = server.address();
  const port = address.port;

  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  });

  const unauthorized = await post(port, initializeBody(1), { token: null });
  assert.equal(unauthorized.status, 401);

  const wrongToken = await post(port, initializeBody(2), { token: 'wrong' });
  assert.equal(wrongToken.status, 401);

  const getResponse = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'GET',
    headers: { Accept: 'text/event-stream' },
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(getResponse.status, 405);
  assert.equal(getResponse.headers.get('allow'), 'POST');

  const optionsResponse = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'OPTIONS',
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(optionsResponse.status, 204);
  assert.equal(optionsResponse.headers.get('access-control-allow-origin'), '*');
  assert.match(optionsResponse.headers.get('access-control-allow-headers'), /Mcp-Session-Id/);

  const health = await fetch(`http://127.0.0.1:${port}/health`, {
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(health.status, 200);
  const payload = await health.json();
  assert.equal(payload.status, 'ok');
  assert.equal(payload.tools, registry.tools.length);
});
