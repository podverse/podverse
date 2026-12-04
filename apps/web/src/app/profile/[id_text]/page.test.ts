import { AxiosError } from 'axios';
import { notFound } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SSRAuthState } from '../../../utils/auth/ssrAuth';

const { getAccountForSeoPageMock, getSSRAuthStateMock } = vi.hoisted(() => ({
  getAccountForSeoPageMock: vi.fn(),
  getSSRAuthStateMock: vi.fn(),
}));

vi.mock('../../../lib/seo/fetchers', () => ({
  getAccountForSeoPage: getAccountForSeoPageMock,
}));

vi.mock('../../../utils/auth/ssrAuth', () => ({
  getSSRAuthState: getSSRAuthStateMock,
}));

vi.mock('../../../lib/seo/buildStaticPageMetadata', () => ({
  buildStaticPageMetadata: vi.fn(),
}));

vi.mock('./ProfilePageClient', () => ({
  ProfilePageClient: () => null,
}));

import ProfilePage from './page';

const PROFILES_REDIRECT_DIGEST = 'NEXT_REDIRECT;replace;/profiles;307;';
const MY_PROFILE_REDIRECT_DIGEST = 'NEXT_REDIRECT;replace;/my-profile;307;';

const SIGNED_OUT: SSRAuthState = { status: 'signed_out', account: null, sessionEndedNotice: null };

const signedInAs = (id: number) => ({
  status: 'signed_in',
  account: { id },
  sessionEndedNotice: null,
});

const renderProfilePage = (idText: string) =>
  ProfilePage({ params: Promise.resolve({ id_text: idText }) });

describe('ProfilePage', () => {
  beforeEach(() => {
    getAccountForSeoPageMock.mockReset();
    getSSRAuthStateMock.mockReset();
    getSSRAuthStateMock.mockResolvedValue(SIGNED_OUT);
  });

  it('When the account fetch throws the Next.js not-found signal, the page redirects to the profiles list.', async () => {
    getAccountForSeoPageMock.mockImplementation(async () => notFound());

    await expect(renderProfilePage('missing01')).rejects.toMatchObject({
      digest: PROFILES_REDIRECT_DIGEST,
    });
  });

  it('When the account fetch fails with a server error, the page rethrows that error unchanged.', async () => {
    const error = new AxiosError('Request failed', 'ERR_BAD_RESPONSE');
    getAccountForSeoPageMock.mockRejectedValue(error);

    await expect(renderProfilePage('broken01')).rejects.toBe(error);
  });

  it('When the account fetch fails with a network error, the page rethrows that error unchanged.', async () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');
    getAccountForSeoPageMock.mockRejectedValue(error);

    await expect(renderProfilePage('broken01')).rejects.toBe(error);
  });

  it('When a signed-in viewer opens their own profile, the page redirects to /my-profile.', async () => {
    getSSRAuthStateMock.mockResolvedValue(signedInAs(7));
    getAccountForSeoPageMock.mockResolvedValue({ id: 7 });

    await expect(renderProfilePage('owner0001')).rejects.toMatchObject({
      digest: MY_PROFILE_REDIRECT_DIGEST,
    });
  });

  it('When /auth/me fails for a viewer with a cookie, the page rethrows that error instead of redirecting.', async () => {
    const error = new AxiosError('Request failed', 'ERR_BAD_RESPONSE');
    getSSRAuthStateMock.mockResolvedValue({
      status: 'unknown',
      account: null,
      sessionEndedNotice: null,
      error,
    } satisfies SSRAuthState);
    getAccountForSeoPageMock.mockResolvedValue({ id: 7 });

    await expect(renderProfilePage('owner0001')).rejects.toBe(error);
  });

  it('When the viewer session was ended elsewhere, the page renders the profile instead of redirecting.', async () => {
    getSSRAuthStateMock.mockResolvedValue({
      status: 'signed_out',
      account: null,
      sessionEndedNotice: 'signed_out_elsewhere',
    } satisfies SSRAuthState);
    getAccountForSeoPageMock.mockResolvedValue({ id: 7 });

    await expect(renderProfilePage('owner0001')).resolves.toMatchObject({
      props: { ssrAccount: { id: 7 } },
    });
  });
});
