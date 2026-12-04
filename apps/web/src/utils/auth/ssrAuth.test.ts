import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AUTH_SESSION_ENDED_CODE, AuthCookieName } from '@podverse/helpers';

const TERMS_VERSION = '2026-11-01';

const { cookieJar, reqAuthMeMock, reqAuthCheckSessionMock, getSSRApiRequestServiceMock } =
  vi.hoisted(() => {
    const reqAuthMeMock = vi.fn();
    const reqAuthCheckSessionMock = vi.fn();
    return {
      cookieJar: new Map<string, string>(),
      reqAuthMeMock,
      reqAuthCheckSessionMock,
      getSSRApiRequestServiceMock: vi.fn((jwt?: string | null) => ({
        jwt,
        reqAuthMe: reqAuthMeMock,
        reqAuthCheckSession: reqAuthCheckSessionMock,
      })),
    };
  });

const { getConfigResolvedMock } = vi.hoisted(() => ({
  getConfigResolvedMock: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value === undefined ? undefined : { name, value };
    },
  }),
}));

vi.mock('../../factories/apiRequestService', () => ({
  getSSRApiRequestService: getSSRApiRequestServiceMock,
}));

vi.mock('../../config/loadPublicClientConfig.server', () => ({
  getConfigResolved: getConfigResolvedMock,
}));

import { getSSRApiRequestServiceFromCookie, getSSRAuthService, getSSRAuthState } from './ssrAuth';

const accountWithTerms = (termsVersion: string) => ({
  id: 7,
  id_text: 'viewer-7',
  account_terms_acceptance: { terms_version: termsVersion },
});

const httpError = (status: number, data?: unknown) => ({ response: { status, data } });

describe('ssrAuth', () => {
  beforeEach(() => {
    cookieJar.clear();
    reqAuthMeMock.mockReset();
    reqAuthCheckSessionMock.mockReset();
    getSSRApiRequestServiceMock.mockClear();
    getConfigResolvedMock.mockReset();
    getConfigResolvedMock.mockResolvedValue({
      public: { legal: { terms: { version: TERMS_VERSION } } },
    });
  });

  it('When the request has no auth cookie, the viewer is signed out and no request or config load happens.', async () => {
    await expect(getSSRAuthState()).resolves.toEqual({
      status: 'signed_out',
      account: null,
      sessionEndedNotice: null,
    });

    const authService = await getSSRAuthService();
    expect(authService.isValidAuthSession).toBe(false);
    expect(authService.termsAcceptanceRequired).toBe(false);

    expect(reqAuthMeMock).not.toHaveBeenCalled();
    expect(reqAuthCheckSessionMock).not.toHaveBeenCalled();
    expect(getConfigResolvedMock).not.toHaveBeenCalled();
  });

  it('When /auth/me answers with current terms, the viewer is signed in, terms are not required, and the session check is never called.', async () => {
    cookieJar.set(AuthCookieName, 'token-1');
    const account = accountWithTerms(TERMS_VERSION);
    reqAuthMeMock.mockResolvedValue(account);

    await expect(getSSRAuthState()).resolves.toEqual({
      status: 'signed_in',
      account,
      sessionEndedNotice: null,
    });

    const authService = await getSSRAuthService();
    expect(authService.isValidAuthSession).toBe(true);
    expect(authService.termsAcceptanceRequired).toBe(false);
    expect(authService.ssrApiRequestService).toMatchObject({ jwt: 'token-1' });
    expect(reqAuthCheckSessionMock).not.toHaveBeenCalled();
  });

  it('When /auth/me answers with outdated terms, the auth service reports that terms acceptance is required.', async () => {
    cookieJar.set(AuthCookieName, 'token-1');
    reqAuthMeMock.mockResolvedValue(accountWithTerms('2025-01-01'));

    const authService = await getSSRAuthService();
    expect(authService.isValidAuthSession).toBe(true);
    expect(authService.termsAcceptanceRequired).toBe(true);
  });

  it('When /auth/me answers 401 with a session-ended body, the viewer is signed out with the parsed notice.', async () => {
    cookieJar.set(AuthCookieName, 'token-1');
    reqAuthMeMock.mockRejectedValue(
      httpError(401, { code: AUTH_SESSION_ENDED_CODE, notice: 'signed_out_elsewhere' })
    );

    await expect(getSSRAuthState()).resolves.toEqual({
      status: 'signed_out',
      account: null,
      sessionEndedNotice: 'signed_out_elsewhere',
    });

    const authService = await getSSRAuthService();
    expect(authService.isValidAuthSession).toBe(false);
    expect(authService.termsAcceptanceRequired).toBe(false);
    expect(authService.ssrApiRequestService).toMatchObject({ jwt: 'token-1' });
  });

  it('When /auth/me answers 500, the state is unknown and carries the error, and the auth service reports no valid session.', async () => {
    cookieJar.set(AuthCookieName, 'token-1');
    const error = httpError(500);
    reqAuthMeMock.mockRejectedValue(error);

    const authState = await getSSRAuthState();
    expect(authState).toMatchObject({ status: 'unknown', account: null, sessionEndedNotice: null });
    expect(authState.status === 'unknown' ? authState.error : undefined).toBe(error);

    const authService = await getSSRAuthService();
    expect(authService.isValidAuthSession).toBe(false);
    expect(authService.termsAcceptanceRequired).toBe(false);
  });

  it('The cookie request service carries the token and makes no request.', async () => {
    cookieJar.set(AuthCookieName, 'token-1');

    await expect(getSSRApiRequestServiceFromCookie()).resolves.toMatchObject({ jwt: 'token-1' });
    expect(getSSRApiRequestServiceMock).toHaveBeenCalledWith('token-1');
    expect(reqAuthMeMock).not.toHaveBeenCalled();
    expect(reqAuthCheckSessionMock).not.toHaveBeenCalled();
    expect(getConfigResolvedMock).not.toHaveBeenCalled();
  });
});
