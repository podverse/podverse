import { beforeEach, describe, expect, it, vi } from 'vitest';

const { cookieJar, apiRequestMock } = vi.hoisted(() => ({
  cookieJar: new Map<string, string>(),
  apiRequestMock: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value === undefined ? undefined : { name, value };
    },
  }),
}));

vi.mock('../requests/apiRequestService.js', () => ({
  ManagementApiRequestService: class {
    apiRequest = apiRequestMock;
  },
}));

import {
  getManagementAuthService,
  getManagementJwtFromCookies,
  getManagementSession,
  getManagementSessionUser,
  MANAGEMENT_AUTH_COOKIE_NAME,
} from './serverManagementSession.js';

const mockUser = {
  id: 1,
  id_text: 'abc',
  email: 'abc@example.com',
  username: null,
  role: 'superuser',
  permissions: {
    feeds_crud: 15,
    feed_takedown_reasons_crud: 15,
    admins_crud: 15,
    stats_crud: 15,
  },
};

describe('getManagementJwtFromCookies', () => {
  beforeEach(() => {
    cookieJar.clear();
  });

  it('returns undefined when the auth cookie is absent', async () => {
    await expect(getManagementJwtFromCookies()).resolves.toBeUndefined();
  });

  it('returns the cookie value when present', async () => {
    cookieJar.set(MANAGEMENT_AUTH_COOKIE_NAME, 'jwt-token');
    await expect(getManagementJwtFromCookies()).resolves.toBe('jwt-token');
  });
});

describe('getManagementSession', () => {
  beforeEach(() => {
    cookieJar.clear();
    apiRequestMock.mockReset();
  });

  it('returns null when the auth cookie is absent', async () => {
    await expect(getManagementSession()).resolves.toBeNull();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('returns user, token, and service when /auth/me succeeds', async () => {
    cookieJar.set(MANAGEMENT_AUTH_COOKIE_NAME, 'jwt-token');
    apiRequestMock.mockResolvedValue(mockUser);

    const session = await getManagementSession();
    expect(session?.user).toEqual(mockUser);
    expect(session?.token).toBe('jwt-token');
    expect(session?.service).toBeDefined();
    expect(apiRequestMock).toHaveBeenCalledWith({
      path: '/auth/me',
      method: 'GET',
    });
  });

  it('returns null when /auth/me responds with 401', async () => {
    cookieJar.set(MANAGEMENT_AUTH_COOKIE_NAME, 'expired');
    apiRequestMock.mockRejectedValue({ response: { status: 401 } });

    await expect(getManagementSession()).resolves.toBeNull();
  });
});

describe('getManagementAuthService', () => {
  beforeEach(() => {
    cookieJar.clear();
    apiRequestMock.mockReset();
  });

  it('returns null when there is no session', async () => {
    await expect(getManagementAuthService()).resolves.toBeNull();
  });

  it('returns user and service when the session is valid', async () => {
    cookieJar.set(MANAGEMENT_AUTH_COOKIE_NAME, 'jwt-token');
    apiRequestMock.mockResolvedValue(mockUser);

    const auth = await getManagementAuthService();
    expect(auth?.user).toEqual(mockUser);
    expect(auth?.service).toBeDefined();
  });
});

describe('getManagementSessionUser', () => {
  beforeEach(() => {
    cookieJar.clear();
    apiRequestMock.mockReset();
  });

  it('returns null when the auth cookie is absent', async () => {
    await expect(getManagementSessionUser()).resolves.toBeNull();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('returns the user when the cookie is present and /auth/me succeeds', async () => {
    cookieJar.set(MANAGEMENT_AUTH_COOKIE_NAME, 'jwt-token');
    apiRequestMock.mockResolvedValue(mockUser);

    await expect(getManagementSessionUser()).resolves.toEqual(mockUser);
    expect(apiRequestMock).toHaveBeenCalledWith({
      path: '/auth/me',
      method: 'GET',
    });
  });

  it('returns null when /auth/me responds with 401', async () => {
    cookieJar.set(MANAGEMENT_AUTH_COOKIE_NAME, 'expired');
    apiRequestMock.mockRejectedValue({ response: { status: 401 } });

    await expect(getManagementSessionUser()).resolves.toBeNull();
  });
});
