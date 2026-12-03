import { createHash } from 'node:crypto';

import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export type RouteAuthMode = 'apiKey' | 'bearer';

export interface RouteContext {
  method: string;
  urlPath: string;
  pathParams: string[];
  queryParams: string[];
  headerParams: string[];
  cookieParams: string[];
  requiredParams: string[];
  bodyParamNames: string[];
  bodyRequiredParams: string[];
  bodyWrapped: boolean;
  hasRequestBody: boolean;
  authModes: RouteAuthMode[];
  requiresAuth: boolean;
}

export interface ToolRegistry {
  tools: Tool[];
  routing: Map<string, RouteContext>;
}

type SecurityRequirement = Record<string, string[]>;

interface OpenApiParameter {
  name?: string;
  in?: string;
  required?: boolean;
  description?: string;
  schema?: Record<string, unknown>;
}

interface OpenApiOperation {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: OpenApiParameter[];
  security?: SecurityRequirement[];
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: Record<string, unknown> }>;
  };
}

export interface OpenApiSpecLike {
  paths?: object;
  security?: SecurityRequirement[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOperation(value: unknown): value is OpenApiOperation {
  return isRecord(value);
}

const HTTP_METHODS = ['get', 'post', 'put', 'delete', 'patch'] as const;
const TOOL_NAME_MAX_LENGTH = 64;

function mergeAllOf(
  schema: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!schema || typeof schema !== 'object') return schema;

  if (!Array.isArray(schema.allOf)) return schema;

  const merged: Record<string, unknown> = { ...schema };
  delete merged.allOf;

  const properties: Record<string, unknown> = {
    ...((schema.properties as Record<string, unknown> | undefined) ?? {}),
  };
  const required = new Set<string>(
    Array.isArray(schema.required)
      ? schema.required.filter((entry): entry is string => typeof entry === 'string')
      : []
  );

  for (const part of schema.allOf) {
    const resolved = mergeAllOf(part as Record<string, unknown> | undefined);
    if (!resolved) continue;

    if (resolved.properties && typeof resolved.properties === 'object') {
      Object.assign(properties, resolved.properties as Record<string, unknown>);
    }
    if (Array.isArray(resolved.required)) {
      for (const entry of resolved.required) {
        if (typeof entry === 'string') required.add(entry);
      }
    }

    for (const [key, value] of Object.entries(resolved)) {
      if (key === 'properties' || key === 'required' || key === 'allOf') continue;
      if (!(key in merged)) merged[key] = value;
    }
  }

  if (Object.keys(properties).length > 0) merged.properties = properties;
  if (required.size > 0) merged.required = [...required];

  return merged;
}

function parameterSchema(param: OpenApiParameter): Record<string, unknown> {
  const schema: Record<string, unknown> =
    param.schema && typeof param.schema === 'object' ? { ...param.schema } : { type: 'string' };

  if (param.description) {
    schema.description = param.description;
  } else if (typeof schema.description !== 'string') {
    schema.description = '';
  }

  return schema;
}

function pathParameterNames(urlPath: string, parameters: OpenApiParameter[]): string[] {
  const names = new Set(
    parameters
      .filter((param) => param.in === 'path' && param.name)
      .map((param) => param.name as string)
  );

  for (const match of urlPath.matchAll(/\{([^}]+)\}/g)) {
    names.add(match[1]);
  }

  return [...names];
}

function mergeParameters(...groups: OpenApiParameter[][]): OpenApiParameter[] {
  const parameters = new Map<string, OpenApiParameter>();

  for (const group of groups) {
    for (const param of group) {
      if (!param?.name || !param.in) continue;
      parameters.set(`${param.in}:${param.name}`, param);
    }
  }

  return [...parameters.values()];
}

function authModesFor(
  operation: OpenApiOperation,
  apiSpec: OpenApiSpecLike
): { authModes: RouteAuthMode[]; requiresAuth: boolean } {
  const security = Array.isArray(operation.security)
    ? operation.security
    : (apiSpec.security ?? []);
  const authModes = new Set<RouteAuthMode>();
  let allowsAnonymous = security.length === 0;

  for (const requirement of security) {
    if (!requirement || typeof requirement !== 'object') continue;
    if (Object.keys(requirement).length === 0) {
      allowsAnonymous = true;
      continue;
    }
    if ('apiKeyAuth' in requirement) authModes.add('apiKey');
    if ('bearerAuth' in requirement) authModes.add('bearer');
  }

  return {
    authModes: [...authModes],
    requiresAuth: !allowsAnonymous,
  };
}

function sanitizeToolName(value: string): string {
  const sanitized = value
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  return sanitized || 'tool';
}

function truncateToolName(name: string): string {
  if (name.length <= TOOL_NAME_MAX_LENGTH) return name;

  const hash = createHash('sha256').update(name).digest('hex').slice(0, 8);
  return `${name.slice(0, TOOL_NAME_MAX_LENGTH - 9)}_${hash}`;
}

function uniqueToolName(base: string, used: Set<string>): string {
  let candidate = truncateToolName(base);
  let suffix = 2;

  while (used.has(candidate)) {
    const suffixText = `_${suffix++}`;
    candidate = `${truncateToolName(base).slice(
      0,
      TOOL_NAME_MAX_LENGTH - suffixText.length
    )}${suffixText}`;
  }

  used.add(candidate);
  return candidate;
}

