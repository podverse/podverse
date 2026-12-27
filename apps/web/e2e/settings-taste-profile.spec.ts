import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD } from './helpers/legalConsent';
import {
  E2E_DIRECTORY_ARTIST_TITLE,
  E2E_PODCAST_CHANNEL_TITLE,
  E2E_VIDEO_CHANNEL_TITLE,
} from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const SETTINGS_RECOMMENDATIONS_URL = '/settings?tab=recommendations';
const SETTINGS_RECOMMENDATIONS_URL_PATTERN = /\/settings\?tab=recommendations/;
const PROFILE_EMPTY_TEXT =
  'No shows yet. Shows appear here after you listen with Taste Profile on.';
const NOT_COUNTED_EMPTY_TEXT = 'No shows left out of recommendations.';

async function loginViaApi(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: E2E_TASTE_PROFILE_EMAIL, password: E2E_TASTE_PROFILE_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

function disclosureSummary(page: Page, name: string) {
  return page.locator('summary').filter({ hasText: name });
}

async function expectDisclosureCollapsed(page: Page, name: string): Promise<void> {
  const control = disclosureSummary(page, name);
  await expect(control).toBeVisible();
  await expect(control.locator('xpath=..')).toHaveJSProperty('open', false);
}

async function openRecommendationsSettings(page: Page, openSections = true): Promise<void> {
  await page.goto(SETTINGS_RECOMMENDATIONS_URL);
  await expect(page).toHaveURL(SETTINGS_RECOMMENDATIONS_URL_PATTERN);
  await expect(page.getByRole('button', { name: 'Recommendations', exact: true })).toBeVisible();
  if (openSections) {
    await disclosureSummary(page, 'Shows That Affect Recommendations').click();
    await disclosureSummary(page, 'Removed from Recommendations').click();
    await disclosureSummary(page, 'Hidden Channels').click();
  }
}

function profileRegion(page: Page) {
  return page.getByRole('region', { name: 'Taste Profile', exact: true });
}

function hiddenRegion(page: Page) {
  return page.getByRole('region', { name: 'Removed from Recommendations', exact: true });
}

test.describe('Settings Taste Profile sections', () => {
  test.describe.configure({ mode: 'serial' });

  test('The Taste Profile lists start collapsed.', async ({ page }) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page, false);

    await expectDisclosureCollapsed(page, 'Shows That Affect Recommendations');
    await expectDisclosureCollapsed(page, 'Removed from Recommendations');
    await expectDisclosureCollapsed(page, 'Hidden Channels');
  });

  test('When the Taste Profile request fails, the section shows an error and Try Again reloads it.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await page.route(
      (url) => url.pathname.endsWith('/account/taste-profile'),
      (route) => route.abort(),
      { times: 1 }
    );
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const loadError = profile.getByRole('alert');
    await expect(loadError).toHaveText('Could not load your Taste Profile. Please try again.');

    await capturePageLoad(
      page,
      testInfo,
      'A failed Taste Profile request shows an error with a Try Again button.',
      loadError
    );

    await actionAndCapture(
      page,
      testInfo,
      'Try Again reloads the Taste Profile and lists its shows.',
      async () => {
        await profile.getByRole('button', { name: 'Try Again' }).click();
        await expect(profile.getByText(E2E_PODCAST_CHANNEL_TITLE)).toBeVisible();
        await expect(profile.getByRole('alert')).toHaveCount(0);
      },
      profile
    );
  });

  test('When an account has a Taste Profile, Settings lists its shows newest first and the shows left out of recommendations.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const hidden = hiddenRegion(page);
    const profileRows = profile.getByRole('listitem');

    await expect(profileRows.nth(0)).toContainText(E2E_PODCAST_CHANNEL_TITLE);
    await expect(profileRows.nth(0)).not.toContainText('Last Listened:');
    await expect(
      profile.getByText('A higher weight gives that show more say in your recommendations.')
    ).toBeVisible();
    await expect(profileRows.nth(1)).toContainText(E2E_VIDEO_CHANNEL_TITLE);
    await expect(hidden.getByRole('listitem').nth(0)).toContainText(E2E_DIRECTORY_ARTIST_TITLE);
    await expect(hidden.getByRole('listitem').nth(0)).toContainText('Not Counted:');
    await expect(profile.getByRole('button', { name: 'Load More' })).toHaveCount(0);
    await expect(hidden.getByRole('button', { name: 'Load More' })).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The Taste Profile lists the most recently listened show first.',
      profile
    );
    await capturePageLoad(
      page,
      testInfo,
      'Removed from Recommendations lists the show with the date it was left out.',
      hidden
    );
  });

  test('The Taste Profile section holds the switch and the summary under a single Taste Profile heading.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const tasteProfileSwitch = profile.getByRole('switch', { name: 'Taste Profile' });
    await expect(tasteProfileSwitch).toBeVisible();
    await expect(tasteProfileSwitch).toBeChecked();
    await expect(
      profile.getByText('tracks your listens to build your Taste Profile')
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Taste Profile', exact: true })).toHaveCount(1);

    await capturePageLoad(
      page,
      testInfo,
      'The Taste Profile section shows the switch and a summary of what it records.',
      tasteProfileSwitch
    );
  });

  test('Removing a show moves it to Removed from Recommendations.', async ({ page }, testInfo) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const hidden = hiddenRegion(page);
    await expect(profile.getByText(E2E_PODCAST_CHANNEL_TITLE)).toBeVisible();

    await actionAndCapture(
      page,
      testInfo,
      'Hide moves the show to Removed from Recommendations.',
      async () => {
        await profile
          .getByRole('button', {
            name: `Hide ${E2E_PODCAST_CHANNEL_TITLE} From Recommendations`,
          })
          .click();
        await expect(page.getByText('Moved to hidden from recommendations.')).toBeVisible();
        await expect(profile.getByText(E2E_PODCAST_CHANNEL_TITLE)).toHaveCount(0);
        await expect(hidden.getByText(E2E_PODCAST_CHANNEL_TITLE)).toBeVisible();
      },
      hidden
    );
  });

  test('Count Again asks first, and Only Remove from This List takes the show off both lists.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const hidden = hiddenRegion(page);
    const dialog = page.getByRole('dialog', { name: 'Count This Show Again' });

    await actionAndCapture(
      page,
      testInfo,
      'Count Again opens a dialog that asks whether to add the show back.',
      async () => {
        await hidden
          .getByRole('button', { name: `Count ${E2E_DIRECTORY_ARTIST_TITLE} in Recommendations` })
          .click();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
        await expect(
          dialog.getByRole('button', { name: 'Only Remove from This List', exact: true })
        ).toBeVisible();
        await expect(
          dialog.getByRole('button', { name: 'Add to Taste Profile', exact: true })
        ).toBeVisible();
      },
      dialog
    );

    await actionAndCapture(
      page,
      testInfo,
      'Only Remove from This List leaves the show on neither list.',
      async () => {
        await dialog
          .getByRole('button', { name: 'Only Remove from This List', exact: true })
          .click();
        await expect(dialog).toBeHidden();
        await expect(hidden.getByText(E2E_DIRECTORY_ARTIST_TITLE)).toHaveCount(0);
        await expect(profile.getByText(E2E_DIRECTORY_ARTIST_TITLE)).toHaveCount(0);
      },
      hidden
    );
  });

  test('Add to Taste Profile puts the show back at the top with no listens yet.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const hidden = hiddenRegion(page);
    const dialog = page.getByRole('dialog', { name: 'Count This Show Again' });

    await actionAndCapture(
      page,
      testInfo,
      'Add to Taste Profile moves the show to the top of the Taste Profile.',
      async () => {
        await hidden
          .getByRole('button', { name: `Count ${E2E_PODCAST_CHANNEL_TITLE} in Recommendations` })
          .click();
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button', { name: 'Add to Taste Profile', exact: true }).click();
        await expect(dialog).toBeHidden();
        const firstRow = profile.getByRole('listitem').nth(0);
        await expect(firstRow).toContainText(E2E_PODCAST_CHANNEL_TITLE);
        await expect(firstRow).not.toContainText('Added back. No listens since.');
        await expect(hidden.getByText(NOT_COUNTED_EMPTY_TEXT)).toBeVisible();
      },
      profile
    );
  });

  test('Turning Taste Profile off asks first and then empties both lists.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await openRecommendationsSettings(page);

    const profile = profileRegion(page);
    const hidden = hiddenRegion(page);
    const tasteProfileSwitch = profile.getByRole('switch', { name: 'Taste Profile' });
    const optOutDialog = page.getByRole('dialog', { name: 'Turn Off Taste Profile?' });
    await expect(profile.getByText(E2E_PODCAST_CHANNEL_TITLE)).toBeVisible();

    await actionAndCapture(
      page,
      testInfo,
      'Turning off Taste Profile asks before deleting listening data.',
      async () => {
        await tasteProfileSwitch.click();
        await expect(optOutDialog).toBeVisible();
      },
      optOutDialog
    );

    await actionAndCapture(
      page,
      testInfo,
      'Turn Off and Delete empties the Taste Profile and Removed from Recommendations.',
      async () => {
        await optOutDialog.getByRole('button', { name: 'Turn Off and Delete' }).click();
        await expect(tasteProfileSwitch).not.toBeChecked();
        await expect(profile.getByText(PROFILE_EMPTY_TEXT)).toBeVisible();
        await expect(hidden.getByText(NOT_COUNTED_EMPTY_TEXT)).toBeVisible();
      },
      profile
    );
  });
});
