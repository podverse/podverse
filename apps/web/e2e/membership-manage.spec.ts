import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { capturePageLoad } from './helpers/stepScreenshots';

const LOGIN_EMAIL = 'e2e-user@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';
const API_ORIGIN = E2E_API_V2_BASE_URL;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function outcomeProcessed(body: unknown): boolean {
  if (!isRecord(body) || !isRecord(body.outcome)) {
    return false;
  }
  return body.outcome.status === 'processed';
}

function testProductId(body: unknown): string | null {
  if (!isRecord(body) || !Array.isArray(body.processors)) {
    return null;
  }
  for (const processor of body.processors) {
    if (
      !isRecord(processor) ||
      processor.processor_id !== 'test' ||
      !Array.isArray(processor.products)
    ) {
      continue;
    }
    for (const product of processor.products) {
      if (
        isRecord(product) &&
        product.cadence === 'monthly' &&
        typeof product.external_product_id === 'string'
      ) {
        return product.external_product_id;
      }
    }
  }
  return null;
}

test.describe('Manage membership', () => {
  test('A member with time sees the expiry date and a green button to buy more.', async ({
    page,
  }, testInfo) => {
    const loginResponse = await page.request.post(`${API_ORIGIN}/auth/login`, {
      headers: withCookieWriteIntent(),
      data: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
    });
    expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();

    const optionsResponse = await page.request.get(
      `${API_ORIGIN}/billing/checkout-options?platform=web`
    );
    expect(optionsResponse.ok(), await optionsResponse.text()).toBeTruthy();
    const monthlyProductId = testProductId(await optionsResponse.json());
    expect(monthlyProductId).not.toBeNull();

    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime());
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
    const activateResponse = await page.request.post(`${API_ORIGIN}/billing/test/simulate`, {
      headers: withCookieWriteIntent(),
      data: {
        event: {
          type: 'payment_settled',
          externalProductId: monthlyProductId,
          externalBasePlanId: null,
          externalTransactionId: `e2e-manage-${periodStart.getTime()}`,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          amount: { value: '3.00', currencyCode: 'USD' },
        },
      },
    });
    expect(activateResponse.ok(), await activateResponse.text()).toBeTruthy();
    const activated: unknown = await activateResponse.json();
    expect(outcomeProcessed(activated)).toBe(true);

    await page.goto('/settings?tab=account');
    const membership = page.getByRole('region', { name: 'Membership' });
    await expect(membership.getByText('Premium', { exact: true })).toBeVisible();
    await expect(membership.getByText('Expires On', { exact: true })).toBeVisible();
    const extendMembership = membership.getByRole('link', { name: 'Extend Membership' });
    await expect(extendMembership).toBeVisible();
    await expect(extendMembership).toHaveCSS('background-color', 'rgb(21, 128, 61)');

    await capturePageLoad(
      page,
      testInfo,
      'Settings shows the membership expiry and a green button to buy more time.',
      extendMembership
    );
  });

  test('A Premium member on a site that can sell memberships sees Extend Membership on the left, and a line for questions.', async ({
    page,
  }, testInfo) => {
    const loginResponse = await page.request.post(`${API_ORIGIN}/auth/login`, {
      headers: withCookieWriteIntent(),
      data: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
    });
    expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();

    const optionsResponse = await page.request.get(
      `${API_ORIGIN}/billing/checkout-options?platform=web`
    );
    expect(optionsResponse.ok(), await optionsResponse.text()).toBeTruthy();
    const monthlyProductId = testProductId(await optionsResponse.json());
    expect(monthlyProductId).not.toBeNull();

    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime());
    periodEnd.setUTCFullYear(periodEnd.getUTCFullYear() + 1);
    const activateResponse = await page.request.post(`${API_ORIGIN}/billing/test/simulate`, {
      headers: withCookieWriteIntent(),
      data: {
        event: {
          type: 'payment_settled',
          externalProductId: monthlyProductId,
          externalBasePlanId: null,
          externalTransactionId: `e2e-membership-page-${periodStart.getTime()}`,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          amount: { value: '3.00', currencyCode: 'USD' },
        },
      },
    });
    expect(activateResponse.ok(), await activateResponse.text()).toBeTruthy();
    const activated: unknown = await activateResponse.json();
    expect(outcomeProcessed(activated)).toBe(true);

    await page.goto('/membership');
    await expect(page).toHaveURL(/\/membership\/?$/);
    await expect(page.getByTestId('membership-expiry')).toBeVisible();
    await expect(
      page.getByTestId('membership-expiry').getByText('Premium', { exact: true })
    ).toBeVisible();

    const extendMembership = page.getByRole('link', { name: 'Extend Membership' });
    await expect(extendMembership).toBeVisible();
    await expect(extendMembership).toHaveAttribute('href', '/checkout');
    await expect(extendMembership).toHaveCSS('background-color', 'rgb(21, 128, 61)');
    const alignedLeft = await extendMembership.evaluate((element) => {
      const button = element.getBoundingClientRect();
      const column = element.closest('[data-testid="main-column"]');
      if (column === null) {
        return false;
      }
      return Math.abs(button.left - column.getBoundingClientRect().left) < 2;
    });
    expect(alignedLeft).toBe(true);

    const contact = page.getByTestId('membership-contact');
    await expect(contact).toContainText('If you have questions, please contact us at');
    await expect(contact.getByRole('link', { name: 'contact-e2e@example.com' })).toBeVisible();
    await expect(page.getByText('To get a membership, please contact us at')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'Membership shows Extend Membership on the left under the expiry date, and a questions line.',
      extendMembership
    );
  });
});
