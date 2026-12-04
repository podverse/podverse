import * as crypto from 'node:crypto';
import * as http from 'node:http';

import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

import type { AppConfig } from './config.js';
import { createMcpServer } from './server.js';
import type { ToolRegistry } from './toolgen.js';

function applyCors(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  allowedOrigins: string[]
): void {
  const origin = req.headers.origin;

  if (allowedOrigins.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}

function tokenMatches(provided: string, expected: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  if (providedBuffer.length !== expectedBuffer.length) return false;
  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

function isAuthorized(req: http.IncomingMessage, token: string): boolean {
  if (!token) return true;

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return false;

  return tokenMatches(header.slice('Bearer '.length), token);
}

function transportOptions(config: AppConfig) {
  const allowedHosts = config.httpAllowedHosts;
  const allowedOrigins = config.httpAllowedOrigins.includes('*') ? [] : config.httpAllowedOrigins;
  const enableDnsRebindingProtection = allowedHosts.length > 0 || allowedOrigins.length > 0;

  return {
    sessionIdGenerator: undefined,
    enableDnsRebindingProtection,
    ...(allowedHosts.length > 0 ? { allowedHosts } : {}),
    ...(allowedOrigins.length > 0 ? { allowedOrigins } : {}),
  };
}

async function handleMcpRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  config: AppConfig
): Promise<void> {
  const transport = new StreamableHTTPServerTransport(transportOptions(config));
  const server = createMcpServer(config);

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } finally {
    await transport.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
}

async function handleRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  registry: ToolRegistry,
  config: AppConfig
): Promise<void> {
  applyCors(req, res, config.httpAllowedOrigins);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (url.pathname === '/health') {
    const body = JSON.stringify({
      status: 'ok',
      tools: registry.tools.length,
      uptime: process.uptime(),
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }

  if (url.pathname !== '/mcp' && url.pathname !== '/mcp/') {
    sendJson(res, 404, { error: 'Not Found' });
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (!isAuthorized(req, config.httpAuthToken)) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="podverse-mcp"');
    sendJson(res, 401, { error: 'Unauthorized' });
    return;
  }

  await handleMcpRequest(req, res, config);
}

export async function startHttpServer(
  registry: ToolRegistry,
  config: AppConfig
): Promise<http.Server> {
  const httpServer = http.createServer((req, res) => {
    void handleRequest(req, res, registry, config).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error('HTTP request failed:', message);

      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Internal Server Error' });
      } else {
        res.destroy();
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      httpServer.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      httpServer.off('error', onError);
      resolve();
    };

    httpServer.once('error', onError);
    httpServer.once('listening', onListening);
    httpServer.listen(config.httpPort, config.httpHost);
  });

  httpServer.on('error', (error) => {
    console.error('HTTP server error:', error.message);
  });

  const address = httpServer.address();
  const port = address && typeof address === 'object' ? address.port : config.httpPort;
  console.error(
    `Podverse MCP Server (HTTP, stateless) listening on ${config.httpHost}:${port}/mcp`
  );

  return httpServer;
}
