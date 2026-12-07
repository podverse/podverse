import { cookies } from 'next/headers';
import { cache } from 'react';

import type { AuthSessionEndedNotice, DTOAccount } from '@podverse/helpers';
import { AuthCookieName, getErrorResponseStatus } from '@podverse/helpers';
import { parseAuthSessionEndedError } from '@podverse/helpers-requests';

import { getConfigResolved } from '../../config/loadPublicClientConfig.server';
import { getSSRApiRequestService } from '../../factories/apiRequestService';
import { isTermsAcceptanceRequired } from '../../lib/termsAcceptanceRequired';

/*
 * Server entry points for the viewer's session:
 *
 * - Content fetch: `getSSRApiRequestServiceFromCookie`. It sends the token and makes no session
 *   call.
 * - The page branches on signed in, terms acceptance, or a session ended elsewhere:
 *   `getSSRAuthState` or `getSSRAuthService`.
 *
 * Every entry point costs at most one `/auth/me` per request, shared by the layout, the page,
 * `generateMetadata`, locale detection, and any helper in the same server render.
 */

export async function getSSRJwtFromCookies(): Promise<string | undefined> {
  const cookieStore = await cookies();
  const jwt = cookieStore.get(AuthCookieName)?.value;
  return jwt;
}

/**
 * Sends the viewer's token and makes no session call. The API checks the token itself on routes
 * that read it. Use it for content fetches. Use `getSSRAuthState` or `getSSRAuthService` only
 * when the page itself branches on the session.
 */
export async function getSSRApiRequestServiceFromCookie(): Promise<
  ReturnType<typeof getSSRApiRequestService>
> {
  const jwt = await getSSRJwtFromCookies();
  return getSSRApiRequestService(jwt);
}

/**
 * `signed_out` covers both "no cookie" and "`/auth/me` answered 401". `unknown` means the call
 * failed some other way (5xx, network, timeout), so the session may still be valid.
 */
export type SSRAuthState =
  | { status: 'signed_in'; account: DTOAccount; sessionEndedNotice: null }
  | {
      status: 'signed_out';
      account: null;
      /** Set when `/auth/me` answered 401 because the session was ended elsewhere. */
      sessionEndedNotice: AuthSessionEndedNotice | null;
    }
  | { status: 'unknown'; account: null; sessionEndedNotice: null; error: unknown };

/**
 * The viewer's account from one `/auth/me` call, shared across the server render of a request.
 * Never rejects.
 */
export const getSSRAuthState = cache(async (): Promise<SSRAuthState> => {
  const jwt = await getSSRJwtFromCookies();
  if (!jwt) {
    return { status: 'signed_out', account: null, sessionEndedNotice: null };
  }

  const ssrApiRequestService = getSSRApiRequestService(jwt);

  try {
    const account = await ssrApiRequestService.reqAuthMe();
    // A 200 with an empty body leaves no account to trust.
    if (!account) {
      return {
        status: 'unknown',
        account: null,
        sessionEndedNotice: null,
        error: new Error('/auth/me returned no account'),
      };
    }
    return { status: 'signed_in', account, sessionEndedNotice: null };
  } catch (error: unknown) {
    if (getErrorResponseStatus(error) === 401) {
      return {
        status: 'signed_out',
        account: null,
        sessionEndedNotice: parseAuthSessionEndedError(error),
      };
    }
    return { status: 'unknown', account: null, sessionEndedNotice: null, error };
  }
});

export async function getSSRLoggedInAccount(): Promise<DTOAccount | null> {
  const { account } = await getSSRAuthState();
  return account;
}

/**
 * The session flags a list page needs to pick its request, plus a request service that carries
 * the token. Built on `getSSRAuthState`, so it shares that request's one `/auth/me` call. A failed
 * call reports `isValidAuthSession: false`, the same as signed out.
 */
export async function getSSRAuthService(): Promise<{
  isValidAuthSession: boolean;
  termsAcceptanceRequired: boolean;
  ssrApiRequestService: ReturnType<typeof getSSRApiRequestService>;
}> {
  const jwt = await getSSRJwtFromCookies();
  const ssrApiRequestService = getSSRApiRequestService(jwt);
  if (!jwt) {
    return {
      isValidAuthSession: false,
      termsAcceptanceRequired: false,
      ssrApiRequestService,
    };
  }

  const [authState, config] = await Promise.all([getSSRAuthState(), getConfigResolved()]);
  if (authState.status !== 'signed_in') {
    return {
      isValidAuthSession: false,
      termsAcceptanceRequired: false,
      ssrApiRequestService,
    };
  }

  return {
    isValidAuthSession: true,
    termsAcceptanceRequired: isTermsAcceptanceRequired(
      authState.account,
      config.public.legal.terms.version
    ),
    ssrApiRequestService,
  };
}
