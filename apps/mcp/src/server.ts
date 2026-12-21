import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import type { CallToolResult, ListToolsResult } from '@modelcontextprotocol/sdk/types.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import type { AppConfig } from './config.js';
import { loadOpenApiSpec } from './openapi.js';
import { executeApiCall } from './request.js';
import type { ToolRegistry } from './toolgen.js';
import { generateToolRegistry, paginateTools } from './toolgen.js';

const WAIT_MESSAGE =
  'Podverse MCP is waiting for MCP_RELEASE to match the API release and for the live spec to load. This tool was not called.';

function readMetaRelease(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }

  for (const [key, value] of Object.entries(body)) {
    if (key === 'release' && typeof value === 'string') {
      return value;
    }
  }

  return undefined;
}

async function loadLiveRegistry(config: AppConfig): Promise<ToolRegistry | undefined> {
  try {
    const response = await fetch(`${config.apiBaseUrl}/meta`, {
      signal: AbortSignal.timeout(config.requestTimeoutMs),
    });
    if (!response.ok) {
      return undefined;
    }
    const payload: unknown = await response.json();
    const release = readMetaRelease(payload);
    if (release === undefined || release !== config.mcpRelease) {
      return undefined;
    }
  } catch {
    return undefined;
  }

  try {
    const spec = await loadOpenApiSpec(`${config.apiBaseUrl}/docs.yaml`, config.requestTimeoutMs);
    return generateToolRegistry(spec, config.allowedTags, config.allowedMethods);
  } catch {
    return undefined;
  }
}

export function createMcpServer(config: AppConfig): Server {
  const server = new Server(
    {
      name: 'podverse-mcp-bridge',
      version: config.serverVersion,
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async (request): Promise<ListToolsResult> => {
    const registry = await loadLiveRegistry(config);
    if (registry === undefined) {
      return { tools: [] };
    }
    const page = paginateTools(registry.tools, request.params?.cursor, config.toolsPageSize);
    return {
      tools: page.tools,
      ...(page.nextCursor !== undefined ? { nextCursor: page.nextCursor } : {}),
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request): Promise<CallToolResult> => {
    const toolName = request.params.name;
    const registry = await loadLiveRegistry(config);
    if (registry === undefined) {
      return {
        content: [{ type: 'text', text: WAIT_MESSAGE }],
        isError: true,
      };
    }

    const routeContext = registry.routing.get(toolName);
    if (!routeContext) {
      return {
        content: [{ type: 'text', text: `Unknown tool: ${toolName}` }],
        isError: true,
      };
    }

    const result = await executeApiCall(routeContext, request.params.arguments ?? {}, config);
    return {
      content: result.content,
      ...(result.isError !== undefined ? { isError: result.isError } : {}),
    };
  });

  return server;
}
