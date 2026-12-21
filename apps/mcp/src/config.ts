import { createRequire } from 'node:module';
import * as path from 'node:path';

export type TransportMode = 'stdio' | 'http';
export type UpstreamAuthMode = 'auto' | 'apiKey' | 'bearer' | 'none';

export interface AppConfig {
  apiBaseUrl: string;
  openapiFilePath: string;
  openapiUrl: string;
  allowedTags: string[];
  allowedMethods: string[];
  upstreamAuthMode: UpstreamAuthMode;
  upstreamToken: string;
  transport: TransportMode;
  httpHost: string;
  httpPort: number;
  httpAuthToken: string;
  httpAllowedOrigins: string[];
  httpAllowedHosts: string[];
  toolsPageSize: number;
  requestTimeoutMs: number;
  maxResponseBytes: number;
  serverVersion: string;
  mcpRelease: string;
}

const VALID_METHODS = new Set(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']);
const VALID_AUTH_MODES = new Set(['auto', 'apikey', 'bearer', 'none']);

const require = createRequire(import.meta.url);

function readPackageVersion(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || !('version' in value)) {
    return undefined;
  }
  return typeof value.version === 'string' ? value.version : undefined;
}

const packageVersion = readPackageVersion(require('../package.json'));

function parseList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const errors: string[] = [];

  const transportRaw = (env.MCP_TRANSPORT ?? 'stdio').toLowerCase();
  let transport: TransportMode = 'stdio';
  if (transportRaw === 'stdio' || transportRaw === 'http') {
    transport = transportRaw;
  } else {
    errors.push(`Invalid MCP_TRANSPORT "${env.MCP_TRANSPORT}". Expected "stdio" or "http".`);
  }

  const allowedMethods = parseList(env.ALLOWED_METHODS).map((method) => method.toUpperCase());
  const invalidMethods = allowedMethods.filter((method) => !VALID_METHODS.has(method));
  if (invalidMethods.length > 0) {
    errors.push(
      `Invalid ALLOWED_METHODS value(s): ${invalidMethods.join(', ')}. Expected HTTP methods such as GET, POST, PUT, DELETE, PATCH.`
    );
  }

  const authModeValue = (env.PODVERSE_AUTH_MODE ?? 'auto').toLowerCase();
  const apiKey = env.PODVERSE_API_KEY ?? '';
  const bearerToken = env.PODVERSE_BEARER_TOKEN ?? '';
  let upstreamAuthMode: UpstreamAuthMode = 'none';
  let upstreamToken = '';

  if (!VALID_AUTH_MODES.has(authModeValue)) {
    errors.push(
      `Invalid PODVERSE_AUTH_MODE "${env.PODVERSE_AUTH_MODE}". Expected "auto", "apiKey", "bearer", or "none".`
    );
  } else if (authModeValue === 'auto') {
    if (apiKey) {
      upstreamAuthMode = 'apiKey';
      upstreamToken = apiKey;
    } else if (bearerToken) {
      upstreamAuthMode = bearerToken.startsWith('pvk_') ? 'apiKey' : 'bearer';
      upstreamToken = bearerToken;
    } else {
      upstreamAuthMode = 'none';
    }
  } else if (authModeValue === 'apikey') {
    upstreamAuthMode = 'apiKey';
    upstreamToken = apiKey || bearerToken;
  } else if (authModeValue === 'bearer') {
    upstreamAuthMode = 'bearer';
    upstreamToken = bearerToken || apiKey;
  } else {
    upstreamAuthMode = 'none';
  }

  const mcpRelease = (env.MCP_RELEASE ?? '').trim();
  if (mcpRelease.length === 0) {
    errors.push('Missing or empty MCP_RELEASE.');
  }

  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }

  const openapiFilePath = env.OPENAPI_FILE_PATH
    ? /^https?:\/\//i.test(env.OPENAPI_FILE_PATH)
      ? env.OPENAPI_FILE_PATH
      : path.resolve(env.OPENAPI_FILE_PATH)
    : path.resolve(process.cwd(), 'openapi.yml');

  return {
    apiBaseUrl: (env.PODVERSE_API_BASE_URL || 'http://localhost:3000/api/v2').replace(/\/+$/, ''),
    openapiFilePath,
    openapiUrl: env.OPENAPI_URL ?? '',
    allowedTags: parseList(env.ALLOWED_TAGS),
    allowedMethods,
    upstreamAuthMode,
    upstreamToken,
    transport,
    httpHost: env.MCP_HTTP_HOST ?? '0.0.0.0',
    httpPort: parsePositiveInt(env.MCP_HTTP_PORT, 3000),
    httpAuthToken: env.MCP_AUTH_TOKEN ?? '',
    httpAllowedOrigins:
      env.MCP_ALLOWED_ORIGINS !== undefined ? parseList(env.MCP_ALLOWED_ORIGINS) : ['*'],
    httpAllowedHosts: parseList(env.MCP_ALLOWED_HOSTS),
    toolsPageSize: parsePositiveInt(env.MCP_TOOLS_PAGE_SIZE, 128),
    requestTimeoutMs: parsePositiveInt(env.PODVERSE_API_TIMEOUT_MS, 30_000),
    maxResponseBytes: parsePositiveInt(env.PODVERSE_MAX_RESPONSE_BYTES, 1_000_000),
    serverVersion: packageVersion ?? '1.0.0',
    mcpRelease,
  };
}
