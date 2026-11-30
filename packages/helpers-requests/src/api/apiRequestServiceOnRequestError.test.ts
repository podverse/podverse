import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ApiRequestSettledEvent } from './_request.js';
import { ApiRequestService } from './_request.js';

vi.mock('../_request.js', () => ({
  request: vi.fn(),
  requestWithHeaders: vi.fn(),
}));

import { request, requestWithHeaders } from '../_request.js';

const requestMock = vi.mocked(request);
const requestWithHeadersMock = vi.mocked(requestWithHeaders);

type Method = 'apiRequest' | 'apiRequestWithHeaders';

function createService(
  onRequestError?: (error: unknown) => void,
  onRequestSettled?: (event: ApiRequestSettledEvent) => void
): ApiRequestService {
  return new ApiRequestService({
    protocol: 'http',
    host: 'localhost',
    prefix: '',
    version: '/v1',
    ...(onRequestError !== undefined ? { onRequestError } : {}),
    ...(onRequestSettled !== undefined ? { onRequestSettled } : {}),
  });
}

function rejectRequest(method: Method, service: ApiRequestService, error: Error): Promise<unknown> {
  if (method === 'apiRequest') {
    requestMock.mockRejectedValueOnce(error);
    return service.apiRequest({ path: '/auth/sessions' });
  }
  requestWithHeadersMock.mockRejectedValueOnce(error);
  return service.apiRequestWithHeaders({ path: '/auth/sessions' });
}

function resolveRequest(method: Method, service: ApiRequestService): Promise<unknown> {
  if (method === 'apiRequest') {
    requestMock.mockResolvedValueOnce({ status: 200, data: { ok: true } });
    return service.apiRequest({ path: '/auth/sessions' });
  }
  requestWithHeadersMock.mockResolvedValueOnce({
    status: 200,
    data: { ok: true },
    headers: {},
  });
  return service.apiRequestWithHeaders({ path: '/auth/sessions' });
}

describe.each(['apiRequest', 'apiRequestWithHeaders'] as const)('%s onRequestError', (method) => {
  let consoleError: ReturnType<typeof vi.spyOn> | undefined;

  beforeEach(() => {
    requestMock.mockReset();
    requestWithHeadersMock.mockReset();
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError?.mockRestore();
  });

  it('rejects with the same error and reports it once', async () => {
    const error = new Error('refused');
    const onRequestError = vi.fn();
    const service = createService(onRequestError);

    await expect(rejectRequest(method, service, error)).rejects.toBe(error);
    expect(onRequestError).toHaveBeenCalledTimes(1);
    expect(onRequestError).toHaveBeenCalledWith(error);
  });

  it('still rejects with the original error when the listener throws', async () => {
    const error = new Error('refused');
    const onRequestError = vi.fn(() => {
      throw new Error('listener failed');
    });
    const service = createService(onRequestError);

    await expect(rejectRequest(method, service, error)).rejects.toBe(error);
    expect(onRequestError).toHaveBeenCalledTimes(1);
    expect(onRequestError).toHaveBeenCalledWith(error);
  });

  it('does not report a resolved request', async () => {
    const onRequestError = vi.fn();
    const service = createService(onRequestError);

    await expect(resolveRequest(method, service)).resolves.toEqual(
      method === 'apiRequest' ? { ok: true } : { status: 200, data: { ok: true }, headers: {} }
    );
    expect(onRequestError).not.toHaveBeenCalled();
  });

  it('rejects normally when built without the option', async () => {
    const error = new Error('refused');
    const service = createService();

    await expect(rejectRequest(method, service, error)).rejects.toBe(error);
  });
});

describe.each(['apiRequest', 'apiRequestWithHeaders'] as const)('%s onRequestSettled', (method) => {
  beforeEach(() => {
    requestMock.mockReset();
    requestWithHeadersMock.mockReset();
  });

  it('reports a resolved request with status and duration', async () => {
    const onRequestSettled = vi.fn<(event: ApiRequestSettledEvent) => void>();
    const service = createService(undefined, onRequestSettled);

    await resolveRequest(method, service);

    expect(onRequestSettled).toHaveBeenCalledTimes(1);
    const event = onRequestSettled.mock.calls[0]?.[0];
    expect(event?.method).toBe('GET');
    expect(event?.path).toBe('/auth/sessions');
    expect(event?.status).toBe(200);
    expect(typeof event?.durationMs).toBe('number');
  });

  it('reports a failure status and still rejects when the listener throws', async () => {
    const error = Object.assign(new Error('missing'), { response: { status: 404 } });
    const onRequestSettled = vi.fn<(event: ApiRequestSettledEvent) => void>(() => {
      throw new Error('listener failed');
    });
    const service = createService(undefined, onRequestSettled);

    await expect(rejectRequest(method, service, error)).rejects.toBe(error);
    expect(onRequestSettled).toHaveBeenCalledTimes(1);
    expect(onRequestSettled.mock.calls[0]?.[0].status).toBe(404);
  });
});
