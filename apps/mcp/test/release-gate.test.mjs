import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../dist/server.js';
import { makeConfig } from './fixtures.mjs';

const WAIT_MESSAGE =
  'Podverse MCP is waiting for MCP_RELEASE to match the API release and for the live spec to load. This tool was not called.';

const LIVE_SPEC = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'live', version: '1.0.0' },
  paths: {
    '/ping': {
      get: {
        operationId: 'getLivePing',
        responses: { 200: { description: 'ok' } },
      },
    },
  },
});

const META_MATCH = JSON.stringify({
  version: '5.6.0',
  release: 'X.Y.Z-staging.N',
  status: 'ok',
});

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(address.port);
    });
  });
}

function toolText(result) {
  const first = result.content?.[0];
  if (first === undefined || typeof first.text !== 'string') {
    throw new Error('Expected tool text');
  }
  return first.text;
}

async function startReleaseSession(t, behavior) {
  const recorded = [];
  const api = http.createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    recorded.push({ pathname, authorization: req.headers.authorization });

    if (req.method !== 'GET') {
      res.writeHead(405);
      res.end();
      return;
    }

    if (pathname === '/api/v2/meta') {
      const contentType = behavior.metaStatus === 200 ? 'application/json' : 'text/plain';
      res.writeHead(behavior.metaStatus, { 'Content-Type': contentType });
      res.end(behavior.metaBody);
      return;
    }
    if (pathname === '/api/v2/docs.yaml') {
      const contentType = behavior.docsStatus === 200 ? 'application/json' : 'text/plain';
      res.writeHead(behavior.docsStatus, { 'Content-Type': contentType });
      res.end(behavior.docsBody);
      return;
    }
    if (pathname === '/api/v2/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ source: 'live' }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  const port = await listen(api);
  const mcp = createMcpServer(
    makeConfig({
      apiBaseUrl: `http://127.0.0.1:${port}/api/v2`,
      mcpRelease: 'X.Y.Z-staging.N',
      upstreamAuthMode: 'none',
      upstreamToken: '',
    })
  );
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await mcp.connect(serverTransport);
  const client = new Client({ name: 'release-gate-test', version: '1.0.0' });
  await client.connect(clientTransport);

  t.after(async () => {
    await client.close();
    await mcp.close();
    api.closeAllConnections?.();
    await new Promise((resolve) => api.close(resolve));
  });

  return { client, recorded };
}

test('a matching MCP_RELEASE calls the tool from the live spec', async (t) => {
  const { client, recorded } = await startReleaseSession(t, {
    metaStatus: 200,
    metaBody: META_MATCH,
    docsStatus: 200,
    docsBody: LIVE_SPEC,
  });

  const names = (await client.listTools()).tools.map((tool) => tool.name);
  assert.ok(names.includes('getLivePing'));

  const live = await client.callTool({ name: 'getLivePing', arguments: {} });
  assert.notEqual(live.isError, true);
  assert.match(toolText(live), /"source": "live"/);

  const paths = recorded.map((entry) => entry.pathname);
  assert.ok(paths.includes('/api/v2/meta'));
  assert.ok(paths.includes('/api/v2/docs.yaml'));
  assert.ok(paths.includes('/api/v2/ping'));
  for (const entry of recorded) {
    if (entry.pathname === '/api/v2/meta' || entry.pathname === '/api/v2/docs.yaml') {
      assert.equal(entry.authorization, undefined);
    }
  }
});

test('a release mismatch returns the wait message and does not call the tool', async (t) => {
  const { client, recorded } = await startReleaseSession(t, {
    metaStatus: 200,
    metaBody: JSON.stringify({ release: 'other-tag' }),
    docsStatus: 200,
    docsBody: LIVE_SPEC,
  });

  const result = await client.callTool({ name: 'getLivePing', arguments: {} });
  assert.equal(toolText(result), WAIT_MESSAGE);
  assert.equal(result.isError, true);

  const paths = recorded.map((entry) => entry.pathname);
  assert.ok(paths.includes('/api/v2/meta'));
  assert.equal(paths.includes('/api/v2/docs.yaml'), false);
  assert.equal(paths.includes('/api/v2/ping'), false);
});

test('a failed meta call returns the wait message and does not call the tool', async (t) => {
  const { client, recorded } = await startReleaseSession(t, {
    metaStatus: 500,
    metaBody: 'nope',
    docsStatus: 200,
    docsBody: LIVE_SPEC,
  });

  const result = await client.callTool({ name: 'getLivePing', arguments: {} });
  assert.equal(toolText(result), WAIT_MESSAGE);
  assert.equal(result.isError, true);

  const paths = recorded.map((entry) => entry.pathname);
  assert.ok(paths.includes('/api/v2/meta'));
  assert.equal(paths.includes('/api/v2/docs.yaml'), false);
  assert.equal(paths.includes('/api/v2/ping'), false);
});

test('a failed live-spec fetch returns the wait message and does not call the tool', async (t) => {
  const { client, recorded } = await startReleaseSession(t, {
    metaStatus: 200,
    metaBody: META_MATCH,
    docsStatus: 404,
    docsBody: 'missing',
  });

  const result = await client.callTool({ name: 'getLivePing', arguments: {} });
  assert.equal(toolText(result), WAIT_MESSAGE);
  assert.equal(result.isError, true);

  const paths = recorded.map((entry) => entry.pathname);
  assert.ok(paths.includes('/api/v2/meta'));
  assert.ok(paths.includes('/api/v2/docs.yaml'));
  assert.equal(paths.includes('/api/v2/ping'), false);
});
