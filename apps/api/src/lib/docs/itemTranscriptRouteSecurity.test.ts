import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const routePath = path.join(apiRoot, 'src/routes/itemTranscript.ts');
const specPath = path.join(apiRoot, 'openapi.yml');

const OPERATION_METHOD = 'get';
const OPERATION_PATH = '/item-transcript/{item_id_text}';

const PATH_LINE = /^ {2}\/.*:$/;
const METHOD_LINE = /^ {4}(get|post|put|patch|delete):$/;

const AUTH_MIDDLEWARE = [
  'ensureAuthenticated',
  'optionalEnsureAuthenticated',
  'rateLimitAuthEndpoint',
] as const;

type RouteAccess = 'public' | 'session';

function lineAt(lines: readonly string[], index: number): string | undefined {
  if (index < 0 || index >= lines.length) {
    return undefined;
  }
  return lines[index];
}

function operationText(spec: string): string {
  const lines = spec.split('\n');
  const pathsStart = lines.indexOf('paths:');
  let currentPath: string | null = null;
  for (let index = pathsStart + 1; index < lines.length; index += 1) {
    const line = lineAt(lines, index);
    if (line === undefined) {
      break;
    }
    if (PATH_LINE.test(line)) {
      currentPath = line.slice(2, -1);
      continue;
    }
    const method = METHOD_LINE.exec(line)?.[1];
    if (method === undefined || currentPath !== OPERATION_PATH || method !== OPERATION_METHOD) {
      continue;
    }
    let end = index + 1;
    while (end < lines.length) {
      const next = lineAt(lines, end);
      if (next === undefined || PATH_LINE.test(next) || METHOD_LINE.test(next)) {
        break;
      }
      end += 1;
    }
    return lines.slice(index, end).join('\n');
  }
  throw new Error(`missing ${OPERATION_METHOD} ${OPERATION_PATH}`);
}

function mountedAccess(source: string): RouteAccess {
  const mountsAuth = AUTH_MIDDLEWARE.some((name) => new RegExp(`\\b${name}\\b`).test(source));
  return mountsAuth ? 'session' : 'public';
}

function declaredAccess(operation: string): RouteAccess {
  const lines = operation.split('\n');
  const headerIndex = lines.findIndex((line) => line.startsWith('      security:'));
  const header = lineAt(lines, headerIndex);
  if (header === undefined) {
    throw new Error(`${OPERATION_PATH} has no security key`);
  }
  if (header === '      security: []') {
    return 'public';
  }
  if (header !== '      security:') {
    throw new Error(`unexpected security header: ${header}`);
  }
  const schemes: string[] = [];
  for (let index = headerIndex + 1; index < lines.length; index += 1) {
    const line = lineAt(lines, index);
    if (line === undefined || !line.startsWith('        ')) {
      break;
    }
    const scheme = /^ {8}- ([A-Za-z0-9]+): \[\]$/.exec(line)?.[1];
    if (scheme === undefined) {
      throw new Error(`unexpected security entry: ${line}`);
    }
    schemes.push(scheme);
  }
  const session =
    schemes.includes('bearerAuth') && schemes.includes('cookieAuth') && schemes.length >= 2;
  if (!session) {
    throw new Error(`security is neither a public read nor session auth: ${schemes.join(', ')}`);
  }
  return 'session';
}

function operationDescription(operation: string): string {
  const line = operation.split('\n').find((entry) => entry.startsWith('      description:'));
  if (line === undefined) {
    throw new Error(`${OPERATION_PATH} has no description`);
  }
  return line.slice('      description: '.length);
}

describe('GET /item-transcript/{item_id_text} OpenAPI security', () => {
  const routeSource = fs.readFileSync(routePath, 'utf8');
  const operation = operationText(fs.readFileSync(specPath, 'utf8'));

  it('matches the auth middleware the route mounts', () => {
    const access = mountedAccess(routeSource);
    expect(declaredAccess(operation)).toBe(access);
    if (access === 'public') {
      expect(operationDescription(operation).toLowerCase()).toContain('public read');
    }
  });
});
