/**
 * Builds a log-safe summary for outbound HTTP failures (Axios-compatible errors).
 *
 * Never reads response bodies or request configs that may contain secrets (headers / auth payloads).
 */

function firstHeader(headers: Record<string, unknown>, nameLower: string): string | undefined {
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === nameLower) {
      const v = headers[key];
      if (typeof v === 'string' && v.trim() !== '') {
        return v;
      }
      if (Array.isArray(v) && typeof v[0] === 'string') {
        return v[0];
      }
    }
  }
  return undefined;
}

/** Supports plain objects and Axios-style headers with `.get()`. */
function readIncomingHeader(headers: unknown, canonicalName: string): string | undefined {
  if (!headers || typeof headers !== 'object') {
    return undefined;
  }
  const lower = canonicalName.toLowerCase();
  const getter = Reflect.get(headers, 'get');
  if (typeof getter === 'function') {
    const direct =
      getter.call(headers, canonicalName) ??
      getter.call(headers, lower) ??
      getter.call(headers, lower.toUpperCase());
    if (typeof direct === 'string' && direct.trim() !== '') {
      return direct;
    }
  }
  const headerRecord: Record<string, unknown> = {};
  for (const key of Object.keys(headers)) {
    headerRecord[key] = Reflect.get(headers, key);
  }
  return firstHeader(headerRecord, lower);
}

function pickCorrelationId(headers: unknown): string | undefined {
  const ids = ['x-request-id', 'x-correlation-id', 'correlation-id', 'request-id'] as const;
  for (const id of ids) {
    const v = readIncomingHeader(headers, id);
    if (v !== undefined) {
      return v;
    }
  }
  return undefined;
}

function summarizeUrl(urlStr: string): Record<string, unknown> {
  try {
    const u = new URL(urlStr);
    const endpointClass = `${u.host}${u.pathname}`;
    return {
      endpointHost: u.host,
      endpointPath: u.pathname,
      endpointClass,
    };
  } catch {
    const sansQuery = urlStr.split('?')[0] ?? urlStr;
    return {
      endpointClass: sansQuery.slice(0, 200),
    };
  }
}

export type SummarizeUpstreamHttpErrorContext = {
  /** Full request URL — used only to derive host/pathname (query string is ignored). */
  requestUrl?: string;
};

/**
 * Summary suitable for JSON.stringify into log lines — no upstream response bodies or credentials.
 */
export function summarizeUpstreamHttpErrorForLog(
  error: unknown,
  context?: SummarizeUpstreamHttpErrorContext
): Record<string, unknown> {
  const summary: Record<string, unknown> = {};

  const message =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'message') : undefined;
  if (typeof message === 'string') {
    summary.message = message;
  }

  const code = typeof error === 'object' && error !== null ? Reflect.get(error, 'code') : undefined;
  if (typeof code === 'string') {
    summary.code = code;
  }

  const response =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'response') : undefined;
  const httpStatus =
    typeof response === 'object' && response !== null ? Reflect.get(response, 'status') : undefined;
  if (typeof httpStatus === 'number') {
    summary.httpStatus = httpStatus;
  }

  const responseHeaders =
    typeof response === 'object' && response !== null
      ? Reflect.get(response, 'headers')
      : undefined;
  const cid = pickCorrelationId(responseHeaders);
  if (cid !== undefined) {
    summary.correlationId = cid;
  }

  const config =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'config') : undefined;
  const configUrl =
    typeof config === 'object' && config !== null ? Reflect.get(config, 'url') : undefined;
  const rawUrl =
    typeof context?.requestUrl === 'string'
      ? context.requestUrl
      : typeof configUrl === 'string'
        ? configUrl
        : undefined;

  if (rawUrl !== undefined) {
    Object.assign(summary, summarizeUrl(rawUrl));
  }

  const method =
    typeof config === 'object' && config !== null ? Reflect.get(config, 'method') : undefined;
  if (typeof method === 'string') {
    summary.method = method.toUpperCase();
  }

  return summary;
}
