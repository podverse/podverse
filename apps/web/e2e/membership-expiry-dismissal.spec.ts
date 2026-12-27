import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { Client } from 'pg';

import { AccountMembershipEnum } from '@podverse/helpers';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { capturePageLoad } from './helpers/stepScreenshots';

const LOGIN_EMAIL = 'e2e-user@example.com';
const EXPIRED_LOGIN_EMAIL = 'e2e-api-keys-expired@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';
const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

async function setMembershipExpiry(email: string, expiresAt: Date): Promise<void> {
  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? '5732'),
    user: process.env.SEED_DB_USER ?? 'podverse_app_read_write',
    password: process.env.SEED_DB_PASSWORD ?? 'test',
    database: process.env.DB_APP_NAME ?? 'podverse_app_test',
  });
  await client.connect();
  try {
    const account = await client.query<{ id: number }>(
      `SELECT a.id
       FROM account a
       JOIN account_credentials c ON c.account_id = a.id
       WHERE c.email = $1`,
      [email]
    );
    const accountId = account.rows[0]?.id;
    if (accountId === undefined) {
      throw new Error(`No seeded account for ${email}`);
    }
    const startsAt = new Date(expiresAt.getTime() - 30 * 24 * 60 * 60 * 1000);
    await client.query(
      `UPDATE account_membership_status
       SET account_membership_id = $2, membership_expires_at = $3
       WHERE account_id = $1`,
      [accountId, AccountMembershipEnum.Trial, expiresAt]
    );
    await client.query(`DELETE FROM billing_membership_grant WHERE account_id = $1`, [accountId]);
    await client.query(
      `INSERT INTO billing_membership_grant (account_id, source, starts_at, ends_at)
       VALUES ($1, 'trial', $2, $3)`,
      [accountId, startsAt, expiresAt]
    );
  } finally {
    await client.end();
  }
}

async function login(page: Page, email: string = LOGIN_EMAIL): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

async function setMembershipExpiryDismissal(page: Page, metd: string): Promise<void> {
  await expect
    .poll(async () => {
      const cookies = await page.context().cookies();
      return cookies.some((cookie) => cookie.name === 'local-settings');
    })
    .toBe(true);

  const existing = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'local-settings'
  );
  if (existing === undefined) {
    throw new Error('local-settings cookie is missing');
  }

  const parsed: unknown = JSON.parse(decodeURIComponent(existing.value));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('local-settings cookie is not an object');
  }

  await page.context().addCookies([
    {
      name: 'local-settings',
      value: encodeURIComponent(JSON.stringify({ ...parsed, metd })),
      domain: existing.domain,
      path: '/',
    },
  ]);
}

test.describe('Membership expiry dismissal', () => {
  test('Dismissing the expiring-soon toast keeps it hidden after reload.', async ({
    page,
  }, testInfo) => {
    const expiresAt = new Date();
    expiresAt.setUTCDate(expiresAt.getUTCDate() + 3);
    await setMembershipExpiry(LOGIN_EMAIL, expiresAt);
    await login(page);

    await page.goto('/');
    const warning = page.getByText(
      /Your Trial expires on .+ Buy a membership now to continue using Premium features/
    );
    await expect(warning).toBeVisible();
    await expect(
      page.locator('[data-rht-toaster]').getByRole('link', { name: 'More info', exact: true })
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(warning).toHaveCount(0);

    await page.reload();
    await expect(warning).toHaveCount(0);
    await expect(page.getByTestId('membership-expired-banner')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The expiring-soon toast stays hidden after reload.',
      page.locator('body')
    );
  });

  test('Dismissing the expired notice hides the toast and the banner, and both stay hidden after reload.', async ({
    page,
  }, testInfo) => {
    const expiresAt = new Date();
    expiresAt.setUTCDate(expiresAt.getUTCDate() - 1);
    await setMembershipExpiry(LOGIN_EMAIL, expiresAt);
    await login(page);

    await page.goto('/');
    const expiredToast = page.getByText(
      /Your Trial has expired\. Buy a membership to continue using Premium features/
    );
    const banner = page.getByTestId('membership-expired-banner');
    await expect(expiredToast).toBeVisible();
    await expect(banner).toBeVisible();

    // The expiry toast is a top-right overlay and covers the banner's trailing Dismiss.
    await page.locator('[data-rht-toaster]').getByRole('button', { name: 'Dismiss' }).click();
    await expect(expiredToast).toHaveCount(0);
    await expect(banner).toHaveCount(0);

    await page.reload();
    await expect(expiredToast).toHaveCount(0);
    await expect(banner).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The expired notice stays hidden after reload.',
      page.locator('body')
    );
  });

  test('When the stored expired dismissal is eight days old the notice shows, and when it is one hour old the notice stays hidden.', async ({
    page,
  }) => {
    await login(page, EXPIRED_LOGIN_EMAIL);
    await page.goto('/');

    const expiredToast = page.getByText(
      /Your Trial has expired\. Buy a membership to continue using Premium features/
    );
    const banner = page.getByTestId('membership-expired-banner');

    await setMembershipExpiryDismissal(
      page,
      `expired:${new Date(Date.now() - EIGHT_DAYS_MS).toISOString()}`
    );
    await page.reload();
    await expect(expiredToast).toBeVisible();
    await expect(banner).toBeVisible();

    await setMembershipExpiryDismissal(
      page,
      `expired:${new Date(Date.now() - ONE_HOUR_MS).toISOString()}`
    );
    await page.reload();
    await expect(expiredToast).toHaveCount(0);
    await expect(banner).toHaveCount(0);
  });
});
