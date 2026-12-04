import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

import { E2E_API_BASE_URL } from './addByRSSCredentials';
import { withCookieWriteIntent } from './cookieWriteIntent';

export async function followChannelOnServer(page: Page, channelIdText: string): Promise<void> {
  const response = await page.request.post(`${E2E_API_BASE_URL}/account/follow/channel`, {
    headers: withCookieWriteIntent(),
    data: { channel_id_text: channelIdText },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

/** Best-effort cleanup. */
export async function unfollowChannelOnServer(page: Page, channelIdText: string): Promise<void> {
  await page.request.post(`${E2E_API_BASE_URL}/account/unfollow/channel`, {
    headers: withCookieWriteIntent(),
    data: { channel_id_text: channelIdText },
  });
}
