import { isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('redirect_called');
  }),
}));

vi.mock('../../../lib/auth/serverManagementSession.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../lib/auth/serverManagementSession.js')>();
  return {
    ...actual,
    getManagementAuthService: vi.fn(),
  };
});

vi.mock('../../../lib/server/bucketStorageDashboard.js', () => ({
  fetchBucketStorageEnabledForDashboard: vi.fn(),
}));

vi.mock('../../../lib/requests/apiRequestService.js', () => ({
  ManagementApiRequestService: class {},
}));

vi.mock('./DashboardPageClient.js', () => ({
  DashboardPageClient: () => null,
}));

import { redirect } from 'next/navigation';

import { getManagementAuthService } from '../../../lib/auth/serverManagementSession.js';
import { ManagementApiRequestService } from '../../../lib/requests/apiRequestService.js';
import { ROUTES } from '../../../lib/routes';
import { fetchBucketStorageEnabledForDashboard } from '../../../lib/server/bucketStorageDashboard.js';
import DashboardPage from './page.js';

const mockUser = {
  id: 1,
  id_text: 'u1',
  email: 'u1@example.com',
  username: null,
  role: 'superuser',
  permissions: {
    feeds_crud: 15,
    feed_takedown_reasons_crud: 15,
    admins_crud: 15,
    stats_crud: 15,
    billing_prices_crud: 15,
    bucket_crud: 15,
    embed_demo_crud: 15,
  },
};

describe('DashboardPage (server)', () => {
  it('redirects to login when there is no session', async () => {
    vi.mocked(getManagementAuthService).mockResolvedValue(null);

    await expect(async () => {
      await DashboardPage();
    }).rejects.toThrow('redirect_called');

    expect(vi.mocked(redirect)).toHaveBeenCalledWith(ROUTES.HOME);
  });

  it('renders the dashboard client when the session is valid', async () => {
    vi.mocked(getManagementAuthService).mockResolvedValue({
      user: mockUser,
      service: new ManagementApiRequestService(),
    });
    vi.mocked(fetchBucketStorageEnabledForDashboard).mockResolvedValue(false);

    const tree = await DashboardPage();

    expect(tree).not.toBeNull();
    if (!isValidElement(tree)) {
      throw new Error('Expected dashboard element');
    }
    const props = tree.props;
    if (typeof props !== 'object' || props === null) {
      throw new Error('Expected dashboard props');
    }
    expect(Reflect.get(props, 'initialUser')).toEqual(mockUser);
    expect(Reflect.get(props, 'bucketStorageEnabled')).toBe(false);
  });
});
