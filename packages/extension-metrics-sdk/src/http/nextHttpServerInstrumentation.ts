import type { IncomingMessage, ServerResponse } from 'node:http';
import http from 'node:http';
import https from 'node:https';

import { recordNextHttpServerRequest } from './nextInstrumentation.js';

const getRequestPathname = (req: IncomingMessage): string => {
  const rawUrl = req.url;
  if (rawUrl === undefined || rawUrl === '') {
    return '/';
  }
  const pathOnly = rawUrl.split('?')[0] ?? '/';
  if (pathOnly === '') {
    return '/';
  }
  return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
};

const attachRequestMetrics = (req: IncomingMessage, res: ServerResponse): void => {
  const start = process.hrtime.bigint();
  const method = req.method ?? 'GET';

  res.once('finish', () => {
    const elapsedNs = process.hrtime.bigint() - start;
    const durationMs = Number(elapsedNs) / 1_000_000;
    recordNextHttpServerRequest(method, getRequestPathname(req), res.statusCode, durationMs);
  });
};

const listenForRequestMetrics = (server: http.Server | https.Server): void => {
  server.on('request', (req, res) => {
    attachRequestMetrics(req, res);
  });
};

let isPatched = false;

/**
 * Wrap Node http/https createServer so each finished response is recorded via OTEL HTTP metrics.
 * Call once after {@link initExtensions} when prometheus is enabled (Next.js instrumentation register).
 */
export const registerNextHttpServerInstrumentation = (): void => {
  if (isPatched) {
    return;
  }
  isPatched = true;

  const originalHttpCreateServer = http.createServer.bind(http);
  const patchedHttpCreateServer: typeof http.createServer = (...args) => {
    const server: http.Server = Reflect.apply(originalHttpCreateServer, http, args);
    listenForRequestMetrics(server);
    return server;
  };
  Object.defineProperty(http, 'createServer', {
    configurable: true,
    value: patchedHttpCreateServer,
    writable: true,
  });

  const originalHttpsCreateServer = https.createServer.bind(https);
  const patchedHttpsCreateServer: typeof https.createServer = (...args) => {
    const server: https.Server = Reflect.apply(originalHttpsCreateServer, https, args);
    listenForRequestMetrics(server);
    return server;
  };
  Object.defineProperty(https, 'createServer', {
    configurable: true,
    value: patchedHttpsCreateServer,
    writable: true,
  });
};
