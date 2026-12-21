import { redactSecret } from './env.js';

const POLL_INTERVAL_MS = 1000;
const POLL_TIMEOUT_MS = 600_000;
const RETRY_TIMEOUT_MS = 600_000;

export type WeblateRequestOptions = {
  fetchImpl: typeof fetch;
  token: string;
  method?: string;
  body?: NonNullable<RequestInit['body']>;
  json?: unknown;
  onRetry?: (status: number) => void;
};

function isRetryableStatus(status: number): boolean {
  return status === 423 || status === 429;
}

export function joinUrl(base: string, suffix: string): string {
  const normalizedSuffix = suffix.startsWith('/') ? suffix : `/${suffix}`;
  return `${base.replace(/\/$/, '')}${normalizedSuffix}`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function authHeaders(token: string, json: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Token ${token}`,
    Accept: 'application/json',
  };
  if (json) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

async function readErrorText(response: Response, token: string): Promise<string> {
  const text = await response.text();
  return redactSecret(text, token);
}

export async function weblateRequest(
  url: string,
  options: WeblateRequestOptions
): Promise<Response> {
  const method = options.method ?? 'GET';
  const hasJson = options.json !== undefined;
  const started = Date.now();
  let loggedRetry = false;
  while (Date.now() - started < RETRY_TIMEOUT_MS) {
    const response = await options.fetchImpl(url, {
      method,
      headers: authHeaders(options.token, hasJson),
      body: hasJson ? JSON.stringify(options.json) : options.body,
    });
    if (!isRetryableStatus(response.status)) {
      return response;
    }
    if (!loggedRetry) {
      options.onRetry?.(response.status);
      loggedRetry = true;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, POLL_INTERVAL_MS);
    });
  }
  throw new Error(`Weblate request stayed unavailable for ${url}`);
}

export async function weblateJson(
  url: string,
  options: WeblateRequestOptions
): Promise<{ status: number; payload: unknown }> {
  const response = await weblateRequest(url, options);
  if (response.status === 204) {
    return { status: response.status, payload: null };
  }
  const text = await response.text();
  if (!response.ok && response.status !== 202) {
    throw new Error(
      `Weblate request failed (${response.status}) for ${url}: ${redactSecret(text, options.token)}`
    );
  }
  if (text.trim() === '') {
    return { status: response.status, payload: null };
  }
  try {
    const payload: unknown = JSON.parse(text);
    return { status: response.status, payload };
  } catch {
    throw new Error(`Weblate returned non-JSON for ${url}: ${redactSecret(text, options.token)}`);
  }
}

export async function weblateGetAllow404(
  url: string,
  options: WeblateRequestOptions
): Promise<unknown | undefined> {
  const response = await weblateRequest(url, { ...options, method: 'GET' });
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(
      `Weblate request failed (${response.status}) for ${url}: ${await readErrorText(response, options.token)}`
    );
  }
  const payload: unknown = await response.json();
  return payload;
}

export type WeblateTaskState = 'pending' | 'completed' | 'retry';

export async function inspectTask(
  taskUrl: string,
  token: string,
  fetchImpl: typeof fetch
): Promise<WeblateTaskState> {
  const response = await fetchImpl(taskUrl, {
    headers: {
      Authorization: `Token ${token}`,
      Accept: 'application/json',
    },
  });
  if (response.status === 429 || response.status === 423) {
    return 'retry';
  }
  if (!response.ok) {
    throw new Error(`Weblate task poll failed (${response.status}) for ${taskUrl}`);
  }
  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new Error(`Weblate task poll returned a non-object for ${taskUrl}`);
  }
  if (payload.completed !== true) {
    return 'pending';
  }
  const result = payload.result;
  if (isRecord(result) && result.result === false) {
    const detail = typeof result.detail === 'string' ? result.detail : 'task failed';
    throw new Error(`Weblate task failed: ${redactSecret(detail, token)}`);
  }
  return 'completed';
}

export async function pollTask(
  taskUrl: string,
  token: string,
  fetchImpl: typeof fetch
): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < POLL_TIMEOUT_MS) {
    const state = await inspectTask(taskUrl, token, fetchImpl);
    if (state === 'completed') {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, POLL_INTERVAL_MS);
    });
  }
  throw new Error(`Weblate task timed out: ${taskUrl}`);
}

export async function pollTaskUrlIfPresent(
  payload: unknown,
  token: string,
  fetchImpl: typeof fetch
): Promise<void> {
  if (!isRecord(payload)) {
    return;
  }
  const taskUrl = payload.task_url;
  if (typeof taskUrl !== 'string' || taskUrl === '') {
    return;
  }
  await pollTask(taskUrl, token, fetchImpl);
}

export async function listPaginatedResults(
  startUrl: string,
  options: WeblateRequestOptions
): Promise<unknown[]> {
  const items: unknown[] = [];
  let nextUrl: string | undefined = startUrl;
  while (nextUrl !== undefined) {
    const { payload } = await weblateJson(nextUrl, { ...options, method: 'GET' });
    if (Array.isArray(payload)) {
      items.push(...payload);
      nextUrl = undefined;
      continue;
    }
    if (!isRecord(payload) || !Array.isArray(payload.results)) {
      throw new Error(`Weblate list response was not paginated for ${nextUrl}`);
    }
    items.push(...payload.results);
    nextUrl = typeof payload.next === 'string' && payload.next !== '' ? payload.next : undefined;
  }
  return items;
}
