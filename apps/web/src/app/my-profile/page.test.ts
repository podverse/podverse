import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SSRAuthState } from '../../utils/auth/ssrAuth';

const { getSSRAuthStateMock, MyProfileLoginRequiredMock, MyProfilePageClientMock } = vi.hoisted(
  () => ({
    getSSRAuthStateMock: vi.fn(),
    MyProfileLoginRequiredMock: vi.fn(() => null),
    MyProfilePageClientMock: vi.fn(() => null),
  })
);

vi.mock('../../utils/auth/ssrAuth', () => ({
  getSSRAuthState: getSSRAuthStateMock,
}));

vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('./MyProfileLoginRequired', () => ({
  MyProfileLoginRequired: MyProfileLoginRequiredMock,
}));

vi.mock('./MyProfilePageClient', () => ({
  MyProfilePageClient: MyProfilePageClientMock,
}));

import MyProfilePage from './page';

const HOME_REDIRECT_DIGEST = 'NEXT_REDIRECT;replace;/;307;';

const renderMyProfilePage = (tab?: string) =>
  MyProfilePage({ searchParams: Promise.resolve(tab === undefined ? {} : { tab }) });

describe('MyProfilePage', () => {
  beforeEach(() => {
    getSSRAuthStateMock.mockReset();
  });

  it('When the viewer is signed out, the page renders the login-required element with the My Profile title.', async () => {
    getSSRAuthStateMock.mockResolvedValue({
      status: 'signed_out',
      account: null,
      sessionEndedNotice: null,
    } satisfies SSRAuthState);

    await expect(renderMyProfilePage()).resolves.toMatchObject({
      type: MyProfileLoginRequiredMock,
      props: { title: 'features.my_profile' },
    });
  });

  it('When the viewer is signed out on the clips tab, the login-required element uses the My Clips title.', async () => {
    getSSRAuthStateMock.mockResolvedValue({
      status: 'signed_out',
      account: null,
      sessionEndedNotice: 'signed_out_elsewhere',
    } satisfies SSRAuthState);

    await expect(renderMyProfilePage('clips')).resolves.toMatchObject({
      type: MyProfileLoginRequiredMock,
      props: { title: 'features.my_clips' },
    });
  });

  it('When /auth/me fails with an error other than 401, the page redirects to the home page.', async () => {
    getSSRAuthStateMock.mockResolvedValue({
      status: 'unknown',
      account: null,
      sessionEndedNotice: null,
      error: new AxiosError('Request failed', 'ERR_BAD_RESPONSE'),
    } satisfies SSRAuthState);

    await expect(renderMyProfilePage()).rejects.toMatchObject({
      digest: HOME_REDIRECT_DIGEST,
    });
  });

  it('When the viewer is signed in, the page renders the client element with that account.', async () => {
    const account = { id: 7, id_text: 'viewer-7' };
    getSSRAuthStateMock.mockResolvedValue({
      status: 'signed_in',
      account,
      sessionEndedNotice: null,
    });

    await expect(renderMyProfilePage()).resolves.toMatchObject({
      type: MyProfilePageClientMock,
      props: { ssrAccount: account },
    });
  });
});
