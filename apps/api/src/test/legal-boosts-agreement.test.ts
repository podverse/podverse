import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AccountMembershipEnum } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';

import {
  authHeaders,
  getBaseApiUrl,
  startTestApp,
  stopTestApp,
  TEST_USER_ACCOUNT_ID_TEXT,
} from './helpers/index.js';

const TEST_EMAIL = 'value-for-value-agreement-test@example.com';
const TEST_USER_ID = 1;

const { localeGetByAccountIdMock } = vi.hoisted(() => ({
  localeGetByAccountIdMock: vi.fn(async () => ({ locale: 'en-US' })),
}));

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  class MockCategoryService {
    async setCategoryCache(): Promise<void> {}
  }

  class MockAccountService {
    async get(id: number): Promise<{
      id: number;
      account_credentials: { email: string };
      account_membership_status: { membership_expires_at: Date };
    } | null> {
      if (id !== TEST_USER_ID) {
        return null;
      }

      return {
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
          account_membership: { id: AccountMembershipEnum.Premium },
        },
      };
    }
  }

  class MockAccountSettingsLocaleService {
    getByAccountId = localeGetByAccountIdMock;
  }

  return {
    ...actual,
    CategoryService: MockCategoryService,
    AccountService: MockAccountService,
    AccountSettingsLocaleService: MockAccountSettingsLocaleService,
  };
});

describe('GET /legal/boosts-agreement', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let app: import('express').Express;
  let legalBase: string;

  beforeAll(async () => {
    const result = await startTestApp();
    app = result.app;
    server = result.server;
    ormContext = result.ormContext;
    legalBase = (await getBaseApiUrl()) + '/legal';
  }, 30000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  it('returns the current English agreement without auth', async () => {
    const res = await request(app).get(`${legalBase}/boosts-agreement`);

    expect(res.status).toBe(200);
    expect(res.body.version).toBe('2026-12-18');
    expect(res.body.markdown).toContain('does not hold the payment');
    expect(res.body.markdown).toContain('# How it works');
    expect(res.body.markdown).toContain('# Terms and Conditions');
  });

  it('returns Spanish markdown from Accept-Language when nobody is signed in', async () => {
    const res = await request(app)
      .get(`${legalBase}/boosts-agreement`)
      .set('Accept-Language', 'es');

    expect(res.status).toBe(200);
    expect(res.body.markdown).toContain('no retiene el pago');
  });

  it('returns the current English agreement without placeholders or a draft banner', async () => {
    const res = await request(app).get(`${legalBase}/boosts-agreement`).set(authHeaders());

    expect(res.status).toBe(200);
    expect(res.body.version).toBe('2026-12-18');
    expect(res.body.markdown).toContain('# How it works');
    expect(res.body.markdown).toContain('# Terms and Conditions');
    expect(res.body.markdown).toContain('does not hold the payment');
    expect(res.body.markdown).not.toContain('{brand_name}');
    expect(res.body.markdown).not.toContain('{contact_email}');
    expect(res.body.markdown).not.toContain('<!--');
    expect(res.body.markdown).not.toMatch(/\d/);
  });

  it('returns Spanish markdown when the account locale is es', async () => {
    localeGetByAccountIdMock.mockResolvedValueOnce({ locale: 'es' });

    const res = await request(app).get(`${legalBase}/boosts-agreement`).set(authHeaders());

    expect(res.status).toBe(200);
    expect(res.body.markdown).toContain('no retiene el pago');
  });

  it('returns French markdown when the account locale is fr', async () => {
    localeGetByAccountIdMock.mockResolvedValueOnce({ locale: 'fr' });

    const res = await request(app).get(`${legalBase}/boosts-agreement`).set(authHeaders());

    expect(res.status).toBe(200);
    expect(res.body.markdown).toContain('ne détient pas le paiement');
  });

  it('returns Greek markdown when the account locale is el-GR', async () => {
    localeGetByAccountIdMock.mockResolvedValueOnce({ locale: 'el-GR' });

    const res = await request(app).get(`${legalBase}/boosts-agreement`).set(authHeaders());

    expect(res.status).toBe(200);
    expect(res.body.markdown).toContain('δεν κρατά την πληρωμή');
  });

  it('returns Spanish markdown when the account locale is es-MX', async () => {
    localeGetByAccountIdMock.mockResolvedValueOnce({ locale: 'es-MX' });

    const res = await request(app).get(`${legalBase}/boosts-agreement`).set(authHeaders());

    expect(res.status).toBe(200);
    expect(res.body.markdown).toContain('no retiene el pago');
  });
});
