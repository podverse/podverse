import type { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import type { AppConfig } from './config.js';
import { createMcpServer } from './server.js';

export async function startStdioServer(config: AppConfig): Promise<Server> {
  const server = createMcpServer(config);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('Podverse MCP Server (stdio) started.');

  return server;
}
