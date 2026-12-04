import assert from 'node:assert/strict';
import test from 'node:test';
import { generateToolRegistry, paginateTools } from '../dist/toolgen.js';
import { makeSpec } from './fixtures.mjs';

const spec = makeSpec();

function findTool(registry, urlPath, method) {
  for (const [name, route] of registry.routing) {
    if (route.urlPath === urlPath && route.method === method) {
      return registry.tools.find((tool) => tool.name === name);
    }
  }
  throw new Error(`No tool for ${method.toUpperCase()} ${urlPath}`);
}

function findRoute(registry, urlPath, method) {
  for (const [, route] of registry.routing) {
    if (route.urlPath === urlPath && route.method === method) return route;
  }
  throw new Error(`No route for ${method.toUpperCase()} ${urlPath}`);
}

test('generates tools with descriptions and full schemas', () => {
  const registry = generateToolRegistry(spec);
  assert.equal(registry.tools.length, 9);

  const getItem = findTool(registry, '/items/{id}', 'get');
  assert.match(getItem.description, /Fetch one item\./);
  assert.match(getItem.description, /HTTP: GET \/items\/\{id\}/);
  assert.deepEqual(getItem.inputSchema.properties.medium.enum, ['podcasts', 'videos']);
  assert.equal(getItem.inputSchema.properties.page.minimum, 1);
  assert.equal(getItem.inputSchema.properties.ids.items.type, 'string');
  assert.equal(getItem.inputSchema.required.includes('id'), true);
  assert.equal(getItem.inputSchema.required.includes('medium'), true);
  assert.equal(getItem.inputSchema.required.includes('page'), false);
  assert.equal(getItem.annotations.readOnlyHint, true);

  const createItem = findTool(registry, '/items', 'post');
  assert.equal(createItem.inputSchema.properties.name.description, 'Name');
  assert.equal(createItem.inputSchema.properties.tags.items.type, 'string');
  assert.equal(createItem.inputSchema.required.includes('name'), true);
  assert.equal(createItem.annotations.destructiveHint, false);

  const deleteItem = findTool(registry, '/items/{id}', 'delete');
  assert.equal(deleteItem.annotations.destructiveHint, true);
});

test('merges allOf request bodies', () => {
  const registry = generateToolRegistry(spec);
  const tool = findTool(registry, '/allof', 'post');
  const route = findRoute(registry, '/allof', 'post');

  assert.equal(tool.inputSchema.properties.a.type, 'string');
  assert.equal(tool.inputSchema.properties.b.type, 'integer');
  assert.deepEqual(tool.inputSchema.required, ['a']);
  assert.equal(route.bodyWrapped, false);
});

test('wraps non-object request bodies', () => {
  const registry = generateToolRegistry(spec);
  const tool = findTool(registry, '/raw-body', 'post');
  const route = findRoute(registry, '/raw-body', 'post');

  assert.equal(tool.inputSchema.properties.body.type, 'array');
  assert.deepEqual(tool.inputSchema.required, ['body']);
  assert.equal(route.bodyWrapped, true);
});

test('filters by tag', () => {
  const registry = generateToolRegistry(spec, ['items']);
  assert.equal(registry.tools.length, 5);
  assert.equal(
    registry.tools.every((tool) => tool.name !== 'other'),
    true
  );
});

test('inherits path-level parameters', () => {
  const registry = generateToolRegistry(spec);
  const other = findTool(registry, '/other', 'get');
  assert.equal(other.inputSchema.properties.lang.type, 'string');
});

test('extracts per-operation auth requirements', () => {
  const registry = generateToolRegistry(spec);

  const publicRoute = findRoute(registry, '/items/{id}', 'get');
  assert.deepEqual(publicRoute.authModes, []);
  assert.equal(publicRoute.requiresAuth, false);

  const bearerRoute = findRoute(registry, '/items', 'post');
  assert.deepEqual(bearerRoute.authModes, ['bearer']);
  assert.equal(bearerRoute.requiresAuth, true);

  const mixedRoute = findRoute(registry, '/items/{id}', 'delete');
  assert.deepEqual(mixedRoute.authModes.sort(), ['apiKey', 'bearer']);
  assert.equal(mixedRoute.requiresAuth, true);

  const optionalRoute = findRoute(registry, '/raw-body', 'post');
  assert.deepEqual(optionalRoute.authModes, ['apiKey']);
  assert.equal(optionalRoute.requiresAuth, false);
});

test('filters by allowed HTTP methods', () => {
  const registry = generateToolRegistry(spec, [], ['GET']);
  assert.equal(registry.tools.length, 5);
  assert.equal(
    [...registry.routing.values()].every((route) => route.method === 'get'),
    true
  );
});

test('keeps tool names unique and within 64 characters', () => {
  const registry = generateToolRegistry(spec);
  const names = registry.tools.map((tool) => tool.name);

  assert.equal(new Set(names).size, names.length);
  assert.equal(
    names.every((name) => name.length <= 64),
    true
  );
  assert.equal(
    names.some((name) => name.length > 60),
    true
  );
});

test('paginates tools with an opaque cursor', () => {
  const registry = generateToolRegistry(spec);

  const first = paginateTools(registry.tools, undefined, 3);
  assert.equal(first.tools.length, 3);
  assert.equal(first.nextCursor, '3');

  const second = paginateTools(registry.tools, first.nextCursor, 3);
  assert.equal(second.tools.length, 3);
  assert.equal(second.nextCursor, '6');

  const third = paginateTools(registry.tools, second.nextCursor, 3);
  assert.equal(third.tools.length, 3);
  assert.equal(third.nextCursor, undefined);

  assert.throws(() => paginateTools(registry.tools, 'not-a-cursor', 3));
  assert.throws(() => paginateTools(registry.tools, '99', 3));
});