function toolDescription(operation: OpenApiOperation, method: string, urlPath: string): string {
  const description = typeof operation.description === 'string' ? operation.description.trim() : '';
  const summary = typeof operation.summary === 'string' ? operation.summary.trim() : '';
  const genericSummary = summary === `${method.toUpperCase()} ${urlPath}`;
  const body = [description, genericSummary ? '' : summary]
    .filter((entry) => entry.length > 0)
    .join('\n\n');

  return `${body || `Execute ${method.toUpperCase()} ${urlPath}`}\n\nHTTP: ${method.toUpperCase()} ${urlPath}`;
}

export function generateToolRegistry(
  apiSpec: OpenApiSpecLike,
  allowedTags: string[] = [],
  allowedMethods: string[] = []
): ToolRegistry {
  const tools: Tool[] = [];
  const routing = new Map<string, RouteContext>();
  const usedNames = new Set<string>();
  const paths = apiSpec?.paths ?? {};
  const allowedMethodSet = new Set(allowedMethods.map((method) => method.toUpperCase()));

  for (const [urlPath, pathItem] of Object.entries(paths)) {
    if (!isRecord(pathItem)) continue;

    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (!isOperation(operation)) continue;
      if (allowedMethodSet.size > 0 && !allowedMethodSet.has(method.toUpperCase())) {
        continue;
      }

      const operationTags = Array.isArray(operation.tags) ? operation.tags : [];
      if (allowedTags.length > 0 && !operationTags.some((tag) => allowedTags.includes(tag))) {
        continue;
      }

      const { authModes, requiresAuth } = authModesFor(operation, apiSpec);

      const pathItemParameters = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
      const operationParameters = Array.isArray(operation.parameters) ? operation.parameters : [];
      const parameters = mergeParameters(pathItemParameters, operationParameters);
      const pathParams = pathParameterNames(urlPath, parameters);
      const properties: Record<string, object> = {};
      const required = new Set<string>();
      const queryParams: string[] = [];
      const headerParams: string[] = [];
      const cookieParams: string[] = [];

      for (const param of parameters) {
        if (!param?.name || !param.in) continue;

        properties[param.name] = parameterSchema(param) as object;
        if (param.required) required.add(param.name);

        if (param.in === 'query') queryParams.push(param.name);
        if (param.in === 'header') headerParams.push(param.name);
        if (param.in === 'cookie') cookieParams.push(param.name);
      }

      for (const name of pathParams) {
        if (!(name in properties)) {
          properties[name] = {
            type: 'string',
            description: `Path parameter ${name}`,
          };
        }
        required.add(name);
      }

      const bodySchema = mergeAllOf(operation.requestBody?.content?.['application/json']?.schema);
      let bodyWrapped = false;
      let bodyParamNames: string[] = [];
      let bodyRequiredParams: string[] = [];
      const hasRequestBody = Boolean(bodySchema);

      if (bodySchema) {
        const bodyProperties =
          bodySchema.properties &&
          typeof bodySchema.properties === 'object' &&
          Object.keys(bodySchema.properties).length > 0
            ? (bodySchema.properties as Record<string, unknown>)
            : undefined;

        if (bodyProperties) {
          for (const [propName, propSchema] of Object.entries(bodyProperties)) {
            properties[propName] = propSchema as object;
          }
          bodyParamNames = Object.keys(bodyProperties);
          bodyRequiredParams = Array.isArray(bodySchema.required)
            ? bodySchema.required.filter((entry): entry is string => typeof entry === 'string')
            : [];
          for (const name of bodyRequiredParams) required.add(name);
        } else if (
          operation.requestBody?.required ||
          bodySchema.type !== 'object' ||
          Array.isArray(bodySchema.required)
        ) {
          properties.body = {
            ...bodySchema,
            description: (bodySchema.description as string | undefined) ?? 'JSON request body',
          };
          bodyWrapped = true;
          bodyParamNames = ['body'];
          bodyRequiredParams = Array.isArray(bodySchema.required)
            ? bodySchema.required.filter((entry): entry is string => typeof entry === 'string')
            : [];
          if (operation.requestBody?.required) required.add('body');
        }
      }

      const baseName = sanitizeToolName(operation.operationId || `${method}_${urlPath}`);
      const toolName = uniqueToolName(baseName, usedNames);

      tools.push({
        name: toolName,
        description: toolDescription(operation, method, urlPath),
        inputSchema: {
          type: 'object',
          properties,
          required: [...required],
        },
        annotations: {
          title: `${method.toUpperCase()} ${urlPath}`,
          readOnlyHint: method === 'get',
          destructiveHint: method === 'delete',
          idempotentHint: method === 'get' || method === 'put' || method === 'delete',
          openWorldHint: false,
        },
      });

      routing.set(toolName, {
        method,
        urlPath,
        pathParams,
        queryParams,
        headerParams,
        cookieParams,
        requiredParams: [...required],
        bodyParamNames,
        bodyRequiredParams,
        bodyWrapped,
        hasRequestBody,
        authModes,
        requiresAuth,
      });
    }
  }

  return { tools, routing };
}

export interface ToolPage {
  tools: Tool[];
  nextCursor?: string;
}

export function paginateTools(
  tools: Tool[],
  cursor: string | undefined,
  pageSize: number
): ToolPage {
  let start = 0;

  if (cursor !== undefined && cursor !== '') {
    if (!/^\d+$/.test(cursor)) throw new Error('Invalid cursor');
    start = Number.parseInt(cursor, 10);
    if (start > tools.length) throw new Error('Invalid cursor');
  }

  const end = Math.min(start + pageSize, tools.length);
  return {
    tools: tools.slice(start, end),
    ...(end < tools.length ? { nextCursor: String(end) } : {}),
  };
}
