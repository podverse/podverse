import type { RouteContext } from './toolgen.js';

export type UpstreamAuthMode = 'auto' | 'apiKey' | 'bearer' | 'none';

export interface ApiClientConfig {
  apiBaseUrl: string;
  upstreamAuthMode: UpstreamAuthMode;
  upstreamToken: string;
  requestTimeoutMs: number;
  maxResponseBytes: number;
}

export interface ToolContent {
  type: 'text';
  text: string;
}

export interface ToolResult {
  content: ToolContent[];
  isError?: boolean;
}

export interface BuiltRequest {
  url: string;
  init: RequestInit;
}

function appendQuery(query: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) return;

  if (Array.isArray(value)) {
    for (const entry of value) appendQuery(query, key, entry);
    return;
  }

  if (typeof value === 'object') {
    query.append(key, JSON.stringify(value));
    return;
  }

  query.append(key, String(value));
}

function selectUpstreamAuth(
  route: RouteContext,
  config: ApiClientConfig
): { mode: 'apiKey' | 'bearer' | 'none'; token: string } {
  const token = config.upstreamToken;
  let mode: 'apiKey' | 'bearer' | 'none';

  if (config.upstreamAuthMode === 'auto') {
    if (!token) {
      mode = 'none';
    } else {
      mode = token.startsWith('pvk_') ? 'apiKey' : 'bearer';
    }
  } else {
    mode = config.upstreamAuthMode;
  }

  if (!token) {
    mode = 'none';
  }

  if (mode === 'none') {
    if (route.requiresAuth) {
      const expected = route.authModes.length > 0 ? route.authModes.join(' or ') : 'session cookie';
      throw new Error(
        `This tool requires upstream ${expected} authentication, but no upstream credential is configured.`
      );
    }
    return { mode: 'none', token: '' };
  }

  if (route.authModes.includes(mode)) {
    return { mode, token };
  }

  if (!route.requiresAuth) {
    return { mode: 'none', token: '' };
  }

  const expected = route.authModes.length > 0 ? route.authModes.join(' or ') : 'session cookie';
  throw new Error(
    `This tool requires upstream ${expected} authentication, but the configured credential is ${mode}.`
  );
}

export function buildApiRequest(
  route: RouteContext,
  args: Record<string, unknown>,
  config: ApiClientConfig
): BuiltRequest {
  const remaining: Record<string, unknown> = { ...args };
  const missing = route.requiredParams.filter(
    (name) => remaining[name] === undefined || remaining[name] === null || remaining[name] === ''
  );

  if (missing.length > 0) {
    throw new Error(`Missing required argument(s): ${missing.join(', ')}`);
  }

  if (
    route.bodyWrapped &&
    remaining.body !== undefined &&
    remaining.body !== null &&
    typeof remaining.body === 'object' &&
    !Array.isArray(remaining.body)
  ) {
    const body = remaining.body as Record<string, unknown>;
    const missingBody = route.bodyRequiredParams.filter(
      (name) => body[name] === undefined || body[name] === null
    );
    if (missingBody.length > 0) {
      throw new Error(`Missing required body field(s): ${missingBody.join(', ')}`);
    }
  }

  let urlPath = route.urlPath;
  for (const name of route.pathParams) {
    const value = remaining[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    urlPath = urlPath.replaceAll(`{${name}}`, encodeURIComponent(String(value)));
    delete remaining[name];
  }

  const query = new URLSearchParams();
  for (const name of route.queryParams) {
    const value = remaining[name];
    appendQuery(query, name, value);
    delete remaining[name];
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  const auth = selectUpstreamAuth(route, config);
  if (auth.mode !== 'none') {
    headers.Authorization = `Bearer ${auth.token}`;
  }

  for (const name of route.headerParams) {
    const value = remaining[name];
    if (value !== undefined && value !== null) {
      headers[name] = String(value);
    }
    delete remaining[name];
  }

  const cookies: string[] = [];
  for (const name of route.cookieParams) {
    const value = remaining[name];
    if (value !== undefined && value !== null) {
      cookies.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
    }
    delete remaining[name];
  }
  if (cookies.length > 0) headers.Cookie = cookies.join('; ');

  const method = route.method.toUpperCase();
  let body: unknown;

  if (method === 'GET' || method === 'HEAD') {
    for (const [key, value] of Object.entries(remaining)) {
      appendQuery(query, key, value);
    }
  } else if (route.bodyWrapped) {
    body = remaining.body;
    delete remaining.body;
  } else if (route.hasRequestBody) {
    body = remaining;
  }

  const queryString = query.toString();
  const url = `${config.apiBaseUrl}${urlPath}${queryString ? `?${queryString}` : ''}`;
  const init: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(config.requestTimeoutMs),
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  return { url, init };
}

export async function readResponseText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let result = '';
  let total = 0;
  let truncated = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    if (total + value.byteLength > maxBytes) {
      const remaining = maxBytes - total;
      if (remaining > 0) {
        result += decoder.decode(value.subarray(0, remaining), {
          stream: true,
        });
      }
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }

    total += value.byteLength;
    result += decoder.decode(value, { stream: true });
  }

  result += decoder.decode();
  return truncated ? `${result}\n...[truncated at ${maxBytes} bytes]` : result;
}

export async function executeApiCall(
  route: RouteContext,
  args: Record<string, unknown>,
  config: ApiClientConfig
): Promise<ToolResult> {
  try {
    const { url, init } = buildApiRequest(route, args, config);
    const response = await fetch(url, init);
    const text = await readResponseText(response, config.maxResponseBytes);

    let parsed: unknown = text;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) {
      const details = typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2);
      return {
        content: [
          {
            type: 'text',
            text: `API Request Failed. Status: ${response.status}. Response: ${details}`,
          },
        ],
        isError: true,
      };
    }

    const rendered =
      text.length === 0
        ? `HTTP ${response.status} ${response.statusText}`.trim()
        : typeof parsed === 'string'
          ? parsed
          : JSON.stringify(parsed, null, 2);

    return { content: [{ type: 'text', text: rendered }] };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: 'text', text: `Network or Execution Error: ${message}` }],
      isError: true,
    };
  }
}
