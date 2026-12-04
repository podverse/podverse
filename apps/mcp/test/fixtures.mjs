export function makeSpec() {
  return {
    security: [{ bearerAuth: [] }, { cookieAuth: [] }],
    paths: {
      '/items/{id}': {
        get: {
          operationId: 'getItem',
          summary: 'GET /items/{id}',
          description: 'Fetch one item.',
          tags: ['items'],
          security: [],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
            {
              name: 'medium',
              in: 'query',
              required: true,
              description: 'Media type',
              schema: { type: 'string', enum: ['podcasts', 'videos'] },
            },
            {
              name: 'page',
              in: 'query',
              schema: { type: 'integer', minimum: 1 },
            },
            {
              name: 'ids',
              in: 'query',
              schema: { type: 'array', items: { type: 'string' } },
            },
            {
              name: 'x-trace',
              in: 'header',
              schema: { type: 'string' },
            },
            {
              name: 'session',
              in: 'cookie',
              schema: { type: 'string' },
            },
          ],
        },
        delete: {
          operationId: 'deleteItem',
          tags: ['items'],
          description: 'Delete one item.',
          security: [{ bearerAuth: [] }, { cookieAuth: [] }, { apiKeyAuth: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
        },
      },
      '/items': {
        post: {
          operationId: 'createItem',
          tags: ['items'],
          description: 'Create an item.',
          parameters: [
            {
              name: 'notify',
              in: 'query',
              schema: { type: 'boolean' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name'],
                  properties: {
                    name: { type: 'string', description: 'Name' },
                    tags: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/allof': {
        post: {
          operationId: 'allOfBody',
          tags: ['items'],
          description: 'Create with an allOf body.',
          security: [{ apiKeyAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    {
                      type: 'object',
                      required: ['a'],
                      properties: { a: { type: 'string' } },
                    },
                    {
                      type: 'object',
                      properties: { b: { type: 'integer' } },
                    },
                  ],
                },
              },
            },
          },
        },
      },
      '/raw-body': {
        post: {
          operationId: 'rawBody',
          tags: ['items'],
          description: 'Send a raw array body.',
          security: [{}, { apiKeyAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
            },
          },
        },
      },
      '/other': {
        parameters: [
          {
            name: 'lang',
            in: 'query',
            schema: { type: 'string' },
          },
        ],
        get: {
          operationId: 'other',
          tags: ['other'],
          description: 'Other endpoint.',
        },
      },
      '/long': {
        get: {
          operationId: 'x'.repeat(80),
          tags: ['long'],
          description: 'Long operation id.',
        },
      },
      '/dup1': {
        get: {
          operationId: 'duplicateTool',
          tags: ['dup'],
          description: 'First duplicate.',
        },
      },
      '/dup2': {
        get: {
          operationId: 'duplicateTool',
          tags: ['dup'],
          description: 'Second duplicate.',
        },
      },
    },
  };
}

export function makeConfig(overrides = {}) {
  return {
    apiBaseUrl: 'http://api.test',
    openapiFilePath: 'openapi.yml',
    openapiUrl: '',
    allowedTags: [],
    allowedMethods: [],
    upstreamAuthMode: 'auto',
    upstreamToken: 'upstream-token',
    transport: 'http',
    httpHost: '127.0.0.1',
    httpPort: 0,
    httpAuthToken: 'secret',
    httpAllowedOrigins: ['*'],
    httpAllowedHosts: [],
    toolsPageSize: 2,
    requestTimeoutMs: 1000,
    maxResponseBytes: 1000,
    serverVersion: 'test',
    mcpRelease: 'X.Y.Z-staging.N',
    ...overrides,
  };
}

export function initializeBody(id = 1) {
  return {
    jsonrpc: '2.0',
    id,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0.0' },
    },
  };
}

export function parseSse(text) {
  const data = text
    .split('\n')
    .filter((line) => line.startsWith('data: '))
    .map((line) => line.slice('data: '.length));

  if (data.length === 0) throw new Error(`No SSE data in: ${text}`);
  return JSON.parse(data[data.length - 1]);
}
