import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApiRequest } from '../dist/request.js';
import { generateToolRegistry } from '../dist/toolgen.js';
import { makeConfig, makeSpec } from './fixtures.mjs';

const registry = generateToolRegistry(makeSpec());

function routeFor(urlPath, method) {
  for (const [, route] of registry.routing) {
    if (route.urlPath === urlPath && route.method === method) return route;
  }
  throw new Error(`No route for ${method.toUpperCase()} ${urlPath}`);
}

function authHeader(urlPath, method, config, args = {}) {
  const request = buildApiRequest(routeFor(urlPath, method), args, config);
  return request.init.headers.Authorization;
}

test('API-key mode attaches only to API-key routes and omits it for public routes', () => {
  const config = makeConfig({
    upstreamAuthMode: 'apiKey',
    upstreamToken: 'pvk_test',
  });

  assert.equal(
    authHeader('/items/{id}', 'get', config, {
      id: '1',
      medium: 'podcasts',
    }),
    undefined
  );
  assert.equal(authHeader('/items/{id}', 'delete', config, { id: '1' }), 'Bearer pvk_test');
  assert.equal(authHeader('/raw-body', 'post', config, { body: ['a'] }), 'Bearer pvk_test');
  assert.equal(authHeader('/allof', 'post', config, { a: 'x' }), 'Bearer pvk_test');
  assert.throws(
    () => authHeader('/items', 'post', config, { name: 'x' }),
    /configured credential is apiKey/
  );
});

test('bearer mode attaches to bearer routes and rejects API-key-only routes', () => {
  const config = makeConfig({
    upstreamAuthMode: 'bearer',
    upstreamToken: 'session-jwt',
  });

  assert.equal(
    authHeader('/items/{id}', 'get', config, {
      id: '1',
      medium: 'podcasts',
    }),
    undefined
  );
  assert.equal(authHeader('/items', 'post', config, { name: 'x' }), 'Bearer session-jwt');
  assert.equal(authHeader('/items/{id}', 'delete', config, { id: '1' }), 'Bearer session-jwt');
  assert.throws(
    () => authHeader('/allof', 'post', config, { a: 'x' }),
    /configured credential is bearer/
  );
});

test('no credential keeps public tools usable and rejects authenticated tools', () => {
  const config = makeConfig({
    upstreamAuthMode: 'none',
    upstreamToken: '',
  });

  assert.equal(
    authHeader('/items/{id}', 'get', config, {
      id: '1',
      medium: 'podcasts',
    }),
    undefined
  );
  assert.throws(
    () => authHeader('/items', 'post', config, { name: 'x' }),
    /no upstream credential/
  );
});

test('auto mode infers API keys from the pvk_ prefix', () => {
  const apiKeyConfig = makeConfig({
    upstreamAuthMode: 'auto',
    upstreamToken: 'pvk_auto',
  });
  assert.equal(authHeader('/items/{id}', 'delete', apiKeyConfig, { id: '1' }), 'Bearer pvk_auto');

  const jwtConfig = makeConfig({
    upstreamAuthMode: 'auto',
    upstreamToken: 'session-jwt',
  });
  assert.equal(authHeader('/items', 'post', jwtConfig, { name: 'x' }), 'Bearer session-jwt');
});
