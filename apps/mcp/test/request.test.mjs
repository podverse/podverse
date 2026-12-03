import assert from 'node:assert/strict';
import * as http from 'node:http';
import test from 'node:test';
import { buildApiRequest, executeApiCall, readResponseText } from '../dist/request.js';
import { makeConfig, makeSpec } from './fixtures.mjs';
import { generateToolRegistry } from '../dist/toolgen.js';

const registry = generateToolRegistry(makeSpec());

function routeFor(urlPath, method) {
  for (const [, route] of registry.routing) {
    if (route.urlPath === urlPath && route.method === method) return route;
  }
  throw new Error(`No route for ${method.toUpperCase()} ${urlPath}`);
}

function dynamicRoute(urlPath) {
  return {
    method: 'get',
    urlPath,
    pathParams: [],
    queryParams: [],
    headerParams: [],
    cookieParams: [],
    requiredParams: [],
    bodyParamNames: [],
    bodyRequiredParams: [],
    bodyWrapped: false,
    hasRequestBody: false,
    authModes: [],
    requiresAuth: false,
  };
}

async function startMockApi(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: async () => {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('builds GET requests with path, query, header, and cookie parameters', () => {
  const request = buildApiRequest(
    routeFor('/items/{id}', 'get'),
    {
      id: 'a/b',
      medium: 'podcasts',
      page: 2,
      ids: ['x', 'y'],
      'x-trace': 'abc',
      session: 's1',
    },
    makeConfig()
  );

  assert.equal(request.url, 'http://api.test/items/a%2Fb?medium=podcasts&page=2&ids=x&ids=y');
  assert.equal(request.init.method, 'GET');
  assert.equal(request.init.headers.Authorization, undefined);
  assert.equal(request.init.headers['x-trace'], 'abc');
  assert.equal(request.init.headers.Cookie, 'session=s1');
  assert.equal(request.init.body, undefined);
  assert.ok(request.init.signal);
});

test('builds POST requests with query parameters and a JSON body', () => {
  const request = buildApiRequest(
    routeFor('/items', 'post'),
    { notify: true, name: 'hello', tags: ['a'] },
    makeConfig()
  );

  assert.equal(request.url, 'http://api.test/items?notify=true');
  assert.equal(request.init.method, 'POST');
  assert.equal(request.init.headers.Authorization, 'Bearer upstream-token');
  assert.equal(request.init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(request.init.body), {
    name: 'hello',
    tags: ['a'],
  });
});

test('builds allOf and wrapped request bodies', () => {
  const allOf = buildApiRequest(
    routeFor('/allof', 'post'),
    { a: 'x', b: 2 },
    makeConfig({ upstreamAuthMode: 'apiKey', upstreamToken: 'pvk_test' })
  );
  assert.deepEqual(JSON.parse(allOf.init.body), { a: 'x', b: 2 });

  const wrapped = buildApiRequest(
    routeFor('/raw-body', 'post'),
    { body: ['a', 'b'] },
    makeConfig({ upstreamAuthMode: 'apiKey', upstreamToken: 'pvk_test' })
  );
  assert.deepEqual(JSON.parse(wrapped.init.body), ['a', 'b']);
});

test('does not send a body when the operation has no request body', () => {
  const request = buildApiRequest(routeFor('/items/{id}', 'delete'), { id: '1' }, makeConfig());

  assert.equal(request.url, 'http://api.test/items/1');
  assert.equal(request.init.method, 'DELETE');
  assert.equal(request.init.body, undefined);
});

test('rejects missing required and path arguments', () => {
  assert.throws(
    () => buildApiRequest(routeFor('/items/{id}', 'get'), { id: '1' }, makeConfig()),
    /Missing required argument/
  );

  assert.throws(
    () => buildApiRequest(routeFor('/items/{id}', 'get'), { medium: 'podcasts' }, makeConfig()),
    /Missing required argument/
  );
});

test('truncates large responses', async () => {
  const response = new Response('abcdef', { status: 200 });
  assert.equal(await readResponseText(response, 3), 'abc\n...[truncated at 3 bytes]');
});

test('executes API calls and maps success, failure, truncation, and timeouts', async () => {
  const api = await startMockApi((req, res) => {
    if (req.url === '/ok') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.url === '/fail') {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'nope' }));
      return;
    }
    if (req.url === '/large') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('x'.repeat(500));
      return;
    }
    if (req.url === '/slow') {
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const config = makeConfig({
    apiBaseUrl: api.baseUrl,
    requestTimeoutMs: 100,
    maxResponseBytes: 50,
  });

  try {
    const success = await executeApiCall(dynamicRoute('/ok'), {}, config);
    assert.equal(success.isError, undefined);
    assert.match(success.content[0].text, /"ok": true/);

    const failure = await executeApiCall(dynamicRoute('/fail'), {}, config);
    assert.equal(failure.isError, true);
    assert.match(failure.content[0].text, /Status: 500/);

    const large = await executeApiCall(dynamicRoute('/large'), {}, config);
    assert.equal(large.isError, undefined);
    assert.match(large.content[0].text, /truncated at 50 bytes/);

    const timeout = await executeApiCall(dynamicRoute('/slow'), {}, config);
    assert.equal(timeout.isError, true);
    assert.match(timeout.content[0].text, /timeout|aborted/i);
  } finally {
    await api.close();
  }
});
