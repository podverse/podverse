import type { MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as managementApiRequests from '@podverse/management-api-requests';

const mockGetConfig = vi.fn();

vi.mock('../../config', () => ({
  getConfig: () => mockGetConfig(),
}));

import { ManagementApiRequestService } from './apiRequestService';

const baseConfig = {
  public: {
    api: {
      ssr: { protocol: 'http', host: 'podverse_local_management_api', port: '3100' },
      client: { protocol: 'http', host: 'localhost', port: '3100' },
      prefix: '/api',
      version: '/v2',
    },
  },
};

type CreateManagementApiClientFn =
  (typeof managementApiRequests)['createManagementApiClientFromConfig'];

describe('ManagementApiRequestService', () => {
  let createClientSpy: MockInstance<CreateManagementApiClientFn>;

  beforeEach(() => {
    mockGetConfig.mockReset();
    mockGetConfig.mockReturnValue(baseConfig);
    createClientSpy = vi.spyOn(managementApiRequests, 'createManagementApiClientFromConfig');
  });

  afterEach(() => {
    createClientSpy.mockRestore();
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('builds an SSR API base with protocol, host, port, prefix, and version', () => {
    new ManagementApiRequestService();

    expect(createClientSpy).toHaveBeenCalledWith({
      config: baseConfig,
      jwt: undefined,
    });
  });

  it('builds a client API base with protocol, host, port, prefix, and version', () => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {},
    });
    new ManagementApiRequestService();

    expect(createClientSpy).toHaveBeenCalledWith({
      config: baseConfig,
      jwt: undefined,
    });
  });
});
