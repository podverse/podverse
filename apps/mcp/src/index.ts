import type { Server } from '@modelcontextprotocol/sdk/server/index.js';

import { loadConfig } from './config.js';
import { startHttpServer } from './http.js';
import { startStdioServer } from './stdio.js';
import type { ToolRegistry } from './toolgen.js';

const startupRegistry: ToolRegistry = { tools: [], routing: new Map() };

function installShutdownHandlers(
  httpServer: Awaited<ReturnType<typeof startHttpServer>> | undefined,
  mcpServer: Server | undefined
): void {
  const shutdown = (signal: string) => {
    console.error(`Received ${signal}, shutting down...`);

    const finish = () => process.exit(0);
    const timeout = setTimeout(() => process.exit(1), 5_000);
    timeout.unref();

    if (httpServer) {
      httpServer.close(finish);
      return;
    }

    if (mcpServer) {
      void mcpServer.close().finally(finish);
      return;
    }

    finish();
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

async function main(): Promise<void> {
  const config = loadConfig();

  console.error(
    `Upstream auth mode: ${config.upstreamAuthMode}${
      config.upstreamToken ? ' (credential configured)' : ' (no credential)'
    }.`
  );

  if (config.transport === 'http') {
    if (!config.httpAuthToken) {
      console.error('Warning: MCP_AUTH_TOKEN is not set. The HTTP endpoint is unauthenticated.');
    }

    const httpServer = await startHttpServer(startupRegistry, config);
    installShutdownHandlers(httpServer, undefined);
  } else {
    const mcpServer = await startStdioServer(config);
    installShutdownHandlers(undefined, mcpServer);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Failed to start server:', message);
  process.exit(1);
});
