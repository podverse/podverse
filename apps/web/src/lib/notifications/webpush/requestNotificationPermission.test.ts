import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CreateAccountWebPushDeviceParams,
  UpdateAccountWebPushDeviceParams,
} from '@podverse/helpers';
import { ApiRequestService } from '@podverse/helpers-requests';

import { getConfig } from '../../../config';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { requestNotificationPermission } from './requestNotificationPermission';
import { buildWebPushServiceWorkerUrl } from './webPushServiceWorkerUrl';

// Only the webpush device-register branch matters here, so we stub the browser push flow and the two
// module deps the SUT reads. The real `parseMembershipGateError` (@podverse/helpers-requests) runs so the
// membership-403 detection stays in sync with production.
vi.mock('../../../config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../config')>();
  return {
    ...actual,
    getConfig: vi.fn(actual.getConfig),
  };
});
vi.mock('../../../factories/apiRequestService', () => ({
  getApiRequestService: vi.fn(),
  getClientApiBaseUrl: vi.fn(() => 'http://localhost:4030/api/v2'),
}));
vi.mock('@podverse/helpers-browser', () => ({
  urlBase64ToUint8Array: () => new Uint8Array([1, 2, 3]),
}));

describe('requestNotificationPermission — membership gating on device register', () => {
  const alertMock = vi.fn();
  let create: ReturnType<typeof vi.fn<(params: CreateAccountWebPushDeviceParams) => Promise<void>>>;
  let update: ReturnType<typeof vi.fn<(params: UpdateAccountWebPushDeviceParams) => Promise<void>>>;
  let register: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    create = vi
      .fn<(params: CreateAccountWebPushDeviceParams) => Promise<void>>()
      .mockResolvedValue(undefined);
    update = vi
      .fn<(params: UpdateAccountWebPushDeviceParams) => Promise<void>>()
      .mockResolvedValue(undefined);

    const config = getConfig();
    vi.mocked(getConfig).mockReturnValue({
      ...config,
      public: {
        ...config.public,
        notifications: {
          ...config.public.notifications,
          webpush: {
            ...config.public.notifications.webpush,
            vapidPublicKey: 'test-vapid-key',
          },
        },
      },
    });

    const apiRequestService = new ApiRequestService({
      protocol: 'http',
      host: 'localhost',
      port: '4030',
      prefix: '/api',
      version: '/v2',
    });
    vi.spyOn(apiRequestService, 'reqAccountWebPushDeviceCreate').mockImplementation(
      async (params) => {
        await create(params);
        return {
          id: 1,
          account_id: 1,
          endpoint: params.endpoint,
          p256dh: params.p256dh,
          auth: params.auth,
          locale: 'en-US',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        };
      }
    );
    vi.spyOn(apiRequestService, 'reqAccountWebPushDeviceUpdate').mockImplementation(
      async (params) => {
        await update(params);
        return {
          id: 1,
          account_id: 1,
          endpoint: params.endpoint,
          p256dh: params.p256dh,
          auth: params.auth,
          locale: 'en-US',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        };
      }
    );
    vi.mocked(getApiRequestService).mockReturnValue(apiRequestService);

    const subscription = {
      toJSON: () => ({
        endpoint: 'https://push.example/ep',
        keys: { p256dh: 'p256', auth: 'auth' },
      }),
    };
    const registration = {
      pushManager: { subscribe: vi.fn().mockResolvedValue(subscription) },
    };
    register = vi.fn().mockResolvedValue(registration);
    Object.defineProperty(globalThis.navigator, 'serviceWorker', {
      configurable: true,
      value: {
        register,
        ready: Promise.resolve(registration),
      },
    });

    vi.stubGlobal('Notification', {
      permission: 'granted',
      requestPermission: vi.fn().mockResolvedValue('granted'),
    });
    vi.stubGlobal('alert', alertMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    Reflect.deleteProperty(globalThis.navigator, 'serviceWorker');
  });

  it('returns true when the member-gated device register succeeds', async () => {
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(alertMock).not.toHaveBeenCalled();
    expect(register).toHaveBeenCalledWith(
      buildWebPushServiceWorkerUrl('http://localhost:4030/api/v2')
    );
  });

  it('rethrows a membership 403 (so callers can open the membership modal) instead of alerting', async () => {
    const membershipError = {
      response: {
        status: 403,
        data: {
          i18nKey: 'membership.membership_expired',
          code: 'membership_expired',
          renewPath: '/membership/renew',
        },
      },
    };
    create.mockRejectedValue(membershipError);
    update.mockRejectedValue(membershipError);

    await expect(requestNotificationPermission()).rejects.toBe(membershipError);
    expect(alertMock).not.toHaveBeenCalled();
  });

  it('keeps the generic alert and resolves false for a non-membership device-register failure', async () => {
    const genericError = { response: { status: 500, data: {} } };
    create.mockRejectedValue(genericError);
    update.mockRejectedValue(genericError);

    await expect(requestNotificationPermission()).resolves.toBe(false);
    expect(alertMock).toHaveBeenCalledTimes(1);
  });

  it('skips the alert when the caller is registering without a prompt', async () => {
    const genericError = { response: { status: 500, data: {} } };
    create.mockRejectedValue(genericError);
    update.mockRejectedValue(genericError);

    await expect(requestNotificationPermission({ quiet: true })).resolves.toBe(false);
    expect(alertMock).not.toHaveBeenCalled();
  });
});
