import type { Server } from 'http';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  COOKIE_WRITE_INTENT_HEADER,
  COOKIE_WRITE_INTENT_VALUE,
  ERROR_MESSAGES,
} from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';

import {
  accountSessionStoreStub,
  authHeaders,
  getBaseApiUrl,
  startTestApp,
  stopTestApp,
  TEST_ACCOUNT_SESSION_ID_TEXT,
  withMutedExpectedErrorLogs,
} from './helpers/index.js';

const TEST_EMAIL = 'auth-test@example.com';
const TEST_ACCOUNT_ID_TEXT = 'auth-test-user';
const TEST_PASSWORD = 'test-password-123';
const TEST_USER_ID = 1;
const JWT_SECRET = process.env.AUTH_JWT_SECRET ?? '';

function signWebSessionCookie(): string {
  return jwt.sign(
    {
      id: TEST_USER_ID,
      id_text: TEST_ACCOUNT_ID_TEXT,
      sid: TEST_ACCOUNT_SESSION_ID_TEXT,
      token_use: 'web',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function signRefreshToken(claims: { id: number; id_text: string }): string {
  return jwt.sign(
    {
      ...claims,
      sid: TEST_ACCOUNT_SESSION_ID_TEXT,
      rid: 'auth-test-refresh-id',
      scope: 'podverse_app_mobile',
      token_use: 'refresh',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function decodedRefreshTokenId(token: string): unknown {
  const decoded = jwt.decode(token);
  return typeof decoded === 'object' && decoded !== null ? Reflect.get(decoded, 'rid') : undefined;
}

type AccountServiceGetOptions = {
  relations?: Record<string, unknown>;
  relationLoadStrategy?: 'join' | 'query';
};

const {
  getByEmailMock,
  getByUsernameMock,
  getMock,
  verifyPasswordMock,
  getSenderGuidByAccountIdMock,
} = vi.hoisted(() => ({
  getByEmailMock: vi.fn(async () => ({
    id: TEST_USER_ID,
    id_text: TEST_ACCOUNT_ID_TEXT,
    verified: true,
    account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
  })),
  getByUsernameMock: vi.fn(async () => ({
    id: TEST_USER_ID,
    id_text: TEST_ACCOUNT_ID_TEXT,
    verified: true,
    account_credentials: { username: 'auth-test-username', password: 'hashed-password' },
  })),
  getMock: vi.fn(async (_id: number, _options?: AccountServiceGetOptions) => ({
    id: TEST_USER_ID,
    id_text: TEST_ACCOUNT_ID_TEXT,
    account_credentials: { email: TEST_EMAIL },
    account_membership_status: {
      membership_expires_at: new Date(Date.now() + 86400000 * 365),
    },
  })),
  verifyPasswordMock: vi.fn(async () => true),
  getSenderGuidByAccountIdMock: vi.fn(async () => null),
}));

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  class MockCategoryService {
    async setCategoryCache(): Promise<void> {}
  }

  class MockAccountService {
    async getByEmail(email: string, config?: { relations?: string[] }): Promise<unknown> {
      return getByEmailMock(email, config);
    }

    async getByUsername(username: string, config?: { relations?: string[] }): Promise<unknown> {
      return getByUsernameMock(username, config);
    }

    async get(
      id: number,
      options?: AccountServiceGetOptions
    ): Promise<{
      id: number;
      account_credentials: { email: string; password?: string };
      account_membership_status: { membership_expires_at: Date };
    } | null> {
      return getMock(id, options);
    }
  }

  class MockAccountMetaboostService {
    async getSenderGuidByAccountId(accountId: number): Promise<string | null> {
      return getSenderGuidByAccountIdMock(accountId);
    }
  }

  return {
    ...actual,
    CategoryService: MockCategoryService,
    AccountService: MockAccountService,
    AccountMetaboostService: MockAccountMetaboostService,
  };
});

vi.mock('../lib/auth/password.js', () => ({
  verifyPassword: (...args: unknown[]) => verifyPasswordMock(...args),
}));

let authBase: string;

describe('auth routes', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let app: import('express').Express;

  beforeEach(() => {
    getByEmailMock.mockReset();
    getByEmailMock.mockImplementation(async () => ({
      id: TEST_USER_ID,
      id_text: TEST_ACCOUNT_ID_TEXT,
      verified: true,
      account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
    }));

    getByUsernameMock.mockReset();
    getByUsernameMock.mockImplementation(async () => ({
      id: TEST_USER_ID,
      id_text: TEST_ACCOUNT_ID_TEXT,
      verified: true,
      account_credentials: { username: 'auth-test-username', password: 'hashed-password' },
    }));

    getMock.mockReset();
    getMock.mockImplementation(async () => ({
      id: TEST_USER_ID,
      id_text: TEST_ACCOUNT_ID_TEXT,
      account_credentials: { email: TEST_EMAIL },
      account_membership_status: {
        membership_expires_at: new Date(Date.now() + 86400000 * 365),
      },
    }));

    verifyPasswordMock.mockReset();
    verifyPasswordMock.mockImplementation(async () => true);

    getSenderGuidByAccountIdMock.mockReset();
    getSenderGuidByAccountIdMock.mockImplementation(async () => null);

    for (const stub of Object.values(accountSessionStoreStub)) {
      stub.mockClear();
    }
  });

  beforeAll(async () => {
    const result = await startTestApp();
    app = result.app;
    server = result.server;
    ormContext = result.ormContext;
    authBase = (await getBaseApiUrl()) + '/auth';
  }, 30000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  // This file's verifyPassword fake must not reach later files that check real bcrypt hashes.
  afterAll(() => {
    vi.doUnmock('../lib/auth/password.js');
  });

  describe('POST /auth/login', () => {
    it('returns 200 and sets JWT cookie with valid credentials (email-only account, login with email)', async () => {
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: true,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Authenticated successfully');
      expect(res.headers['set-cookie']).toBeDefined();
      const cookieHeader = res.headers['set-cookie'];
      const cookies = Array.isArray(cookieHeader) ? cookieHeader : [];
      const hasJwtCookie = cookies.some((c) => c.startsWith('jwt='));
      expect(hasJwtCookie).toBe(true);
      expect(getByEmailMock).toHaveBeenCalled();
      expect(accountSessionStoreStub.startAccountSession).toHaveBeenCalledWith(
        expect.objectContaining({
          accountId: TEST_USER_ID,
          clientType: 'web',
          withRefreshToken: false,
        })
      );
    });

    it('returns a setup step and does not start a session when a second factor is required', async () => {
      const previous = process.env.AUTH_SECOND_FACTOR_MODE;
      process.env.AUTH_SECOND_FACTOR_MODE = 'required';
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: true,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      try {
        const res = await request(app)
          .post(`${authBase}/login`)
          .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

        expect(res.status).toBe(200);
        expect(res.body.step).toBe('setup');
        expect(typeof res.body.setupToken).toBe('string');
        expect(res.headers['set-cookie']).toBeUndefined();
        expect(accountSessionStoreStub.startAccountSession).not.toHaveBeenCalled();
      } finally {
        process.env.AUTH_SECOND_FACTOR_MODE = previous;
      }
    });

    it('returns 200 when logging in with username (username-only account)', async () => {
      const username = 'auth-test-username-only';
      getByUsernameMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: true,
        account_credentials: { username, email: null, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: username, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Authenticated successfully');
      expect(getByUsernameMock).toHaveBeenCalledWith(username, expect.any(Object));
    });

    it('returns 200 when logging in by username for an account with both email and username', async () => {
      const bothUsername = 'auth-test-both';
      getByUsernameMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: true,
        account_credentials: {
          username: bothUsername,
          email: TEST_EMAIL,
          password: 'hashed-password',
        },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: bothUsername, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(getByUsernameMock).toHaveBeenCalledWith(bothUsername, expect.any(Object));
    });

    it('returns 200 when logging in by email for an account with both email and username', async () => {
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: true,
        account_credentials: {
          username: 'auth-test-both',
          email: TEST_EMAIL,
          password: 'hashed-password',
        },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(getByEmailMock).toHaveBeenCalledWith(TEST_EMAIL, expect.any(Object));
    });

    it('returns 401 when username is not found', async () => {
      getByUsernameMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: 'nonexistent-username', password: TEST_PASSWORD });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Unauthorized');
    });

    it('returns 401 when email is not found', async () => {
      getByEmailMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: 'nonexistent@example.com', password: TEST_PASSWORD });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Unauthorized');
    });

    it('returns 401 when password is incorrect', async () => {
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        verified: true,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(false);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: TEST_EMAIL, password: 'wrong-password' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Unauthorized');
    });

    it('returns 403 when account is not verified', async () => {
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        verified: false,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      const res = await request(app)
        .post(`${authBase}/login`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Account not verified.');
    });

    it('returns 401 when password is missing', async () => {
      const res = await request(app).post(`${authBase}/login`).send({ email: TEST_EMAIL });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Unauthorized');
    });

    it('returns 429 when rate limit is exceeded', async () => {
      getByEmailMock.mockResolvedValue(null);

      let limitedResponse: request.Response | null = null;

      // In full-suite runs this file can execute alongside other auth tests that
      // also hit /auth/login. Assert that we hit 429 within a bounded number of
      // attempts instead of relying on an exact request index.
      // Test env uses a higher login max (see routes/auth.ts); burn until limited.
      for (let i = 0; i < 120; i++) {
        const res = await request(app)
          .post(`${authBase}/login`)
          .send({ email: `ratelimit-${i}@example.com`, password: TEST_PASSWORD });

        if (res.status === 429) {
          limitedResponse = res;
          break;
        }
      }

      expect(limitedResponse?.status).toBe(429);
    }, 15000);
  });

  describe('POST /auth/logout', () => {
    it('returns 200, ends the calling session, and clears the auth cookie', async () => {
      const res = await request(app).post(`${authBase}/logout`).set(authHeaders());

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Logged out successfully');
      expect(accountSessionStoreStub.endAccountSession).toHaveBeenCalledWith({
        accountId: 1,
        sessionIdText: TEST_ACCOUNT_SESSION_ID_TEXT,
        reason: 'signed_out',
      });
      const cookieHeader = res.headers['set-cookie'];
      if (Array.isArray(cookieHeader)) {
        const hasClearCookie = cookieHeader.some(
          (c) => c.includes('jwt=') && c.includes('Expires')
        );
        expect(hasClearCookie).toBe(true);
      }
    });

    it('returns 200 without auth (idempotent)', async () => {
      const res = await request(app).post(`${authBase}/logout`);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Logged out successfully');
      expect(accountSessionStoreStub.endAccountSession).not.toHaveBeenCalled();
    });

    it('rejects a cookie logout without the intent header and does not end the session', async () => {
      const res = await request(app)
        .post(`${authBase}/logout`)
        .set('Cookie', `jwt=${signWebSessionCookie()}`);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({ message: 'Forbidden' });
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(accountSessionStoreStub.endAccountSession).not.toHaveBeenCalled();
    });

    it('rejects a cookie logout when the intent header is wrong and does not end the session', async () => {
      const res = await request(app)
        .post(`${authBase}/logout`)
        .set('Cookie', `jwt=${signWebSessionCookie()}`)
        .set(COOKIE_WRITE_INTENT_HEADER, 'cross-site');

      expect(res.status).toBe(403);
      expect(res.body).toEqual({ message: 'Forbidden' });
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(accountSessionStoreStub.endAccountSession).not.toHaveBeenCalled();
    });

    it('ends the session when a cookie logout sends the intent header', async () => {
      const res = await request(app)
        .post(`${authBase}/logout`)
        .set('Cookie', `jwt=${signWebSessionCookie()}`)
        .set(COOKIE_WRITE_INTENT_HEADER, COOKIE_WRITE_INTENT_VALUE);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Logged out successfully');
      expect(accountSessionStoreStub.endAccountSession).toHaveBeenCalledWith({
        accountId: TEST_USER_ID,
        sessionIdText: TEST_ACCOUNT_SESSION_ID_TEXT,
        reason: 'signed_out',
      });
    });
  });

  describe('GET /auth/me', () => {
    it('returns 200 with account data when authenticated', async () => {
      const loggedInAccount = {
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        sharable_status_id: 2,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      };
      // ensureAuthenticated and getLoggedInAccount each call AccountService.get once.
      getMock.mockResolvedValueOnce(loggedInAccount);
      getMock.mockResolvedValueOnce(loggedInAccount);
      getSenderGuidByAccountIdMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`${authBase}/me`)
        .set(authHeaders(TEST_USER_ID, TEST_ACCOUNT_ID_TEXT));

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(TEST_USER_ID);
      expect(res.body.sharable_status_id).toBe(2);
      expect(res.body.sharable_status).toBeUndefined();
      expect(res.body.account_credentials).toBeDefined();
      expect(res.body.account_credentials.password).toBeUndefined();
      expect(getMock).toHaveBeenNthCalledWith(
        2,
        TEST_USER_ID,
        expect.objectContaining({
          relationLoadStrategy: 'query',
          relations: expect.objectContaining({
            account_following_channels: true,
          }),
        })
      );
    });

    it('returns the MetaBoost sender id with the account', async () => {
      const loggedInAccount = {
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      };
      getMock.mockResolvedValueOnce(loggedInAccount);
      getMock.mockResolvedValueOnce(loggedInAccount);
      getSenderGuidByAccountIdMock.mockResolvedValueOnce('sender-guid-1');

      const res = await request(app)
        .get(`${authBase}/me`)
        .set(authHeaders(TEST_USER_ID, TEST_ACCOUNT_ID_TEXT));

      expect(res.status).toBe(200);
      expect(res.body.sender_guid).toBe('sender-guid-1');
      expect(res.body.account_credentials.password).toBeUndefined();
    });

    it('returns 404 when the account load finds nothing', async () => {
      getMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      getMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`${authBase}/me`)
        .set(authHeaders(TEST_USER_ID, TEST_ACCOUNT_ID_TEXT));

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: 'Account not found' });
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${authBase}/me`);

      expect(res.status).toBe(401);
    });

    it('returns 401 with invalid JWT', async () => {
      const res = await withMutedExpectedErrorLogs(async () =>
        request(app).get(`${authBase}/me`).set('Authorization', 'Bearer invalid-token')
      );

      expect(res.status).toBe(401);
    });

    it('returns 401 when JWT is missing id', async () => {
      const tokenMissingId = jwt.sign(
        { id_text: TEST_ACCOUNT_ID_TEXT, sid: TEST_ACCOUNT_SESSION_ID_TEXT, token_use: 'access' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );
      const res = await withMutedExpectedErrorLogs(async () =>
        request(app).get(`${authBase}/me`).set('Authorization', `Bearer ${tokenMissingId}`)
      );

      expect(res.status).toBe(401);
    });

    it('returns 401 when JWT is missing id_text', async () => {
      const tokenMissingIdText = jwt.sign(
        { id: TEST_USER_ID, sid: TEST_ACCOUNT_SESSION_ID_TEXT, token_use: 'access' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );
      const res = await withMutedExpectedErrorLogs(async () =>
        request(app).get(`${authBase}/me`).set('Authorization', `Bearer ${tokenMissingIdText}`)
      );

      expect(res.status).toBe(401);
    });

    it('returns 401 when JWT id is not a number', async () => {
      const tokenStringId = jwt.sign(
        {
          id: '1',
          id_text: TEST_ACCOUNT_ID_TEXT,
          sid: TEST_ACCOUNT_SESSION_ID_TEXT,
          token_use: 'access',
        },
        JWT_SECRET,
        { expiresIn: '1h' }
      );
      const res = await withMutedExpectedErrorLogs(async () =>
        request(app).get(`${authBase}/me`).set('Authorization', `Bearer ${tokenStringId}`)
      );

      expect(res.status).toBe(401);
    });

    it('returns a plain 401 for a signed token that names no session, without a session check', async () => {
      const tokenWithoutSession = jwt.sign(
        { id: TEST_USER_ID, id_text: TEST_ACCOUNT_ID_TEXT },
        JWT_SECRET,
        { expiresIn: '1h' }
      );
      const res = await request(app)
        .get(`${authBase}/me`)
        .set('Authorization', `Bearer ${tokenWithoutSession}`);

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: 'Unauthorized' });
      expect(accountSessionStoreStub.checkAccountSession).not.toHaveBeenCalled();
    });

    it('returns 401 with the notice when the session was ended elsewhere', async () => {
      accountSessionStoreStub.checkAccountSession.mockResolvedValueOnce({
        kind: 'ended',
        notice: 'signed_out_elsewhere',
      });

      const res = await request(app)
        .get(`${authBase}/me`)
        .set(authHeaders(TEST_USER_ID, TEST_ACCOUNT_ID_TEXT));

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        message: 'Unauthorized',
        code: 'session_ended',
        notice: 'signed_out_elsewhere',
      });
    });
  });

  describe('GET /auth/check-session', () => {
    it('returns 200 with valid auth', async () => {
      const res = await request(app)
        .get(`${authBase}/check-session`)
        .set(authHeaders(TEST_USER_ID, TEST_ACCOUNT_ID_TEXT));

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Valid auth session');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${authBase}/check-session`);

      expect(res.status).toBe(401);
    });

    it('returns 401 for a refresh token sent as a bearer', async () => {
      const refreshToken = signRefreshToken({ id: TEST_USER_ID, id_text: TEST_ACCOUNT_ID_TEXT });
      const res = await request(app)
        .get(`${authBase}/check-session`)
        .set('Authorization', `Bearer ${refreshToken}`);

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: 'Unauthorized' });
    });
  });

  describe('POST /auth/mobile/*', () => {
    it('issues mobile token pair from credentials', async () => {
      const res = await request(app)
        .post(`${authBase}/mobile/token`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.token_type).toBe('Bearer');
      expect(typeof res.body.access_token).toBe('string');
      expect(typeof res.body.refresh_token).toBe('string');
      expect(res.body.access_token_expires_in).toBeGreaterThan(0);
      expect(res.body.refresh_token_expires_in).toBeGreaterThan(0);
      expect(accountSessionStoreStub.startAccountSession).toHaveBeenCalledWith(
        expect.objectContaining({
          accountId: TEST_USER_ID,
          clientType: 'mobile',
          withRefreshToken: true,
        })
      );
    });

    it('labels the mobile session from device_label, else from the client platform header', async () => {
      await request(app)
        .post(`${authBase}/mobile/token`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD, device_label: 'Pixel 8' });
      expect(accountSessionStoreStub.startAccountSession).toHaveBeenLastCalledWith(
        expect.objectContaining({ deviceLabel: 'Pixel 8' })
      );

      await request(app)
        .post(`${authBase}/mobile/token`)
        .set('X-Podverse-Client-Platform', 'ios')
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });
      expect(accountSessionStoreStub.startAccountSession).toHaveBeenLastCalledWith(
        expect.objectContaining({ deviceLabel: 'iOS' })
      );
    });

    it('returns 403 when the password matches an unverified account', async () => {
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: false,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(true);

      const res = await request(app)
        .post(`${authBase}/mobile/token`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe(ERROR_MESSAGES.ACCOUNT.NOT_VERIFIED);
      expect(verifyPasswordMock).toHaveBeenCalled();
    });

    it('returns 401 when the password does not match an unverified account', async () => {
      getByEmailMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_ACCOUNT_ID_TEXT,
        verified: false,
        account_credentials: { email: TEST_EMAIL, password: 'hashed-password' },
      });
      verifyPasswordMock.mockResolvedValueOnce(false);

      const res = await request(app)
        .post(`${authBase}/mobile/token`)
        .send({ email: TEST_EMAIL, password: 'wrong-password' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Unauthorized');
    });

    it('refreshes by rotating the refresh token id the token carries', async () => {
      const issue = await request(app)
        .post(`${authBase}/mobile/token`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });
      const refreshToken = issue.body.refresh_token;
      if (typeof refreshToken !== 'string') {
        throw new Error('Expected refresh_token');
      }

      const refreshOne = await request(app)
        .post(`${authBase}/mobile/refresh`)
        .send({ refresh_token: refreshToken });
      expect(refreshOne.status).toBe(200);
      expect(typeof refreshOne.body.access_token).toBe('string');
      expect(typeof refreshOne.body.refresh_token).toBe('string');
      expect(accountSessionStoreStub.rotateMobileRefreshToken).toHaveBeenCalledWith({
        accountId: TEST_USER_ID,
        sessionIdText: TEST_ACCOUNT_SESSION_ID_TEXT,
        presentedTokenId: decodedRefreshTokenId(refreshToken),
      });
      const rotatedRefreshToken = refreshOne.body.refresh_token;
      if (typeof rotatedRefreshToken !== 'string') {
        throw new Error('Expected rotated refresh_token');
      }
      expect(decodedRefreshTokenId(rotatedRefreshToken)).not.toBe(
        decodedRefreshTokenId(refreshToken)
      );
    });

    it('returns 401 with the notice when rotation ends the session', async () => {
      accountSessionStoreStub.rotateMobileRefreshToken.mockResolvedValueOnce({
        kind: 'ended',
        notice: 'security',
      });

      const res = await request(app)
        .post(`${authBase}/mobile/refresh`)
        .send({
          refresh_token: signRefreshToken({ id: TEST_USER_ID, id_text: TEST_ACCOUNT_ID_TEXT }),
        });
      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        message: 'Invalid refresh token',
        code: 'session_ended',
        notice: 'security',
      });
    });

    it('rejects a refresh JWT that names no session', async () => {
      const refreshToken = jwt.sign(
        {
          id: TEST_USER_ID,
          id_text: TEST_ACCOUNT_ID_TEXT,
          scope: 'podverse_app_mobile',
          token_use: 'refresh',
        },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .post(`${authBase}/mobile/refresh`)
        .send({ refresh_token: refreshToken });
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: 'Invalid refresh token' });
      expect(accountSessionStoreStub.rotateMobileRefreshToken).not.toHaveBeenCalled();
    });

    it('rejects an access token used as a refresh token', async () => {
      const issue = await request(app)
        .post(`${authBase}/mobile/token`)
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      const refreshWithAccess = await request(app)
        .post(`${authBase}/mobile/refresh`)
        .send({ refresh_token: issue.body.access_token });
      expect(refreshWithAccess.status).toBe(401);
    });

    it('rejects a refresh JWT for an account that no longer exists', async () => {
      const refreshToken = signRefreshToken({ id: 999999, id_text: TEST_ACCOUNT_ID_TEXT });

      getMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .post(`${authBase}/mobile/refresh`)
        .send({ refresh_token: refreshToken });
      expect(res.status).toBe(401);
    });

    it('rejects a refresh JWT whose id_text does not match the account', async () => {
      const refreshToken = signRefreshToken({ id: TEST_USER_ID, id_text: TEST_ACCOUNT_ID_TEXT });

      getMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: 'different-account-id',
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });

      const res = await request(app)
        .post(`${authBase}/mobile/refresh`)
        .send({ refresh_token: refreshToken });
      expect(res.status).toBe(401);
      expect(accountSessionStoreStub.rotateMobileRefreshToken).not.toHaveBeenCalled();
    });

    it('revoke answers 200 with no body and with an invalid token, and ends no session', async () => {
      const withoutBody = await request(app).post(`${authBase}/mobile/revoke`);
      expect(withoutBody.status).toBe(200);
      expect(withoutBody.body.message).toBe('Mobile session revoked');

      const withInvalidToken = await request(app)
        .post(`${authBase}/mobile/revoke`)
        .send({ refresh_token: 'not-a-jwt' });
      expect(withInvalidToken.status).toBe(200);
      expect(withInvalidToken.body.message).toBe('Mobile session revoked');

      expect(accountSessionStoreStub.endAccountSession).not.toHaveBeenCalled();
    });

    it('revoke ends the session named by a valid refresh token', async () => {
      const res = await request(app)
        .post(`${authBase}/mobile/revoke`)
        .send({
          refresh_token: signRefreshToken({ id: TEST_USER_ID, id_text: TEST_ACCOUNT_ID_TEXT }),
        });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Mobile session revoked');
      expect(accountSessionStoreStub.endAccountSession).toHaveBeenCalledWith({
        accountId: TEST_USER_ID,
        sessionIdText: TEST_ACCOUNT_SESSION_ID_TEXT,
        reason: 'signed_out',
      });
    });
  });
});
